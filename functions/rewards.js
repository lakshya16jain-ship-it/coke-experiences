// Points store. Balances are earned on the server (drinks, Firsts, events) and spent only here.
// About 1.25 cents a point: 200 pts = a $2.50 bottle, 500 pts = a $6.25 six-pack.
const { randomBytes } = require('node:crypto');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const region = 'northamerica-northeast1';
const CATALOG = {
  'coke-bottle': { name: 'Free Coca-Cola, any 500 mL bottle', cost: 200 },
  'coke-6pack': { name: 'Coca-Cola 6-pack', cost: 500 },
  'merch-tote': { name: 'Coca-Cola tote bag', cost: 1000 },
  'prize-entry': { name: 'Grand prize entry: a trip home', cost: 1500 },
  'merch-tee': { name: 'Coca-Cola T-shirt', cost: 2000 }
};
const balanceOf = account => ['verifiedPoints', 'eventPoints', 'firstPoints']
  .reduce((sum, field) => sum + (account.get(field) ?? 0), 0) - (account.get('spentPoints') ?? 0);

exports.redeemReward = onCall({ region }, async request => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  if (request.auth.token?.email_verified !== true) throw new HttpsError('failed-precondition', 'Verify your email to redeem rewards.');
  const id = request.data?.reward;
  const reward = Object.hasOwn(CATALOG, id) ? CATALOG[id] : null;
  if (!reward) throw new HttpsError('invalid-argument', 'Choose a reward.');

  const db = getFirestore();
  const account = db.collection('openingAccounts').doc(uid);
  const redemption = db.collection('redemptions').doc();
  return db.runTransaction(async transaction => {
    const current = await transaction.get(account);
    const balance = balanceOf(current);
    if (balance < reward.cost) throw new HttpsError('failed-precondition', 'You need ' + (reward.cost - balance) + ' more points.');
    const code = id === 'prize-entry' ? null : 'COKE-' + randomBytes(4).toString('hex').toUpperCase();
    transaction.set(account, {
      spentPoints: FieldValue.increment(reward.cost),
      ...(id === 'prize-entry' ? { prizeEntries: FieldValue.increment(1) } : {})
    }, { merge: true });
    transaction.create(redemption, {
      uid, reward: id, name: reward.name, cost: reward.cost, code, createdAt: FieldValue.serverTimestamp()
    });
    return { id: redemption.id, name: reward.name, code, balance: balance - reward.cost };
  });
});

exports.rewardCatalog = CATALOG;
