// House squads: people sharing a home pool their points. The server owns membership and the pool,
// so nobody can edit balances or slip into a squad without its code.
//   squads/{code}                    name, owner, ts
//   squadMembers/{code}__{uid}       code, uid, ts, nudge, hidePts
//   squadPools/{code}                earned, spent, prizeEntries, contributions.{uid}
import { randomInt } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { HttpError, db, requireVerified } from './core.mjs';

export const SQUAD_SIZE = 10;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codePattern = /^[A-Z0-9]{6}$/;
const EARNED = ['verifiedPoints', 'eventPoints', 'firstPoints'];
const memberId = (code, uid) => code + '__' + uid;

// Points an account holds outside any house pool.
export const personalBalance = account =>
  EARNED.reduce((sum, field) => sum + (account.get(field) ?? 0), 0) -
  (account.get('spentPoints') ?? 0) - (account.get('pooledPoints') ?? 0);
export const poolBalance = pool => (pool.get('earned') ?? 0) - (pool.get('spent') ?? 0);

export async function squadOf(store, uid) {
  const mine = await store.collection('squadMembers').where('uid', '==', uid).limit(1).get();
  return mine.docs[0]?.get('code') ?? null;
}

// Inside an award transaction: send points to the house pool and mark them as pooled on the account.
export function creditPool(transaction, store, code, uid, points) {
  if (!code || !points) return;
  transaction.set(store.doc(`squadPools/${code}`), {
    earned: FieldValue.increment(points), contributions: { [uid]: FieldValue.increment(points) }
  }, { merge: true });
  // Public running total for the house rankings (the pool itself is members-only).
  transaction.set(store.doc(`squads/${code}`), { earned: FieldValue.increment(points) }, { merge: true });
  transaction.set(store.doc(`openingAccounts/${uid}`), { pooledPoints: FieldValue.increment(points) }, { merge: true });
}

// Moves points earned before joining into the pool. Safe to repeat: it moves only what is left.
async function poolPersonalPoints(store, code, uid) {
  return store.runTransaction(async transaction => {
    const account = await transaction.get(store.doc(`openingAccounts/${uid}`));
    const balance = Math.max(0, personalBalance(account));
    creditPool(transaction, store, code, uid, balance);
    return balance;
  });
}

async function leave(store, uid) {
  const code = await squadOf(store, uid);
  if (!code) return null;
  await store.runTransaction(async transaction => {
    const squad = store.doc(`squads/${code}`);
    const [current, others] = await Promise.all([
      transaction.get(squad),
      transaction.get(store.collection('squadMembers').where('code', '==', code).limit(SQUAD_SIZE + 1))
    ]);
    transaction.delete(store.doc(`squadMembers/${memberId(code, uid)}`));
    const next = others.docs.map(doc => doc.get('uid')).find(other => other && other !== uid);
    if (current.exists && current.get('owner') === uid && next) transaction.update(squad, { owner: next });
  });
  return code;
}

async function join(store, code, uid, privacy) {
  await store.runTransaction(async transaction => {
    const members = await transaction.get(store.collection('squadMembers').where('code', '==', code).limit(SQUAD_SIZE + 1));
    if (members.docs.filter(doc => doc.get('uid') !== uid).length >= SQUAD_SIZE) {
      throw new HttpError('failed-precondition', `That house is full. Squads hold ${SQUAD_SIZE} people.`);
    }
    transaction.set(store.doc(`squadMembers/${memberId(code, uid)}`), {
      code, uid, ts: Date.now(), nudge: privacy?.nudge !== false, hidePts: privacy?.hidePts === true
    });
  });
  const moved = await poolPersonalPoints(store, code, uid);
  return { code, moved };
}

export async function createSquad({ auth, data }) {
  const uid = requireVerified(auth, 'Verify your email to start a house squad.');
  const name = String(data?.name ?? '').trim().slice(0, 32);
  if (!name) throw new HttpError('invalid-argument', 'Give your house a name.');
  const store = db();
  await leave(store, uid);
  let code;
  for (let i = 0; i < 8 && !code; i++) {
    const candidate = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    try {
      await store.doc(`squads/${candidate}`).create({ code: candidate, name, owner: uid, ts: Date.now() });
      code = candidate;
    } catch (error) {
      if (error.code !== 6) throw error; // 6 = already exists; try another code
    }
  }
  if (!code) throw new HttpError('unavailable', 'Couldn’t create a code. Try again.');
  await store.doc(`squadPools/${code}`).set({ earned: 0, spent: 0, prizeEntries: 0, contributions: {} }, { merge: true });
  return { ...(await join(store, code, uid, data?.privacy)), name };
}

export async function joinSquad({ auth, data }) {
  const uid = requireVerified(auth, 'Verify your email to join a house squad.');
  const code = String(data?.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!codePattern.test(code)) throw new HttpError('invalid-argument', 'Enter the 6-character house code.');
  const store = db();
  const squad = await store.doc(`squads/${code}`).get();
  if (!squad.exists) throw new HttpError('not-found', `No house with code ${code}. Check the code and try again.`);
  const current = await squadOf(store, uid);
  if (current === code) return { code, name: squad.get('name'), moved: 0 };
  if (current) await leave(store, uid);
  return { ...(await join(store, code, uid, data?.privacy)), name: squad.get('name') };
}

export async function leaveSquad({ auth }) {
  const uid = requireVerified(auth, 'Sign in first.');
  return { left: await leave(db(), uid) };
}
