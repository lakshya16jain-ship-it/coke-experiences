# Coca-Cola: House to Home

BU111 Live Case #6. A native app (Capacitor, iOS + Android, same web code) for first-year Indian students living together in shared housing, piloting in the GTA. Roommates join as a house, do a new Canadian "First" every week, prove they bought Coca-Cola, and earn personal and house points toward rewards and a draw for a trip home to India.

## Source of truth

- **The pitch deck wins.** `docs/deck.pptx` (CocaCola_Experiences_Strategy). When the app and the deck disagree, change the app. Points rules: deck slides 16, A7, A36, A37, A42. Fraud: A11, A45–A49. Privacy: Risk 4.
- `PRODUCT.md` (product brief) and `DESIGN.md` (visual system) are Impeccable records; keep them in step with the deck.

## Rules

- Never commit `service-account.json`, `gemini-key.txt`, `.env*` files or real Firebase keys. (`public/firebase-config.js` holds the public web config only, which is designed to be public.)
- Points live only on the server. Clients never write points, balances, memberships or profiles; Firestore rules enforce it.
- Work in phases; commit after each phase.

## Architecture

- **App:** plain HTML/CSS/JS in `src/`, assembled into `public/index.html` by `node scripts/build.mjs`. `src/js/00-motion.js` (Motion animations), `01-core.js` (state, Firsts calendar, points table), `02-map.js`, `03-app.js` (everything else). Styles: legacy `src/styles.css` + brand layer `src/brand.css`.
- **Server:** Vercel serverless, one route `api/[fn].js` (POST `/api/<name>` with a Firebase ID token), handlers in `server/*.mjs`. Firebase stays on the free Spark plan (Auth + Firestore only); no Cloud Functions.
- **Native:** Capacitor (`capacitor.config.json`). Android APK builds in GitHub Actions on request or on a `v*` tag (`.github/workflows/android-apk.yml`).
- **Verification models backend (`backend/`, Python):** FastAPI + PyTorch, per the AI implementation plan (`House_to_Home_AI_Implementation_Plan.pdf`). Engines in `backend/engines/`: FirstNN (COCO detector + Grounding DINO + MediaPipe faces + optional Gemini VLM), DrinkNN (detector/Grounding fallback, IoU tracker, MediaPipe lips, approach→contact→withdrawal, CLIP brand check with abstain), integrity (SHA-256, DCT pHash, recapture signal), FraudNN (rule weights 35/35/15/25; <30 routine, 30–59 step-up, ≥60 review). `policy.py` decides; `storage.py` award is an idempotent append-only ledger. Configs in `configs/` (challenges.json, sku_catalog.json, policy.json). The app uses it when `window.CCE_VERIFY_API` is set. No accuracy claims until `training/evaluate.py` runs on a locked, household-disjoint test set; `confidence` stays null until a head is trained.
  - Setup: `py -3.12 -m venv backend/.venv`, `backend/.venv/Scripts/pip install -r backend/requirements.txt`.
  - Tests: `cd backend && .venv/Scripts/python -m pytest` (fast) and `-m slow` (real models on `~/Downloads/DrinkNN_*.mp4` and `public/seed/`).
  - Run: `cd backend && REPOSITORY=memory .venv/Scripts/uvicorn api:app --port 8000`.
  - Hosted on Modal (user, 2026-12-01; Hugging Face Docker Spaces need PRO, no Gemini key available): `backend/.venv/Scripts/modal deploy deploy/modal_app.py` → https://lakshya16jain--house-to-home-verify-web.us-east.modal.run, set as `window.CCE_VERIFY_API` in `public/firebase-config.js`. Secret `house-to-home` holds FIREBASE_SERVICE_ACCOUNT. One container (uploads live on its disk). Free plan: $1/month of credit without a card.

## Data model (Firestore)

| Collection | Written by | Notes |
| --- | --- | --- |
| `profiles/{uid}` | API `saveProfile` | firstName, arrivalMonth (YYYY-MM). Nothing else (no campus, user 2026-12-01). |
| `houses/{code}` | API | name, captain, members, earned (older houses may still carry campus/city). Public, for the national House vs House board. |
| `houseMembers/{code}__{uid}` | API | One house per user. Members may edit only their own nudge/hidePts. |
| `housePools/{code}` | API | Shared house points (members only). |
| `leaders/{uid}` | API | Personal ranks: firstName, house, points. |
| `openingAccounts/{uid}` | API | Personal point fields, stamps, attempts. |

Houses hold 2–8 roommates; the House Captain creates the house and shares a 6-character code or link. Solo play stays allowed (deck A14).

## Sign-up

No sign-up (user, 2026-12-01): the app signs each device in as a Firebase anonymous guest and opens on Home. The Vercel API and the Python backend accept any signed-in token, guests included. Email + password remains available from Me → Account.

## Commands

- `npm run build` builds `public/index.html`.
- `vercel deploy --prod` deploys the site and API (CLI logged in as the team account).
- `npm run deploy:rules` deploys Firestore rules and indexes.
- `npm run schedule` publishes the 52 weeks (needs `service-account.json`).
- `http://localhost:5173/?demo=house` shows a sample house with no sign-in.

## Phase log

- **Phase 1 (households):** phone sign-up, profile (first name, arrival month, campus), houses with a House Captain, 2–8 size, one house per user, "squad" renamed to "house" everywhere, House vs House boards (campus, city, national) plus personal ranks.
- **Brand decision (user, 2026-11-27):** use the official Coca-Cola script logo (`public/brand/coca-cola-logo-white.svg`, from Wikimedia Commons, public domain in the US). This overrides the brief's "no logo"; still no ribbon or contour bottle drawn by us.
- **DrinkNN (user, 2026-11-27):** never ask users to show the label or seal. DrinkNN is an optional video of the user enjoying a Coca-Cola (a visible sip of an identifiable Coca-Cola product); it cannot prove purchase, so receipts carry purchase points. See `docs/` AI implementation plan principles: no identity matching, no brand from red colour alone.
