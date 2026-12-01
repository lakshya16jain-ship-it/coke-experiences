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
export function requireVerified(auth, message = 'Sign in first.') {
  const uid = requireUid(auth, message);
  // No sign-up: guest (anonymous) accounts play too.
  return uid;
}

// Vision verdicts on untrusted images (a selfie, or still frames from a short video).
// OpenAI when OPENAI_API_KEY is set (OPENAI_MODEL optional, default gpt-5.4-mini); otherwise Gemini.
// The schema is strict JSON Schema: every property required, no extra properties.
import OpenAI from 'openai';
let openai = null;
// A short, safe code for the provider failure (HTTP status or error name), shown to help diagnose. Never the key.
export const providerCode = error => ' (' + (error?.status ? 'provider ' + error.status : error?.name || 'error') + ')';
export const visionConfigured = () => !!(process.env.OPENAI_API_KEY || (process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL));
export async function vision(prompt, images, name, schema) {
  if (process.env.OPENAI_API_KEY) {
    openai ??= new OpenAI({ timeout: 40_000, maxRetries: 1 });
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-5.4-mini',
      reasoning_effort: 'low',
      response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
      messages: [{ role: 'user', content: [
        { type: 'text', text: prompt },
        ...images.map(data => ({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + data, detail: 'high' } }))
      ] }]
    });
    const choice = completion.choices[0];
    if (choice?.message?.refusal) throw new Error('Verification provider declined: ' + choice.message.refusal);
    return JSON.parse(choice?.message?.content ?? 'null');
  }
  return gemini([{ text: prompt }, ...images.map(data => ({ inlineData: { mimeType: 'image/jpeg', data } }))], toGemini(schema));
}
const toGemini = schema => schema.type === 'object'
  ? { type: 'OBJECT', required: schema.required, properties: Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, toGemini(v)])) }
  : { type: schema.type.toUpperCase() };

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
