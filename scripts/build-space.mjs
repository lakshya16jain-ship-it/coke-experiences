// Assembles the Hugging Face Space for the verification backend. Run: node scripts/build-space.mjs <outDir>
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
const out = process.argv[2];
if (!out) throw new Error('Usage: node scripts/build-space.mjs <outDir>');
const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const skip = /[\/](\.venv|__pycache__|\.media|\.pytest_cache|weights|tests|training)([\/]|$)/;
for (const part of ['backend', 'configs']) rmSync(join(out, part), { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'backend'), join(out, 'backend'), { recursive: true, filter: src => !skip.test(src) });
cpSync(join(root, 'configs'), join(out, 'configs'), { recursive: true });
for (const f of ['Dockerfile', 'README.md']) cpSync(join(root, 'deploy/hf-space', f), join(out, f));
console.log('Space assembled in', out);
