# Coca-Cola Experiences

Coca-Cola Experiences is a mobile loyalty app for newcomers to Canada. The Passport contains 52 weekly activities. A live selfie of the user doing the activity, verified by Gemini, earns a stamp and 100 points. Verified selfies can be kept as private Digital Memories and turned into a recap video on the phone. DrinkNN is a separate live camera-and-microphone check that awards 10 points for a verified opening.

This project was developed for Wilfrid Laurier University BU111 Live Case #6. It is an independent student project.

## Run the app

Requirements: Node.js 22 LTS or later, npm, and a modern browser.

```sh
npm run start
```

| Route | Purpose |
| --- | --- |
| [App](http://localhost:5173/) | Home, map, Passport, events, rewards, and account |
| [About](http://localhost:5173/about.html) | Public campaign explainer and app entry |
| [DrinkNN practice](http://localhost:5173/?demo=drinknn) | Local live capture and camera/audio feedback after sign-in |

On a phone, use an HTTPS deployment or the installed Capacitor build. The map uses attributed OpenStreetMap tiles by default for development. Configure a production tile provider through `window.CCE_MAP_TILES` and `window.CCE_MAP_ATTRIBUTION`. Current location is requested only when users tap the location control.

### Present DrinkNN

1. Open the app and tap **Open a Coke**. Use a sealed can, PET bottle, glass bottle, or another clearly branded sealed package.
2. Select the package and allow camera and microphone access. Show the label and intact seal until prompted.
3. Open the package in frame and briefly hold the opened seal toward the camera.
4. The live preview reports package and audio signals. A connected, verified account receives the server verdict and exactly 10 points for an accepted opening. Practice mode shows detector signals and does not award campaign points.

The server sends the short clip to Google Gemini for a verdict on the visible product, package continuity, and seal transition. The app does not upload practice clips or retain submitted clips in Firestore. The existing three-class TensorFlow.js model supplies visual feedback and does not establish an approved seal transition. See the [model card](drinknn/cnn/MODEL_CARD.md) for its dataset and limitations.

## Install on Android and iOS

The web bundle runs inside Capacitor. Expo Go does not run this project.

- **Android**: Install Android Studio and its SDK. Run `npm install`, `npm run cap:android`, and `npx cap open android`. For a debug installer, the repository also has an **Android APK** GitHub Actions workflow.
- **iOS**: On a Mac with Xcode, run `npm install`, `npm run cap:ios`, and `npx cap open ios`. Configure signing, test on a physical iPhone, then archive for TestFlight.
- On subsequent builds, run `npm run build` and `npx cap sync`. Keep the camera and microphone usage declarations installed with `npm run cap:permissions`.
- For the genuine brand typeface, install TCCC Unity Text and Headline on the design machine or add authorized WOFF2 files for the release build. The app specifies Unity and falls back to Arial when it is unavailable.

## Connect Firebase and Gemini

1. Authenticate the Firebase CLI using `npx firebase-tools login`. Select the intended Firebase project with `npx firebase-tools use --add`.
2. Register a Firebase web app, create Firestore, and enable Email/Password Authentication. Enable Google if using account linking through Google. Firebase Hosting supplies web configuration on its default domains. For native or other origins, copy `public/firebase-config.example.js` to `public/firebase-config.js` with the project's public web config.
3. For a connected test deployment, use a Blaze project for Cloud Functions. Provision Cloud Storage: Memories and feed photos use it. Set `storageBucket` in `public/firebase-config.js` to the bucket shown in the Firebase console. Install dependencies in `functions/`.
4. Set `DRINKNN_GEMINI_API_KEY` via `npx firebase-tools functions:secrets:set DRINKNN_GEMINI_API_KEY`. Set `DRINKNN_GEMINI_MODEL` in `functions/.env.<project-id>` to a Gemini model available to your project that accepts video and structured JSON output. Keep the key in Secret Manager.
5. Deploy with `npm run deploy -- --only auth,hosting,firestore,functions,storage`. Publish the weekly schedule with `GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run schedule`. Before public access, add abuse controls for paid verification calls and review Firebase and Gemini data-processing terms.
6. Open the app, create an account, and follow the email verification link. This account owns the persistent cloud balance, verified stamps, and privacy preferences.

### Configure the campaign

Use trusted admin tooling to write the following collections. Clients can read the schedule and cannot publish or modify it.

| Collection | Document fields |
| --- | --- |
| `campaignWeeks/{1..52}` | `enabled`, `title`, `evidence`, epoch-millisecond `opensAt` and `closesAt`. `npm run schedule` writes all 52 from `src/js/01-core.js` |
| `campaignEvents/{id}` | `enabled`, `title`, `where`, `description`, `capacity`, `points`, epoch-millisecond `opensAt` and `closesAt`, optional known map `pin` |

The Passport calendar and evidence prompts are in `src/js/01-core.js`. Local preview assumes the campaign began Monday, September 7, 2026 in Toronto, making November 26 Week 12. A connected app uses the Firestore schedule. Verify overlapping schedule windows and approved venue details before publishing.

For each First, the app takes a live selfie with the camera (not the photo library). The `verifyWeeklyFirst` function asks Gemini whether a person is visible, the activity matches, and the image is a genuine camera photo rather than a screenshot, screen, print or generated image. It rejects reused photos, limits attempts to 12 per week, and records one stamp and 100 points per account and week. If the user opts in, the verified selfie is saved to `memories/{uid}/week-{n}.jpg` in Cloud Storage. Memories are read and deleted only through the `getMemoryPhoto` and `deleteMemories` functions, so no client Storage rule exposes them. The recap video is rendered on the phone with a canvas and `MediaRecorder` and shared through the Capacitor Share plugin. Staff issue event check-ins using a short-lived QR ticket, with redemption recorded transactionally.

## Repository layout

| Path | Contents |
| --- | --- |
| `src/` | App shell, styles, Passport, map, live capture, and Firebase adapter |
| `public/` | Built app, public explainer, local model assets, OCR resources |
| `functions/` | Opening verification, Passport claims, event tickets, Firestore transactions |
| `drinknn/` | Existing classifier training and model evaluation |
| `scripts/` | Build, permissions, seed data, and staff administration |
| `docs/` | DrinkNN research paper and supporting figures |

## Release verification

Test on a physical Android phone and iPhone. Test positive and negative capture clips for every eligible package, the camera permission-denied flow, interrupted submission, repeated rewards, reused receipts, and duplicate ticket redemption. Publish supported package types only after passing per-type accuracy and response-time targets. Store signing, full model validation, live cloud deployment, partner reward redemption, and privacy deletion across all cloud records are release gates.
