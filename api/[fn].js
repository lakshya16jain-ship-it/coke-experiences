// Single Vercel serverless route: POST /api/<name> with {data} and a Firebase ID token.
// Responds {result} or {error: {code, message}}, mirroring Firebase callable functions.
import { HttpError, authOf, statusOf } from '../server/core.mjs';
import { startOpening, verifyOpening } from '../server/openings.mjs';
import { verifyWeeklyFirst, getMemoryPhoto, deleteMemories } from '../server/firsts.mjs';
import { issueEventTicket, redeemEventTicket } from '../server/events.mjs';
import { redeemReward, fraudSignals } from '../server/rewards.mjs';
import { createHouse, joinHouse, leaveHouse, saveProfile } from '../server/houses.mjs';

const HANDLERS = {
  startOpening, verifyOpening, verifyWeeklyFirst, getMemoryPhoto, deleteMemories,
  issueEventTicket, redeemEventTicket, redeemReward, fraudSignals,
  createHouse, joinHouse, leaveHouse, saveProfile
};

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  // Bearer-token API with no cookies, so any origin may call it (web, localhost, Capacitor).
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const name = req.query.fn;
  const run = Object.hasOwn(HANDLERS, name) ? HANDLERS[name] : null;
  if (!run) return res.status(404).json({ error: { code: 'not-found', message: 'Unknown function.' } });
  if (req.method !== 'POST') return res.status(405).json({ error: { code: 'invalid-argument', message: 'Use POST.' } });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body ?? {};
    const auth = await authOf(req);
    const result = await run({ auth, data: body.data });
    return res.status(200).json({ result: result ?? null });
  } catch (error) {
    if (error instanceof HttpError) return res.status(statusOf(error.code)).json({ error: { code: error.code, message: error.message } });
    console.error(name, error);
    return res.status(500).json({ error: { code: 'internal', message: 'Something went wrong. Try again.' } });
  }
}
