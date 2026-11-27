// Server-side fraud signals for DrinkNN. Runs with admin access so the app never reads other people's checks.
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
initializeApp();

exports.fraudSignals = onCall({ region: 'northamerica-northeast1' }, async (req) => {
  const uid = req.auth && req.auth.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  const { lot, device } = req.data || {};
  const db = getFirestore();
  const out = { lotClaims: 0, lotMine: false, devAccounts: 1, mine24: 0 };

  if (typeof lot === 'string' && lot.length > 0 && lot.length < 80) {
    const s = await db.collection('checks').where('lot', '==', lot).limit(60).get();
    const users = new Set(s.docs.map(d => d.get('uid')));
    out.lotClaims = users.size;          // same can code used by many accounts
    out.lotMine = users.has(uid);        // this person already used this can
  }
  if (typeof device === 'string' && device.length > 0 && device.length < 100) {
    const s = await db.collection('checks').where('device', '==', device).limit(60).get();
    out.devAccounts = new Set(s.docs.map(d => d.get('uid')).concat([uid])).size; // accounts on one phone
  }
  const day = await db.collection('checks').where('uid', '==', uid).where('ts', '>', Date.now() - 864e5).get();
  out.mine24 = day.size;                 // check-ins in the last 24 hours
  return out;
});

Object.assign(exports, require('./openings'));

Object.assign(exports, require('./events'));

Object.assign(exports, require('./firsts'));

exports.redeemReward = require('./rewards').redeemReward;
