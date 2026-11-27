# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

One consistent design on iPhone, Android and the web (confirmed). The phone apps are the same web app in a Capacitor shell; they do not switch to iOS or Material conventions per platform.

## Users

Primary: university students living together in off-campus shared housing, including many newcomers to Canada (international students and young permanent residents). Anyone sharing a house (young workers, co-ops) can join and should feel welcome; student and newcomer life is the centre of gravity, not a gate.

They use the app as a household: one person usually starts the house and invites the rest, then everyone installs it on their own phone and contributes. Use happens in short moments: on the way out to an activity, at the moment of opening a drink, at home on the couch checking the pot or nudging a housemate.

## Product Purpose

Coca-Cola Experiences turns a shared house into a team. Each week a new "First" (a Canadian or house-life activity) unlocks; housemates do it, prove it with a live selfie, and earn points. Every point any housemate earns lands in one shared house pot that anyone in the house can spend on rewards.

For Coca-Cola (BU111 Live Case #6), success means moving these households to buying Coke weekly or more, through recurring weekly Firsts and verified Coke openings, and making Coke part of shared house rituals.

## Positioning

Loyalty programs reward individuals. This one rewards a household: points are pooled, the house is the unit that ranks, earns and spends, and housemates pull each other along (nudges, a bonus when housemates do the same First). Purchases are verified by watching a Coke actually being opened (DrinkNN), not by uploading receipts.

## Operating Context

- Sign up with email, verify, then join a house with a 6-character code or invite link, or start one and share its code/QR in the group chat. Houses hold up to 10 people.
- Weekly First: 52 Firsts across Fall, Winter, Spring, Summer (Sep 2026 – Sep 2027). Any First can be done any time; doing it in its own week doubles points. Proof is a live in-app selfie checked by AI (person present, activity visible, genuine camera photo).
- DrinkNN: a short live camera-and-microphone clip of a sealed Coca-Cola being opened, verified on the server: +10 points.
- Points: 50 / 100 / 200 per First by time and money committed; 2× in its own week; weekly streak bonus up to +50%; ×1.25 / ×1.5 when one / two-plus housemates did the same First; staffed events +50. About 1.25¢ per point.
- Rewards, spent from the house pot: Coke bottle 200, 6-pack 500, tote 1,000, grand-prize entry 1,500 (a trip home, drawn at Week 52), T-shirt 2,000.
- Memories: opted-in verified selfies are kept privately and turned into a season recap video on the phone.
- Houses compete on a public ranking of total points.

## Capabilities and Constraints

- Static web app (no framework) built from `src/` into `public/index.html`; served on Vercel with a serverless API (`api/`, `server/`); Firebase Auth and Firestore on the free plan; Gemini for verification.
- Must work one-handed on a phone, in a browser and inside the Capacitor shell; camera and microphone are required for selfies and DrinkNN.
- Server owns all points, house membership and the pot; the client never computes balances.
- Terminology: "house" (the squad), "pot" (shared points), "First" (weekly activity), "Passport" (the 52 Firsts), "DrinkNN" (opening check).
- Undecided: final app ID and store listing; whether houses can be larger than 10; the merch rewards' exact prices.

## Brand Commitments

- Full Coca-Cola branding (confirmed): the app should read as an official Coca-Cola campaign, in Coca-Cola red and the Coca-Cola look and feel.
- Name: Coca-Cola Experiences.
- The official Coca-Cola logo and the TCCC Unity typefaces are required brand assets and are not in the repository yet; the team supplies authorized files. Never redraw or imitate the logo.
- Current legal line: "BU111 Live Case #6 prototype. Not affiliated with The Coca-Cola Company." Public release depends on Coca-Cola's permission.

## Evidence on Hand

- 52 Firsts, evidence prompts and point values: `src/js/01-core.js`; printed poster: `docs/52-firsts.pdf`.
- DrinkNN research and model card: `docs/DrinkNN_paper.pdf`, `drinknn/cnn/MODEL_CARD.md`.
- Sample feed photos: `public/seed/` (clink, hug, sign); app icons: `public/icons/`.
- Demo house with sample data: `/?demo=house`.
- No real users, testimonials, usage data, partner retailers or press exist. Do not fabricate any.

## Product Principles

1. The house is the hero. Every screen should answer "how is our house doing?" before "how am I doing?".
2. Proof without friction: verification happens in the moment (selfie, opening) in a few taps, never paperwork.
3. Pull, don't push: housemates motivate each other; the app makes that easy and never shames anyone.
4. Real Coke moments: drinking Coke together is a natural part of the activities, not a toll gate.
5. Honest and private: show what is shared with the house, keep everything else private, and never ask for immigration details.

## Accessibility & Inclusion

Audience includes people for whom English is a second language: plain, short copy and clear labels. Meet WCAG 2.2 AA contrast and touch-target sizes. Respect reduced-motion preferences (already implemented). Cultural content (Diwali, Lohri, Holi, Vaisakhi) is presented as welcoming, not exotic.
