// Presentation switch for the verification backend on Modal.
//   npm run ai:warm   keeps one server running and loaded (no wake-up wait); uses credit while on (~$0.22/hour)
//   npm run ai:sleep  back to sleeping when idle
import { execFileSync } from 'node:child_process';
const on = process.argv[2] === 'on';
const modal = process.platform === 'win32' ? 'backend/.venv/Scripts/modal.exe' : 'backend/.venv/bin/modal';
execFileSync(modal, ['deploy', 'deploy/modal_app.py'], { stdio: 'inherit', env: { ...process.env, WARM: on ? '1' : '0', PYTHONIOENCODING: 'utf-8' } });
if (on) {
  const url = 'https://lakshya16jain--house-to-home-verify-web.us-east.modal.run/healthz';
  const t0 = Date.now();
  const res = await fetch(url, { signal: AbortSignal.timeout(180000) });
  console.log(`Backend awake: ${res.status} in ${((Date.now() - t0) / 1000).toFixed(1)}s. Run "npm run ai:sleep" after the presentation.`);
} else console.log('Backend will sleep when idle.');
