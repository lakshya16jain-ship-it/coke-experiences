// Houses: roommates who live together play as one house. The server owns membership, profiles,
// the shared pool and the leaderboards, so nobody can edit points or slip into a house without its code.
//   houses/{code}               name, captain, campus, city, members, earned, ts   (public: House vs House boards)
//   houseMembers/{code}__{uid}  code, uid, ts, nudge, hidePts                     (one per user)
//   housePools/{code}           earned, spent, prizeEntries, contributions.{uid}   (members only)
//   profiles/{uid}              firstName, arrivalMonth, campus, city               (public: names on boards)
//   leaders/{uid}               firstName, campus, city, house, points              (public: personal ranks)
import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { FieldValue } from 'firebase-admin/firestore';
import { HttpError, db, requireUid, requireVerified } from './core.mjs';

export const HOUSE_MIN = 2;   // a house counts for house bonuses and boards from 2 roommates
export const HOUSE_MAX = 8;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codePattern = /^[A-Z0-9]{6}$/;
const monthPattern = /^20\d\d-(0[1-9]|1[0-2])$/;
const EARNED = ['verifiedPoints', 'eventPoints', 'firstPoints'];
const memberId = (code, uid) => code + '__' + uid;
const CAMPUSES = JSON.parse(readFileSync(new URL('../config/campuses.json', import.meta.url), 'utf8')).campuses;
export const campusById = id => CAMPUSES.find(campus => campus.id === id) ?? null;
const requireMember = auth => requireVerified(auth, 'Verify your phone number or email first.');

// Points an account holds outside any house pool.
export const personalBalance = account =>
  EARNED.reduce((sum, field) => sum + (account.get(field) ?? 0), 0) -
  (account.get('spentPoints') ?? 0) - (account.get('pooledPoints') ?? 0);
export const poolBalance = pool => (pool.get('earned') ?? 0) - (pool.get('spent') ?? 0);

export async function houseOf(store, uid) {
  const mine = await store.collection('houseMembers').where('uid', '==', uid).limit(1).get();
  return mine.docs[0]?.get('code') ?? null;
}

// Moves points into the house pool and marks them pooled on the account (no new points are created).
function addToPool(transaction, store, code, uid, points) {
  if (!code || !points) return;
  transaction.set(store.doc(`housePools/${code}`), {
    earned: FieldValue.increment(points), contributions: { [uid]: FieldValue.increment(points) }
  }, { merge: true });
  transaction.set(store.doc(`houses/${code}`), { earned: FieldValue.increment(points) }, { merge: true });
  transaction.set(store.doc(`openingAccounts/${uid}`), { pooledPoints: FieldValue.increment(points) }, { merge: true });
}

// Inside an award transaction: newly earned points count on the personal board and go to the house pool.
export function creditPool(transaction, store, code, uid, points) {
  if (!points) return;
  transaction.set(store.doc(`leaders/${uid}`), { points: FieldValue.increment(points), house: code ?? null }, { merge: true });
  addToPool(transaction, store, code, uid, points);
}

async function poolPersonalPoints(store, code, uid) {
  return store.runTransaction(async transaction => {
    const account = await transaction.get(store.doc(`openingAccounts/${uid}`));
    const balance = Math.max(0, personalBalance(account));
    addToPool(transaction, store, code, uid, balance);
    return balance;
  });
}

async function leave(store, uid) {
  const code = await houseOf(store, uid);
  if (!code) return null;
  await store.runTransaction(async transaction => {
    const house = store.doc(`houses/${code}`);
    const [current, others] = await Promise.all([
      transaction.get(house),
      transaction.get(store.collection('houseMembers').where('code', '==', code).limit(HOUSE_MAX + 1))
    ]);
    transaction.delete(store.doc(`houseMembers/${memberId(code, uid)}`));
    const remaining = others.docs.map(doc => doc.get('uid')).filter(other => other && other !== uid);
    // The House Captain role passes to the longest-standing roommate.
    const next = others.docs.filter(doc => doc.get('uid') !== uid).sort((a, b) => (a.get('ts') ?? 0) - (b.get('ts') ?? 0))[0]?.get('uid');
    const update = { members: remaining.length };
    if (current.exists && current.get('captain') === uid && next) update.captain = next;
    if (current.exists) transaction.update(house, update);
    transaction.set(store.doc(`leaders/${uid}`), { house: null }, { merge: true });
  });
  return code;
}

