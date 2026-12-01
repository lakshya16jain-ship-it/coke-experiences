"""Builds a 20-second looping video on how the AI checks work and the fraud console, same style as the walkthrough.

Run with the backend venv:  backend/.venv/Scripts/python scripts/make-ai-video.py
Output: docs/walkthrough/coca-cola-experiences-ai-and-fraud.mp4 (vertical 1080x1920, 30 fps, H.264).

The AI panels show real model output, not illustrations:
- FirstNN on public/seed/clink.jpg for week 3 "First poutine" (detector + Grounding DINO + CLIP verify).
- DrinkNN mouth-to-drink distance per frame on the DrinkNN_Reactive test clip (8 fps).
- The CLIP brand check's top labels on that clip, where it abstains.
- FraudNN's rule weights and thresholds from configs/policy.json.
"""
import importlib.util
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("walk", ROOT / "scripts" / "make-walkthrough-video.py")
walk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(walk)

PANELS = ROOT / "docs" / "walkthrough" / "ai-panels"
PW, PH = 780, 1688  # same size as the app screenshots
RED, INK, MUTE, LINE, BG = (227, 6, 19), (28, 22, 23), (122, 110, 112), (232, 226, 225), (247, 241, 240)
GREEN, AMBER = (31, 138, 76), (178, 115, 0)
F = walk.font


def header(d: ImageDraw.ImageDraw, title: str, sub: str) -> None:
    d.rounded_rectangle([0, -40, PW, 250], 44, fill=RED)
    d.text((40, 96), title, font=F(64), fill=(255, 255, 255))
    d.text((40, 180), sub, font=F(30, bold=False), fill=(255, 255, 255))


def card(d, box):
    d.rounded_rectangle(box, 34, fill=(255, 255, 255))


def firstnn_panel() -> Image.Image:
    img = Image.new("RGB", (PW, PH), BG)
    d = ImageDraw.Draw(img)
    header(d, "FirstNN", "Week 3 · First poutine")
    photo = Image.open(ROOT / "public" / "seed" / "clink.jpg").convert("RGB")
    s = (PW - 80) / photo.width
    photo = photo.resize((PW - 80, round(photo.height * s)))
    crop_h = 1010
    photo = photo.crop((0, 140, photo.width, 140 + crop_h))
    pd = ImageDraw.Draw(photo)
    r = json.loads((PANELS / "firstnn_clink.json").read_text())
    for det in r["detections"][0]:
        if det["label"] == "person" and det["score"] >= 0.9:
            x0, y0, x1, y1 = (v * s for v in det["box"])
            pd.rectangle([x0, y0 - 140, x1, y1 - 140], outline=(255, 255, 255), width=3)
    g = r["grounded"][0]
    x0, y0, x1, y1 = (v * s for v in g["box"])
    pd.rectangle([x0, y0 - 140, x1, y1 - 140], outline=RED, width=7)
    label = f"fries with gravy {g['score']:.2f}"
    tw = pd.textlength(label, font=F(30))
    pd.rectangle([x0, y0 - 140 - 48, x0 + tw + 24, y0 - 140], fill=RED)
    pd.text((x0 + 12, y0 - 140 - 44), label, font=F(30), fill=(255, 255, 255))
    mask = Image.new("L", photo.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, *photo.size], 30, fill=255)
    img.paste(photo, (40, 290), mask)
    card(d, [40, 1330, PW - 40, 1640])
    d.text((76, 1366), "Finds people and the First itself", font=F(34), fill=INK)
    d.text((76, 1420), f"{r['participants']} people · dish found, confirmed by CLIP", font=F(28, bold=False), fill=MUTE)
    d.text((76, 1462), f"({g['clip_p']:.3f})", font=F(28, bold=False), fill=MUTE)
    d.text((76, 1540), "Verified", font=F(44), fill=GREEN)
    return img


