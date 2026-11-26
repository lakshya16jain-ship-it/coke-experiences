// Loads the demo data (sample players, posts, squad DESI26 and RSVPs) into Firestore.
// Needs a service account: Firebase console > Project settings > Service accounts > Generate new private key.
// Run: GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run seed
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ credential: applicationDefault() });
const db = getFirestore();
const now = Date.now(), h = 3600e3;
const people = [
  { uid: 'sample-priya', name: 'Priya M.', pts: 2180, done: 12, wk: 12, streak: 6 },
  { uid: 'sample-rohan', name: 'Rohan K.', pts: 1690, done: 11, wk: 0, streak: 4 },
  { uid: 'sample-ananya', name: 'Ananya S.', pts: 980, done: 8, wk: 12, streak: 2 }
];
const posts = [
  { id: 'sample-1', uid: 'sample-priya', demoName: 'Priya M.', week: 11, title: 'Airport pickup', img: 'seed/hug.jpg', ts: now - 3 * h,
    caption: 'Picked up my cousin at Pearson today. Officially two of us here now.' },
  { id: 'sample-2', uid: 'sample-rohan', demoName: 'Rohan K.', week: 10, title: 'Desi Friendsgiving', img: 'seed/clink.jpg', ts: now - 7 * h,
    caption: 'Butter chicken poutine is the best thing Canada and India ever made together.' },
  { id: 'sample-3', uid: 'sample-ananya', demoName: 'Ananya S.', week: 9, title: 'Welcome sign', img: 'seed/sign.jpg', ts: now - 17 * h,
    caption: 'Made the sign at 5 am. Worth it for that face.' }
];
const b = db.batch();
for (const p of people) {
  b.set(db.doc(`players/${p.uid}`), { ...p, city: 'Brampton', demoName: p.name, sample: true, ts: now });
  b.set(db.doc(`profiles/${p.uid}`), { uid: p.uid, name: p.name, ts: now });
}
for (const { id, ...p } of posts) b.set(db.doc(`posts/${id}`), { ...p, city: 'Brampton', aud: 'all', sample: true });
b.set(db.doc('squads/DESI26'), { code: 'DESI26', name: 'Brampton chai crew', owner: 'sample-priya', sample: true, ts: now });
for (const p of people.slice(0, 2))
  b.set(db.doc(`squadMembers/DESI26__${p.uid}`), { code: 'DESI26', uid: p.uid, demoName: p.name, nudge: true, hidePts: false, sample: true, ts: now });
for (const [eid, uid, name, inside] of [['e-cricket', 'sample-priya', 'Priya M.', true], ['e-skate', 'sample-priya', 'Priya M.', false], ['e-friendsgiving', 'sample-rohan', 'Rohan K.', false]])
  b.set(db.doc(`rsvps/${eid}__${uid}`), { eid, uid, demoName: name, in: inside, hidden: false, sample: true, ts: now });
await b.commit();
console.log('Seeded demo data.');