async function join(store, code, uid, privacy) {
  await store.runTransaction(async transaction => {
    const house = store.doc(`houses/${code}`);
    const members = await transaction.get(store.collection('houseMembers').where('code', '==', code).limit(HOUSE_MAX + 1));
    const count = members.docs.filter(doc => doc.get('uid') !== uid).length;
    if (count >= HOUSE_MAX) throw new HttpError('failed-precondition', `That house is full. Houses hold up to ${HOUSE_MAX} roommates.`);
    transaction.set(store.doc(`houseMembers/${memberId(code, uid)}`), {
      code, uid, ts: Date.now(), nudge: privacy?.nudge !== false, hidePts: privacy?.hidePts === true
    });
    transaction.update(house, { members: count + 1 });
    transaction.set(store.doc(`leaders/${uid}`), { house: code }, { merge: true });
  });
  const moved = await poolPersonalPoints(store, code, uid);
  return { code, moved };
}

async function requireProfile(store, uid) {
  const profile = await store.doc(`profiles/${uid}`).get();
  if (!profile.exists || !profile.get('firstName')) throw new HttpError('failed-precondition', 'Add your first name and campus first.');
  return profile;
}

// Profile: first name, self-declared arrival month and campus. Nothing else is collected.
export async function saveProfile({ auth, data }) {
  const uid = requireUid(auth);
  const firstName = String(data?.firstName ?? '').normalize('NFKC').replace(/[^\p{L}\p{M}' -]/gu, '').trim().slice(0, 24);
  const arrivalMonth = String(data?.arrivalMonth ?? '');
  const campus = campusById(String(data?.campus ?? ''));
  if (!firstName) throw new HttpError('invalid-argument', 'Enter your first name.');
  if (!monthPattern.test(arrivalMonth)) throw new HttpError('invalid-argument', 'Choose the month you arrived in Canada.');
  if (!campus) throw new HttpError('invalid-argument', 'Choose your campus.');
  const store = db();
  const batch = store.batch();
  batch.set(store.doc(`profiles/${uid}`), { firstName, arrivalMonth, campus: campus.id, city: campus.city, updatedAt: Date.now() }, { merge: true });
  batch.set(store.doc(`leaders/${uid}`), { firstName, campus: campus.id, city: campus.city }, { merge: true });
  await batch.commit();
  return { firstName, arrivalMonth, campus: campus.id, city: campus.city };
}

// The House Captain creates the house and gets the invite code; the house takes the captain's campus and city.
export async function createHouse({ auth, data }) {
  const uid = requireMember(auth);
  const name = String(data?.name ?? '').trim().slice(0, 32);
  if (!name) throw new HttpError('invalid-argument', 'Give your house a name.');
  const store = db();
  const profile = await requireProfile(store, uid);
  if (await houseOf(store, uid)) throw new HttpError('failed-precondition', 'You are already in a house. Leave it first to start a new one.');
  let code;
  for (let i = 0; i < 8 && !code; i++) {
    const candidate = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    try {
      await store.doc(`houses/${candidate}`).create({
        code: candidate, name, captain: uid, campus: profile.get('campus'), city: profile.get('city'), members: 0, earned: 0, ts: Date.now()
      });
      code = candidate;
    } catch (error) {
      if (error.code !== 6) throw error; // 6 = already exists; try another code
    }
  }
  if (!code) throw new HttpError('unavailable', 'Couldn’t create a code. Try again.');
  await store.doc(`housePools/${code}`).set({ earned: 0, spent: 0, prizeEntries: 0, contributions: {} }, { merge: true });
  return { ...(await join(store, code, uid, data?.privacy)), name, captain: true };
}

export async function joinHouse({ auth, data }) {
  const uid = requireMember(auth);
  const code = String(data?.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!codePattern.test(code)) throw new HttpError('invalid-argument', 'Enter the 6-character house code.');
  const store = db();
  await requireProfile(store, uid);
  const house = await store.doc(`houses/${code}`).get();
  if (!house.exists) throw new HttpError('not-found', `No house with code ${code}. Check the code and try again.`);
  const current = await houseOf(store, uid);
  if (current === code) return { code, name: house.get('name'), moved: 0 };
  if (current) throw new HttpError('failed-precondition', 'You are already in a house. Leave it first to join another.');
  return { ...(await join(store, code, uid, data?.privacy)), name: house.get('name') };
}

export async function leaveHouse({ auth }) {
  const uid = requireMember(auth);
  return { left: await leave(db(), uid) };
}
