"""Builds a 20-second looping walkthrough video of Coca-Cola Experiences from the screenshots in docs/screens.

Run with the backend venv (needs Pillow, numpy, imageio, imageio-ffmpeg):
  backend/.venv/Scripts/python scripts/make-walkthrough-video.py
Output: docs/walkthrough/coca-cola-experiences-walkthrough.mp4, vertical 1080x1920, 30 fps, H.264.
The app fills most of the frame; a short caption sits above it. The last scene crossfades into the
first, so it loops seamlessly.
"""
from pathlib import Path

import imageio.v2 as imageio
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SCREENS = ROOT / "docs" / "screens"
OUT = ROOT / "docs" / "walkthrough" / "coca-cola-experiences-walkthrough.mp4"

W, H, FPS = 1080, 1920, 30
SCENE, FADE = 2.0, 0.35  # seconds per scene, crossfade length
RED, WHITE = (227, 6, 19), (255, 255, 255)
PHONE_H = 1430  # the app takes most of the frame
PHONE_TOP = 392

SCENES = [
    ("01-home", "Open the app", "No sign-up. You're straight in."),
    ("12-house-join-or-start", "Join your house", "Enter your House Captain's code."),
    ("02-house", "Share one points pot", "Everyone you live with, together."),
    ("10-weekly-first-selfie", "Do this week's First", "Snap a selfie to prove it."),
    ("11-enjoy-a-coke-drinknn", "Enjoy a Coke on camera", "A quick sip earns a bonus."),
    ("06-passport", "Collect your stamps", "52 Canadian Firsts, one a week."),
    ("14-memories", "Keep your Memories", "Only you see them. Make a recap video."),
    ("03-house-ranks-canada", "Climb the ranks", "House vs House, across Canada."),
    ("07-rewards", "Win a trip home", "Cokes, merch and the grand prize draw."),
    ("15-privacy", "You're in control", "Privacy controls for everything you share."),
]


def font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    for name in (["segoeuib.ttf", "arialbd.ttf"] if bold else ["segoeui.ttf", "arial.ttf"]):
        try:
            return ImageFont.truetype(f"C:/Windows/Fonts/{name}", size)
        except OSError:
            continue
    return ImageFont.load_default()


F_BRAND, F_TITLE, F_SUB = font(34), font(78), font(40, bold=False)


def phone(name: str) -> Image.Image:
    """Screenshot with rounded corners, a dark bezel and a neutral drop shadow, on a transparent canvas."""
    shot = Image.open(SCREENS / f"{name}.png").convert("RGB")
    w = round(shot.width * PHONE_H / shot.height)
    shot = shot.resize((w, PHONE_H), Image.Resampling.LANCZOS)
    pad, bezel, radius = 50, 16, 76
    size = (w + 2 * (pad + bezel), PHONE_H + 2 * (pad + bezel))
    shadow = Image.new("L", size, 0)
    ImageDraw.Draw(shadow).rounded_rectangle([pad, pad + 20, size[0] - pad, size[1] - pad + 20], radius + bezel, fill=120)
    canvas = Image.new("RGBA", size, (0, 0, 0, 0))
    canvas.putalpha(shadow.filter(ImageFilter.GaussianBlur(26)))
    canvas = Image.composite(Image.new("RGBA", size, (0, 0, 0, 255)), Image.new("RGBA", size, (0, 0, 0, 0)), canvas.getchannel("A"))
    ImageDraw.Draw(canvas).rounded_rectangle([pad, pad, size[0] - pad, size[1] - pad], radius + bezel, fill=(24, 18, 19, 255))
    mask = Image.new("L", (w, PHONE_H), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w, PHONE_H], radius, fill=255)
    canvas.paste(shot, (pad + bezel, pad + bezel), mask)
    return canvas


def background() -> Image.Image:
    img = Image.new("RGB", (W, H), RED)
    d = ImageDraw.Draw(img)
    text = "Coca-Cola Experiences"
    d.text(((W - d.textlength(text, font=F_BRAND)) / 2, 70), text, font=F_BRAND, fill=WHITE)
    return img


def caption(index: int, title: str, sub: str) -> Image.Image:
    """Centred title, subtitle and progress dots on a transparent layer, so captions fade cleanly."""
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.text(((W - d.textlength(title, font=F_TITLE)) / 2, 140), title, font=F_TITLE, fill=WHITE)
    d.text(((W - d.textlength(sub, font=F_SUB)) / 2, 248), sub, font=F_SUB, fill=WHITE)
    gap, n = 30, len(SCENES)
    x0 = (W - gap * (n - 1)) / 2
    for k in range(n):
        cx = x0 + k * gap
        r = 8 if k == index else 6
        d.ellipse([cx - r, 340 - r, cx + r, 340 + r], fill=WHITE if k == index else (241, 130, 136))
    return img


def phone_layer(bg: Image.Image, ph: Image.Image, t: float) -> Image.Image:
    """t in 0..1 across the scene: the phone drifts up a little and grows a touch for gentle motion."""
    ease = 0.5 - 0.5 * np.cos(np.pi * t)
    scale = 1.0 + 0.02 * ease
    p = ph.resize((round(ph.width * scale), round(ph.height * scale)), Image.Resampling.BILINEAR)
    frame = bg.copy()
    pad = 50 + 16
    top = round(PHONE_TOP - pad + 18 - 28 * ease)
    frame.paste(p, ((W - p.width) // 2, top), p)
    return frame


def with_caption(frame: Image.Image, cap: Image.Image, opacity: float) -> Image.Image:
    if opacity <= 0:
        return frame
    layer = cap if opacity >= 1 else Image.fromarray((np.asarray(cap) * np.array([1, 1, 1, opacity])).astype(np.uint8), "RGBA")
    out = frame.convert("RGBA")
    out.alpha_composite(layer)
    return out.convert("RGB")


def main() -> None:
    bg = background()
    caps = [caption(i, title, sub) for i, (_, title, sub) in enumerate(SCENES)]
    phones = [phone(name) for name, _, _ in SCENES]
    per, fade = round(SCENE * FPS), round(FADE * FPS)
    total = per * len(SCENES)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    writer = imageio.get_writer(str(OUT), fps=FPS, codec="libx264", quality=8, pixelformat="yuv420p",
                                macro_block_size=8, ffmpeg_params=["-movflags", "+faststart"])
    for f in range(total):
        i, local = divmod(f, per)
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
