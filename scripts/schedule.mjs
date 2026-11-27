// Publishes the 52 weekly Firsts to campaignWeeks/{1..52} so verifyWeeklyFirst accepts selfies.
// Each week opens Monday 00:00 and closes the next Monday 00:00, Toronto time.
// Titles and evidence come from src/js/01-core.js so the app and server always match.
// Run: GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run schedule [-- --start 2026-09-07]
import { readFileSync } from 'node:fs';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const core = readFileSync(new URL('../src/js/01-core.js', import.meta.url), 'utf8');
const pick = name => {
  const match = core.match(new RegExp(`const ${name}\\s*=\\s*(\\[[\\s\\S]*?\\n\\]);`));
  if (!match) throw new Error(`Could not find ${name} in src/js/01-core.js`);
  return JSON.parse(match[1]);
};
const titles = pick('FIRSTS').flatMap(([, firsts]) => firsts);
const evidence = pick('FIRST_EVIDENCE');
const points = pick('FIRST_POINTS');
if (titles.length !== 52 || evidence.length !== 52 || points.length !== 52) throw new Error('Expected 52 Firsts, evidence prompts and point values');

const arg = process.argv.indexOf('--start');
const [y, m, d] = (arg > 0 ? process.argv[arg + 1] : '2026-09-07').split('-').map(Number);
const hourInToronto = ms => Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: '2-digit', hourCycle: 'h23' }).format(ms));
const torontoMidnight = (year, month, day) => {
  for (const offset of [4, 5]) {
    const ms = Date.UTC(year, month - 1, day, offset);
    if (hourInToronto(ms) === 0) return ms;
  }
  throw new Error('Could not resolve Toronto midnight');
};

initializeApp({ credential: applicationDefault() });
const db = getFirestore();
const batch = db.batch();
for (let week = 1; week <= 52; week++) {
  const opensAt = torontoMidnight(y, m, d + (week - 1) * 7);
  const closesAt = torontoMidnight(y, m, d + week * 7);
  batch.set(db.doc(`campaignWeeks/${week}`), {
    enabled: true, title: titles[week - 1], evidence: evidence[week - 1], points: points[week - 1], opensAt, closesAt
  }, { merge: true });
}
await batch.commit();
console.log(`Published 52 weeks starting ${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} (Toronto).`);
