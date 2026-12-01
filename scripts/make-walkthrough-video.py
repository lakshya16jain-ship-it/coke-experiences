"""Builds a 20-second looping walkthrough video from the app screenshots in docs/screens.

Run with the backend venv (needs Pillow, numpy, imageio, imageio-ffmpeg):
  backend/.venv/Scripts/python scripts/make-walkthrough-video.py
Output: docs/walkthrough/house-to-home-walkthrough.mp4 (1920x1080, 30 fps, H.264). The last scene
crossfades into the first, so it loops seamlessly.
"""
from pathlib import Path

import imageio.v2 as imageio
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SCREENS = ROOT / "docs" / "screens"
OUT = ROOT / "docs" / "walkthrough" / "house-to-home-walkthrough.mp4"

W, H, FPS = 1920, 1080, 30
SCENE, FADE = 2.5, 0.4  # seconds per scene, crossfade length
RED, CREAM, WHITE = (227, 6, 19), (247, 241, 240), (255, 255, 255)

SCENES = [
    ("01-home", "Open the app", "No sign-up. This week's First is waiting."),
    ("12-house-join-or-start", "Join your house", "Enter the 6-letter code from your House Captain."),
    ("02-house", "One shared points pot", "See which roommates have done this week's First."),
    ("10-weekly-first-selfie", "Do the First, snap a selfie", "Our model checks it. 2× points in its own week."),
    ("11-enjoy-a-coke-drinknn", "Enjoy a Coke on camera", "A quick sip of Coca-Cola earns a bonus."),
    ("06-passport", "Fill your Passport", "52 Canadian Firsts, a new one every week."),
    ("03-house-ranks-canada", "Climb the ranks", "House vs House, across Canada."),
    ("07-rewards", "Win a trip home", "Spend points on Cokes, merch and the grand prize draw."),
]


def font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    for name in (["segoeuib.ttf", "arialbd.ttf"] if bold else ["segoeui.ttf", "arial.ttf"]):
        try:
            return ImageFont.truetype(f"C:/Windows/Fonts/{name}", size)
        except OSError:
            continue
    return ImageFont.load_default()


F_BRAND, F_STEP, F_TITLE, F_SUB = font(34), font(30), font(88), font(40, bold=False)


def wrap(draw: ImageDraw.ImageDraw, text: str, fnt, width: int) -> list[str]:
    lines, line = [], ""
    for word in text.split():
        test = (line + " " + word).strip()
        if draw.textlength(test, font=fnt) <= width:
            line = test
        else:
            lines.append(line)
            line = word
    return lines + [line]


def phone(name: str, height: int) -> Image.Image:
    """Screenshot with rounded corners, a dark bezel and a soft shadow, on a transparent canvas."""
    shot = Image.open(SCREENS / f"{name}.png").convert("RGB")
    w = round(shot.width * height / shot.height)
    shot = shot.resize((w, height), Image.Resampling.LANCZOS)
    pad, bezel, radius = 60, 14, 58
    canvas = Image.new("RGBA", (w + 2 * (pad + bezel), height + 2 * (pad + bezel)), (0, 0, 0, 0))
    shadow = Image.new("L", canvas.size, 0)
    ImageDraw.Draw(shadow).rounded_rectangle([pad, pad + 18, pad + w + 2 * bezel, pad + height + 2 * bezel + 18], radius + bezel, fill=110)
    canvas.putalpha(shadow.filter(ImageFilter.GaussianBlur(28)))
    canvas = Image.composite(Image.new("RGBA", canvas.size, (60, 20, 20, 255)), Image.new("RGBA", canvas.size, (0, 0, 0, 0)), canvas.getchannel("A"))
    ImageDraw.Draw(canvas).rounded_rectangle([pad, pad, pad + w + 2 * bezel, pad + height + 2 * bezel], radius + bezel, fill=(24, 18, 19, 255))
    mask = Image.new("L", (w, height), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w, height], radius, fill=255)
    canvas.paste(shot, (pad + bezel, pad + bezel), mask)
    return canvas


def background() -> Image.Image:
    img = Image.new("RGB", (W, H), CREAM)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 1010, H], fill=RED)
    d.text((120, 110), "COCA-COLA  ·  HOUSE TO HOME", font=F_BRAND, fill=WHITE)
    return img


def caption(index: int, title: str, sub: str) -> Image.Image:
    """The scene's text and progress dots on a transparent layer, so captions fade without overlapping."""
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    x = 120
    d.text((x, 330), f"STEP {index + 1} OF {len(SCENES)}", font=F_STEP, fill=WHITE)
    y = 385
    for line in wrap(d, title, F_TITLE, 800):
        d.text((x, y), line, font=F_TITLE, fill=WHITE)
        y += 100
    y += 22
    for line in wrap(d, sub, F_SUB, 780):
        d.text((x, y), line, font=F_SUB, fill=WHITE)
        y += 54
    for k in range(len(SCENES)):  # progress dots
        cx = x + 12 + k * 40
        d.ellipse([cx - 9, 950 - 9, cx + 9, 950 + 9], fill=WHITE if k == index else (240, 120, 126))
    return img


def phone_layer(bg: Image.Image, ph: Image.Image, t: float) -> Image.Image:
    """t in 0..1 across the scene: the phone rises slightly and grows a touch for gentle motion."""
    ease = 0.5 - 0.5 * np.cos(np.pi * t)
    scale = 1.0 + 0.035 * ease
    p = ph.resize((round(ph.width * scale), round(ph.height * scale)), Image.Resampling.BILINEAR)
    frame = bg.copy()
    cx = 1010 + (W - 1010) // 2
    top = round((H - p.height) / 2 + 24 - 36 * ease)
    frame.paste(p, (cx - p.width // 2, top), p)
    return frame


def with_caption(frame: Image.Image, cap: Image.Image, opacity: float) -> Image.Image:
    if opacity <= 0:
        return frame
    layer = cap if opacity >= 1 else Image.fromarray((np.asarray(cap) * np.array([1, 1, 1, opacity])).astype(np.uint8), "RGBA")
    out = frame.convert("RGBA")
    out.alpha_composite(layer)
    return out.convert("RGB")


def main() -> None:
    phone_h = 900
    bg = background()
    caps = [caption(i, title, sub) for i, (_, title, sub) in enumerate(SCENES)]
    phones = [phone(name, phone_h) for name, _, _ in SCENES]
    per = round(SCENE * FPS)
    fade = round(FADE * FPS)
    total = per * len(SCENES)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    writer = imageio.get_writer(str(OUT), fps=FPS, codec="libx264", quality=8, pixelformat="yuv420p",
                                macro_block_size=8, ffmpeg_params=["-movflags", "+faststart"])
    for f in range(total):
        i, local = divmod(f, per)
        # Each scene's timeline spans its own slot plus the fade into the next one.
        frame = phone_layer(bg, phones[i], (local + fade) / (per + fade))
        if local >= per - fade:  # crossfade into the next scene (the last one fades into the first: seamless loop)
            j = (i + 1) % len(SCENES)
            a = (local - (per - fade) + 1) / (fade + 1)
            frame = Image.blend(frame, phone_layer(bg, phones[j], (local - (per - fade)) / (per + fade)), a)
            # Captions dip: the old one fades out, then the new one fades in, never both at once.
            frame = with_caption(frame, caps[i], 1 - 2 * a) if a < 0.5 else with_caption(frame, caps[j], 2 * a - 1)
        else:
            frame = with_caption(frame, caps[i], 1.0)
        writer.append_data(np.asarray(frame))
    writer.close()
    print(OUT, f"{total / FPS:.1f}s", f"{OUT.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
