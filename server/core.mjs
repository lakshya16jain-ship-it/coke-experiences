// Shared server setup for the Vercel API routes: Firebase Admin, auth checks, errors and Gemini.
// Environment (set in Vercel, never in git):
//   FIREBASE_SERVICE_ACCOUNT  the service-account JSON (raw or base64)
//   GEMINI_API_KEY            Google AI Studio key
//   GEMINI_MODEL              a Gemini model that accepts images, video and JSON output
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export class HttpError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const STATUS = {
  'invalid-argument': 400, 'failed-precondition': 400, unauthenticated: 401, 'permission-denied': 403,
  'not-found': 404, aborted: 409, 'resource-exhausted': 429, unavailable: 503, internal: 500
};
export const statusOf = code => STATUS[code] ?? 500;

function serviceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set');
  return JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
}
export function db() {
  if (!getApps().length) initializeApp({ credential: cert(serviceAccount()) });
  return getFirestore();
}
export async function authOf(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;
  db();
  try {
    return await getAuth().verifyIdToken(token);
  } catch {
    return null;
  }
}
export function requireUid(auth, message = 'Sign in first.') {
  if (!auth?.uid) throw new HttpError('unauthenticated', message);
  return auth.uid;
}
export function requireVerified(auth, message) {
  const uid = requireUid(auth);
  // Phone sign-in proves the number with an SMS code; email accounts must verify their address.
  const viaPhone = auth.firebase?.sign_in_provider === 'phone' && typeof auth.phone_number === 'string';
  if (!viaPhone && auth.email_verified !== true) throw new HttpError('failed-precondition', message);
  return uid;
}

// Calls Gemini with untrusted media and a JSON response schema.
export async function gemini(parts, schema) {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!key || !model || !/^[\w.-]+$/.test(model)) throw new Error('Gemini is not configured');
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    signal: AbortSignal.timeout(40_000),
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema } })
  });
  if (!response.ok) throw new Error('Verification provider returned ' + response.status);
  const data = await response.json();
  return JSON.parse(data.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text ?? '').join(''));
}
