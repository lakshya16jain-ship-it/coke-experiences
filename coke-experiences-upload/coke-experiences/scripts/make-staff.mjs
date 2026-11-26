// Gives a user access to the fraud console (custom claim staff=true).
// Run: GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run make-staff -- you@example.com
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
initializeApp({ credential: applicationDefault() });
const email = process.argv[2];
if (!email) { console.error('Usage: npm run make-staff -- you@example.com'); process.exit(1); }
const user = await getAuth().getUserByEmail(email);
await getAuth().setCustomUserClaims(user.uid, { staff: true });
console.log(`${email} can now open the fraud console. Sign out and back in to pick it up.`);
