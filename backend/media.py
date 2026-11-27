"""Bounded, orientation-corrected media decoding. Inputs are untrusted; sizes, lengths and frame counts are capped."""
from __future__ import annotations

import io

import cv2
import numpy as np
from PIL import Image, ImageOps

MAX_SIDE = 1280


def bound(image: Image.Image, max_side: int = MAX_SIDE) -> Image.Image:
    image = ImageOps.exif_transpose(image).convert("RGB")
    scale = max_side / max(image.size)
    return image.resize((round(image.width * scale), round(image.height * scale))) if scale < 1 else image


def decode_image(data: bytes) -> Image.Image:
    Image.MAX_IMAGE_PIXELS = 40_000_000
    with Image.open(io.BytesIO(data)) as img:
        img.load()
        return bound(img)


def video_frames(path: str, *, fps: float | None = None, count: int | None = None, max_seconds: float = 12, max_side: int = 640) -> tuple[list[np.ndarray], list[float]]:
    """RGB frames from a video. Either every 1/fps seconds (DrinkNN) or `count` evenly spaced frames (FirstNN)."""
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise ValueError("unreadable video")
    native = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    limit = min(total if total > 0 else int(native * max_seconds), int(native * max_seconds))
    if count:
        wanted = set(np.linspace(0, max(limit - 1, 0), count).round().astype(int).tolist())
    else:
        step = max(1, round(native / (fps or 8)))
        wanted = set(range(0, limit, step))
    frames, times, index = [], [], 0
    while index < limit:
        ok, frame = cap.read()
        if not ok:
            break
        if index in wanted:
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            h, w = rgb.shape[:2]
            scale = max_side / max(h, w)
            if scale < 1:
                rgb = cv2.resize(rgb, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA)
            frames.append(rgb)
            times.append(round(index / native, 3))
        index += 1
    cap.release()
    if not frames:
        raise ValueError("no decodable frames")
    return frames, times