# DrinkNN_Reactive at 8 fps: mouth-to-drink distance in face widths (None = no face or drink that frame).
DIST = {8: 1.03, 9: 0.7, 10: 0.53, 11: 0.31, 12: 0.07, 13: 0.03, 14: 0.0, 15: 0.09, 16: 0.0, 20: 0.0,
        39: 0.0, 40: 0.0, 41: 0.05, 42: 0.19, 43: 0.21, 44: 0.01, 49: 1.69, 50: 1.88, 51: 2.05, 52: 2.34,
        53: 2.43, 54: 2.56, 55: 2.68, 56: 2.62, 57: 2.66, 58: 2.64, 59: 2.58}
PHASES = [(9, "Approach"), (13, "Sip"), (49, "Lower")]


def drinknn_panel() -> Image.Image:
    img = Image.new("RGB", (PW, PH), BG)
    d = ImageDraw.Draw(img)
    header(d, "DrinkNN", "Watches the sip, frame by frame")
    card(d, [40, 300, PW - 40, 1150])
    d.text((76, 336), "Drink to mouth distance", font=F(34), fill=INK)
    d.text((76, 384), "in face widths, 8 frames a second", font=F(26, bold=False), fill=MUTE)
    x0, x1, y0, y1 = 100, PW - 80, 470, 1060
    vmax = 2.8
    X = lambda f: x0 + (x1 - x0) * f / 65
    Y = lambda v: y1 - (y1 - y0) * v / vmax
    for v in (0, 1, 2):
        d.line([x0, Y(v), x1, Y(v)], fill=LINE, width=2)
        d.text((x0 - 34, Y(v) - 16), str(v), font=F(24, bold=False), fill=MUTE)
    d.line([x0, Y(0.15), x1, Y(0.15)], fill=RED, width=2)
    d.text((x1 - 170, Y(0.15) - 36), "touching", font=F(24, bold=False), fill=RED)
    pts = sorted(DIST.items())
    run = []
    for f, v in pts:
        if run and f - run[-1][0] > 4:
            d.line([(X(a), Y(b)) for a, b in run], fill=INK, width=6) if len(run) > 1 else None
            run = []
        run.append((f, v))
    if len(run) > 1:
        d.line([(X(a), Y(b)) for a, b in run], fill=INK, width=6)
    for f, v in pts:
        d.ellipse([X(f) - 7, Y(v) - 7, X(f) + 7, Y(v) + 7], fill=INK)
    for f, name in PHASES:
        d.line([X(f), y0 - 10, X(f), y1], fill=RED, width=3)
        w = d.textlength(name, font=F(26))
        x = X(f) - w - 8 if name == "Approach" else X(f) + 8  # Approach and Sip sit close together: put them on either side
        d.text((x, y0 - 46), name, font=F(26), fill=RED)
    card(d, [40, 1190, PW - 40, 1640])
    for k, (title, sub) in enumerate([("Approach, sip, lower", "All three seen, in order"),
                                      ("One person", "The same face takes the sip"),
                                      ("No identity matching", "Faces are only used for the mouth")]):
        y = 1226 + k * 134
        d.text((76, y), title, font=F(34), fill=INK)
        d.text((76, y + 50), sub, font=F(28, bold=False), fill=MUTE)
    return img


