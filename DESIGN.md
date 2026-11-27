---
name: Coca-Cola Experiences
description: A warm, thumb-first house app that is unmistakably Coca-Cola. Red owns the shell and every celebration; white cards carry one idea each.
colors:
  coke-red: "#E30613"
  coke-red-bright: "#D9000F"
  deep-red: "#B8000A"
  blush: "#FDE8E7"
  warm-ground: "#F7F1F0"
  card-white: "#FFFFFF"
  warm-ink: "#1C1617"
  ink-secondary: "#6E6264"
  ink-muted: "#7A6E70"
  ink-tertiary: "#A99C9E"
  hairline: "rgba(28,22,23,.09)"
  quiet-fill: "rgba(28,22,23,.06)"
typography:
  display:
    fontFamily: "TCCC Unity Headline, Figtree, system-ui, sans-serif"
    fontSize: "40px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "TCCC Unity Headline, Figtree, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.015em"
  figure:
    fontFamily: "TCCC Unity Headline, Figtree, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.01em"
    fontFeature: "\"tnum\" 1"
  title:
    fontFamily: "TCCC Unity Headline, Figtree, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.1
  action:
    fontFamily: "TCCC Unity Headline, Figtree, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 800
    lineHeight: 1.15
  body:
    fontFamily: "TCCC Unity Text, Figtree, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.4
    fontFeature: "\"tnum\" 1"
  body-secondary:
    fontFamily: "TCCC Unity Text, Figtree, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.4
  label:
    fontFamily: "TCCC Unity Text, Figtree, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.2
rounded:
  logo-slot: "8px"
  tab: "18px"
  card: "22px"
  sheet: "28px"
  header: "30px"
  pill: "999px"
spacing:
  stack: "12px"
  gutter: "16px"
  card: "18px"
  header: "20px"
components:
  button-primary:
    backgroundColor: "{colors.coke-red}"
    textColor: "{colors.card-white}"
    typography: "{typography.action}"
    rounded: "{rounded.pill}"
    height: "54px"
  button-primary-on-red:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.deep-red}"
    rounded: "{rounded.pill}"
    height: "50px"
  button-ghost:
    backgroundColor: "{colors.blush}"
    textColor: "{colors.deep-red}"
    rounded: "{rounded.pill}"
    height: "50px"
  button-small:
    backgroundColor: "{colors.coke-red}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.pill}"
    height: "40px"
    padding: "0 14px"
  button-disabled:
    backgroundColor: "{colors.quiet-fill}"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.pill}"
  card:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.warm-ink}"
    rounded: "{rounded.card}"
    padding: "18px"
  house-card:
    backgroundColor: "{colors.deep-red}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.card}"
    padding: "18px 18px 16px"
  red-header:
    backgroundColor: "{colors.coke-red}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.header}"
    padding: "20px"
  nav-tab:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.tab}"
  nav-tab-active:
    backgroundColor: "{colors.coke-red}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.tab}"
  cap-badge:
    backgroundColor: "{colors.coke-red}"
    textColor: "{colors.card-white}"
    size: "40px"
---

# Design System: Coca-Cola Experiences

## Overview

**Creative North Star: "The Fridge Door"**

Every top-level screen opens on a flat field of Coke red, the way a can or a fridge door does, and the content sits below it on a faint red-tinted ground in warm white cards. The house leads: on Home the red header runs straight into a deeper red house card holding the pot, the housemates' bottle-cap faces and one status line. After that come white cards, each carrying one idea and at most one big red action. Red is never decoration. It marks the shell (headers, active tab), the house, and anything that earns or celebrates points.

The density is relaxed and thumb-first: a single column capped at 560px, 12px between cards, generous 50 to 54px pill actions, and heavy display type set tight. Depth is soft and warm: a two-layer ambient shadow under white cards, a red-tinted lift under the house card and primary pills, and no glass or blur on the redesigned surfaces. Motion is a soft spring on press, a calm fade-and-rise on entry, and one fizz of bubbles through the house card each time points land in the pot.

The system refuses the coffee-chain loyalty dashboard (a balance hero over an offer carousel) and the old full-screen map. The map survives as a greyscale card so that red stays the only hue on screen.

