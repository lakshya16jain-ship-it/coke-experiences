// Points store. Balances are earned on the server (drinks, Firsts, events) and spent only here.
// About 1.25 cents a point: 200 pts = a $2.50 bottle, 500 pts = a $6.25 six-pack.
import { randomBytes } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { HttpError, db, requireUid, requireVerified } from './core.mjs';
import { personalBalance, poolBalance, squadOf } from './squads.mjs';

export const CATALOG = {
  'coke-bottle': { name: 'Free Coca-Cola, any 500 mL bottle', cost: 200 },
  'coke-6pack': { name: 'Coca-Cola 6-pack', cost: 500 },
  'merch-tote': { name: 'Coca-Cola tote bag', cost: 1000 },
  'prize-entry': { name: 'Grand prize entry: a trip home', cost: 1500 },
  'merch-tee': { name: 'Coca-Cola T-shirt', cost: 2000 }
};
// Members of a house spend from the shared pool; anyone not in a house spends their own points.
export async function redeemReward({ auth, data }) {
  const uid = requireVerified(auth, 'Verify your email to redeem rewards.');
  const id = data?.reward;
  const reward = Object.hasOwn(CATALOG, id) ? CATALOG[id] : null;
  if (!reward) throw new HttpError('invalid-argument', 'Choose a reward.');

  const store = db();
  const squad = await squadOf(store, uid);
  const wallet = squad ? store.doc(`squadPools/${squad}`) : store.doc(`openingAccounts/${uid}`);
  const redemption = store.collection('redemptions').doc();
  return store.runTransaction(async transaction => {
    const current = await transaction.get(wallet);
    const balance = squad ? poolBalance(current) : personalBalance(current);
    if (balance < reward.cost) {
      throw new HttpError('failed-precondition', `${squad ? 'Your house needs' : 'You need'} ${reward.cost - balance} more points.`);
    }
    const code = id === 'prize-entry' ? null : 'COKE-' + randomBytes(4).toString('hex').toUpperCase();
    const entry = id === 'prize-entry' ? { prizeEntries: FieldValue.increment(1) } : {};
    transaction.set(wallet, squad ? { spent: FieldValue.increment(reward.cost), ...entry } : { spentPoints: FieldValue.increment(reward.cost), ...entry }, { merge: true });
    transaction.create(redemption, { uid, squad, reward: id, name: reward.name, cost: reward.cost, code, createdAt: FieldValue.serverTimestamp() });
    return { id: redemption.id, name: reward.name, code, balance: balance - reward.cost, squad };
  });
}

// Fraud signals for DrinkNN checks. Runs with admin access so the app never reads other people's checks.
export async function fraudSignals({ auth, data }) {
  const uid = requireUid(auth);
  const { lot, device } = data || {};
  const store = db();
  const out = { lotClaims: 0, lotMine: false, devAccounts: 1, mine24: 0 };
  if (typeof lot === 'string' && lot.length > 0 && lot.length < 80) {
    const s = await store.collection('checks').where('lot', '==', lot).limit(60).get();
    const users = new Set(s.docs.map(d => d.get('uid')));
    out.lotClaims = users.size;
    out.lotMine = users.has(uid);
  }
  if (typeof device === 'string' && device.length > 0 && device.length < 100) {
    const s = await store.collection('checks').where('device', '==', device).limit(60).get();
    out.devAccounts = new Set(s.docs.map(d => d.get('uid')).concat([uid])).size;
  }
  const day = await store.collection('checks').where('uid', '==', uid).where('ts', '>', Date.now() - 864e5).get();
  out.mine24 = day.size;
  return out;
}