def brand_panel() -> Image.Image:
    img = Image.new("RGB", (PW, PH), BG)
    d = ImageDraw.Draw(img)
    header(d, "Brand check", "Reads the logo, never the colour")
    card(d, [40, 300, PW - 40, 1000])
    d.text((76, 336), "What the model thinks it sees", font=F(34), fill=INK)
    bars = [("Energy drink", 0.356), ("Red juice", 0.279), ("Dr Pepper", 0.089)]
    for k, (name, p) in enumerate(bars):
        y = 430 + k * 170
        d.text((76, y), name, font=F(32, bold=False), fill=INK)
        d.text((PW - 76 - d.textlength(f"{p:.0%}", font=F(32)), y), f"{p:.0%}", font=F(32), fill=INK)
        d.rounded_rectangle([76, y + 56, PW - 76, y + 92], 18, fill=LINE)
        d.rounded_rectangle([76, y + 56, 76 + (PW - 152) * p / 0.45, y + 92], 18, fill=MUTE)
    card(d, [40, 1040, PW - 40, 1640])
    d.text((76, 1080), "Not sure?", font=F(44), fill=AMBER)
    d.text((76, 1150), "It says so.", font=F(44), fill=AMBER)
    for k, line in enumerate(["No label is clear enough here, so it", "abstains and a person takes a look.", "",
                              "A clear Coca-Cola, Coke Zero or Diet", "Coke logo is what earns the bonus."]):
        d.text((76, 1240 + k * 46), line, font=F(30, bold=False), fill=MUTE)
    return img


def fraudnn_panel() -> Image.Image:
    img = Image.new("RGB", (PW, PH), BG)
    d = ImageDraw.Draw(img)
    header(d, "FraudNN", "Adds up risk from real signals")
    card(d, [40, 300, PW - 40, 1010])
    d.text((76, 336), "Risk points", font=F(34), fill=INK)
    rules = [("Same photo or video, another account", 35), ("Tried to claim points twice", 35),
             ("Too many checks in an hour or day", 15), ("Referral abuse", 25)]
    for k, (name, w) in enumerate(rules):
        y = 420 + k * 140
        d.text((76, y), name, font=F(30, bold=False), fill=INK)
        d.text((PW - 76 - d.textlength(f"+{w}", font=F(34)), y + 40), f"+{w}", font=F(34), fill=RED)
        if k < len(rules) - 1:
            d.line([76, y + 112, PW - 76, y + 112], fill=LINE, width=2)
    card(d, [40, 1050, PW - 40, 1640])
    d.text((76, 1086), "What happens next", font=F(34), fill=INK)
    for k, (rng, what, col) in enumerate([("0–29", "Goes through", GREEN), ("30–59", "Take a fresh photo", AMBER), ("60+", "A person reviews it", RED)]):
        y = 1160 + k * 100
        d.rounded_rectangle([76, y, 236, y + 64], 32, fill=col)
        d.text((156 - d.textlength(rng, font=F(30)) / 2, y + 12), rng, font=F(30), fill=(255, 255, 255))
        d.text((266, y + 12), what, font=F(32, bold=False), fill=INK)
    d.text((76, 1486), "Never a ban. Sharing a phone or a home", font=F(28, bold=False), fill=MUTE)
    d.text((76, 1526), "is normal for roommates, so it doesn't count.", font=F(28, bold=False), fill=MUTE)
    return img


def main() -> None:
    PANELS.mkdir(parents=True, exist_ok=True)
    for name, make in [("firstnn", firstnn_panel), ("drinknn", drinknn_panel), ("brand", brand_panel), ("fraudnn", fraudnn_panel)]:
        make().save(PANELS / f"{name}.png")
    rel = "../walkthrough/ai-panels/"
    walk.SCENES = [
        ("13-fraud-console", "Every check is scored", "The fraud console."),
        (rel + "firstnn", "FirstNN checks the First", "People and the First, in one photo."),
        (rel + "drinknn", "DrinkNN watches the sip", "Drink up to the mouth, then down."),
        (rel + "brand", "It reads the logo", "Not sure? A person takes a look."),
        (rel + "fraudnn", "FraudNN adds up risk", "Real signals only. Never a ban."),
        ("16-fraud-rings", "Patterns stand out", "Rings and repeat reasons, at a glance."),
        ("17-fraud-queue", "People make the call", "Edge cases go to a reviewer."),
    ]
    walk.SCENE = 20 / len(walk.SCENES)
    walk.OUT = ROOT / "docs" / "walkthrough" / "coca-cola-experiences-ai-and-fraud.mp4"
    walk.main()


if __name__ == "__main__":
    main()