**Key Characteristics:**
- Coke red header field on every top-level screen, rounded 30px at the bottom.
- The house card, a deep-red gradient, is the hero of Home and the home of the pot.
- Warm white cards (22px radius) on a red-tinted ground, one idea per card.
- Pill-shaped actions everywhere, solid red for the primary one.
- A crimped bottle-cap silhouette for avatars, house faces and point badges.
- Heavy, tightly tracked display type and tabular figures for every number.
- Springy press feedback, staggered entrances and the fizz, all skipped under reduced motion.

## Colors

One committed brand red over warm, red-tinted neutrals; no second accent hue in the shell.

### Primary
- **Coke Red** (#E30613): The field colour of every header, the active tab, primary pills, completed stamps, cap avatars and badges, selection highlight and the focus ring. This red was chosen over the brighter #F40009 because it holds WCAG AA (about 4.8:1) with white text in both directions.
- **Bright Red** (#D9000F): Used only as the top-left start of the 165° red gradient on the house card and the prize card. It is never a flat fill.
- **Deep Red** (#B8000A): The gradient end and the depth colour. It is also the text colour on white or blush surfaces that sit on red (white pills in the header, the streak pill, ghost buttons, tags, the selected segment), and the highlighted name of the current house in rankings. Its translucent form tints the house card's lift shadow.

### Secondary
- **Blush** (#FDE8E7): The quiet red. It fills ghost buttons, the current house's row in rankings and un-done housemate avatars, and draws the inset ring around the empty house card.

### Neutral
- **Warm Ground** (#F7F1F0): The page background beneath the cards. It carries a faint red tint and is never pure grey.
- **Card White** (#FFFFFF): Cards, the tab bar (97% opaque), the white pill on red, and all text on red.
- **Warm Ink** (#1C1617): Body and heading text. It is a warm near-black, never #000.
- **Secondary Ink** (#6E6264): Supporting lines under titles and the text of disabled buttons.
- **Muted Ink** (#7A6E70): Inactive tab labels and meta text.
- **Tertiary Ink** (#A99C9E): Unreached stamps and other future-state marks only. It falls below AA for text, so it never carries information on its own.
- **Hairline** (rgba(28,22,23,.09)): Row dividers, the tab bar's top border, unreached stamp rings.
- **Quiet Fill** (rgba(28,22,23,.06)): Disabled buttons and locked price chips.

### Named Rules
**The Red Means Us Rule.** Red appears in three places only: the shell (header field, active tab), the house, and anything that earns or celebrates points. A white card gets at most one solid red element.

**The Only Hue Rule.** No other hue competes with red in the shell; the one exception is a small gold (#FFC23D) streak flame. Third-party imagery that brings its own colour, such as the map tiles, is desaturated (grayscale(1) contrast(.9) brightness(1.06)).

**The Deep Red Text Rule.** Red text on a light surface uses Deep Red, not Coke Red, wherever it must read as text (pill labels, tags, the selected segment, ghost buttons, the current house's name in rankings).

## Typography

**Display Font:** TCCC Unity Headline (with Figtree, then system-ui)
**Body Font:** TCCC Unity Text (with Figtree, then system-ui, -apple-system, Segoe UI, Roboto)

**Character:** A heavy, friendly, tightly tracked display voice for names, numbers and actions over a plain, highly legible text face for everything you read. TCCC Unity is a team-supplied brand asset that is not in the repository yet, so the shipped build renders in Figtree (weights 500 to 900 from Google Fonts). The legacy stylesheet still declares local() aliases named "Unity Text" and "Unity Headline"; they are the same sanctioned brand family, and the brand layer's stacks override them.

### Hierarchy
- **Display** (800, 40px, 1.0, -0.02em): The title in the red header on each top-level screen ("Passport", "Spend the pot", "House ranks").
- **Headline** (800, 25 to 26px, 1.08, -0.015em): The house name on the house card and the title of this week's First.
- **Figure** (800, 30px, 1.0, tabular): The pot total on the house card, which counts up when points land.
- **Title** (700, 20 to 22px, 1.1): Card titles and season headings ("Top houses this season", "Fall").
- **Action** (800, 19px): Primary pill labels and short card titles ("Open a Coke", "Around you").
- **Body** (500, 16px, 1.4): Rows, list items and running text. Supporting lines are 15px in Secondary Ink, and the house card's status line is 15px/1.4 white with its count in 800. Numbers stay bound to their units with non-breaking spaces ("500 mL", "×1.5 for 2+") so a figure never wraps away from what it counts.
- **Label** (700 to 800, 12 to 13px): Stamp captions, pot captions ("pts in the pot"), the demo-data pill.

### Named Rules
**The Tabular Figures Rule.** Every number (pot, points, ranks, stamp numbers, costs) is set with tabular figures. The body sets `"tnum" 1` globally, and display numbers repeat it.

**The Heavy Display Rule.** Display, headline and action text is always 800 with slightly negative tracking. Weight, not size, makes the hierarchy.

## Layout

Single column, mobile-first, the same design on iPhone, Android and the web. Content is capped at 560px and centred (528px inside the Home header), with a 16px side gutter for cards and 20px inside the red header. On Home the header ends with a 30px radius and the first card overlaps it by 30px (margin-top -30px), so the house card visibly grows out of the red field. Cards stack with a 12px gap and use 18px internal padding.

The bottom tab bar holds five equal tabs (Home, House, Passport, Rewards, Me) and respects the safe-area inset. At 700px and wider the bar becomes a 560px centred sheet with 22px top corners and a hairline border, so desktop reads as the phone column on a warm ground rather than a stretched layout.

Touch targets are at least 44px (map tools 44px, small pills 40px tall within padded rows, primary pills 50 to 54px).

## Elevation & Depth

A soft, warm hybrid. White cards lift off the ground with one low two-layer ambient shadow. Red surfaces get a red-tinted lift, and the house card adds a 1px inner top highlight. Nothing uses blur or glass. The redesign strips backdrop-filter from the header pills, the map tools and the legend.

### Shadow Vocabulary
- **Card ambient** (`box-shadow: 0 1px 2px rgba(28,22,23,.05), 0 6px 18px rgba(28,22,23,.06)`): Every white card and the map legend.
- **House lift** (`box-shadow: 0 12px 26px rgba(184,0,10,.28), inset 0 1px 0 rgba(255,255,255,.18)`): The house card. The prize card uses the same lift at .25 without the highlight.
- **Red pill glow** (`box-shadow: 0 6px 14px rgba(227,6,19,.25)`): The full-width primary pill inside a white card.
- **On-red pill shadow** (`box-shadow: 0 6px 14px rgba(120,0,6,.25)`): The white primary pill sitting on the red header.

### Named Rules
**The Warm Shadow Rule.** Shadows are tinted with Warm Ink or with red, never neutral black, and always soft and offset straight down.

## Shapes

Generously rounded and friendly. Cards are 22px, the Home and page headers are rounded 30px on their bottom corners only, bottom sheets 28px on top, and active tabs are 18px rounded pills. Every action is a full pill (999px), as is the segmented control in the header (dark translucent track, white selected thumb). Avatars, house faces and the "Open a Coke" point badge are clipped to a flat crimped bottle-cap silhouette (the `--cap` SVG mask, 24 crimps) instead of a circle. Passport stamps stay circular, so the cap marks people and points while the stamp marks an achievement.

## Components

### Buttons
Tactile, confident pills.
- **Shape:** Full pill (999px), weight 800, min height 50px. The primary action in the week card is 54px.
- **Primary:** Coke Red with white 19px display text and the red pill glow. Point values ride inside the label ("Take my selfie · +100", "Get it · 200").
- **On red:** White pill with Deep Red text and the on-red shadow ("Submit this week's First").
- **Ghost:** Blush fill with Deep Red text ("Invite housemates", "Nudge").
- **Small:** 40px tall, weight 700, Coke Red inside cards.
- **Disabled / locked:** Quiet Fill with Secondary Ink, showing the cost only ("2,000").
- **Press:** A spring scale to 0.95 on pointer-down and a spring back on release (see Motion). Focus is a 3px Coke Red outline offset 2px.

### Cards / Containers
- **Corner Style:** 22px.
- **Background:** Card White on Warm Ground.
- **Shadow Strategy:** Card ambient (see Elevation & Depth).
- **Border:** None. Rows inside a card are divided by Hairline.
- **Internal Padding:** 18px (14px 18px on list cards).
- **Row values:** The trailing value in a row (points, multipliers) is Secondary Ink and right-aligned, and may wrap onto two lines within 55% of the row rather than crowd the label.

### Navigation
- **Tab bar:** White at 97% opacity with a hairline top border. Each tab is an SVG icon over a 700-weight label in Muted Ink.
- **Active:** A solid Coke Red 18px pill with white icon and label. Background and colour change over .25s on the house spring curve.
- **Desktop:** At 700px and wider the bar is centred at 560px with 22px top corners.
- **In-page segments:** A pill track of rgba(0,0,0,.2) on the red header with a white selected thumb carrying Deep Red text.

### Red Header
The flat Coke Red field that opens every top-level screen: a Display title, a 17px/600 white supporting line, and optionally one white pill or a segmented control, rounded 30px at the bottom. On Home it carries the logo slot, the app name and the streak pill (white, Deep Red figures, gold flame SVG).

**Demo marker.** Only on the sample-data route, each red header opens with an in-flow pill reading "Sample house · demo data": 13px/700 white on a translucent dark track (rgba(0,0,0,.25)), 4px 10px padding, full pill, 10px above the title. It sits in the header's flow and never overlays content.

### House Card (signature)
The hero of the app and the home of the pot. A 165° gradient from Bright Red to Deep Red with the house lift. Top row: house name (Headline) at left, pot total (Figure) with "pts in the pot" at right. Then up to eight 40px bottle-cap faces: white with Deep Red initials when that housemate has done this week's First, translucent white (24%) when not, and a 12% "+" cap when the house is under two people. One status line closes it ("3 of 5 did First hockey on TV · 640 pts to a T-shirt"). When the user has no house, the empty state is a white card with a Blush inset ring, the name in Coke Red, and a full-width red "Set up my house" pill.

### Bottle-Cap Badge
Crimped-cap silhouettes in Coke Red with white 800 text. Used for avatars in lists and rankings (Blush with Deep Red initials when not done), for the house faces, and for the 58px "+10" on the Open a Coke card.

### Passport Stamp
A 4-column grid of circles inside a white card. Stamped: solid Coke Red with a 3px translucent-white inset ring and white number. This week: white with a 3px Coke Red inset ring and red number. Not yet: white with a hairline ring and Tertiary Ink number. Captions are 12px/600, and pending point values are in Deep Red.

### Motion
Built on Motion (motion.dev). Every effect is skipped when the user prefers reduced motion or Motion fails to load, and the end state is set instantly.
- **Entry:** Fade and rise 14 to 16px on a spring (stiffness 380, damping 30). Cards stagger 20 to 35ms apart, and the header enters from -10px.
- **Press:** Scale to 0.95 (spring 600/30), release back to 1 (spring 500/15).
- **Count:** The pot counts up over 0.4 to 1.2s, ease-out, then pops to 1.1×.
- **Fizz (signature):** When the verified balance rises, 16 white bubbles (4 to 13px, 55% white) rise through the house card over 1.1 to 1.9s. One fizz per points event.
- **Stamp landing:** A new stamp drops from 2.4× with a -18° turn and settles over 0.7s.
- **Confetti:** A radial burst of 26 to 34 small bits for big moments (house started or joined, reward claimed, opening verified).

## Do's and Don'ts

### Do:
- **Do** open every top-level screen on the flat Coke Red (#E30613) header field, rounded 30px at the bottom.
- **Do** put the house first: the house card leads Home, and the current house's row is Blush in every ranking.
- **Do** give each white card (22px radius, 18px padding, card ambient shadow) one idea and at most one solid red action.
- **Do** make every action a full pill, with point values inside the label ("Take my selfie · +100").
- **Do** clip people and point badges to the bottle-cap mask and keep stamps circular.
- **Do** set all numbers in tabular figures and display text at 800 with negative tracking.
- **Do** use Deep Red (#B8000A) for red text on white or blush.
- **Do** keep one fizz per points event and skip all motion under prefers-reduced-motion.
- **Do** use the official Coca-Cola logo file supplied by the team in the logo slot. Until it arrives, show the dashed placeholder, and only in demo.

### Don't:
- **Don't** redraw, trace or imitate the Coca-Cola logo; it is a team-supplied asset.
- **Don't** swap in #F40009 for white-text surfaces; it fails the AA contrast the brand red was chosen for.
- **Don't** build a balance hero over an offer carousel, or put the map back as the first screen.
- **Don't** let another hue into the shell: desaturate third-party imagery such as map tiles.
- **Don't** use glass, backdrop blur or neutral-black shadows on brand surfaces.
- **Don't** set body or heading text in pure #000. Use Warm Ink (#1C1617).
- **Don't** use Tertiary Ink (#A99C9E) for anything a user must read.
