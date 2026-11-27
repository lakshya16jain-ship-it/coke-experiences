"""Media integrity (plan 06): exact replay, near replay and a screen-recapture risk signal.

Nothing here proves an image is live or AI-generated. Recapture is a risk signal only; near duplicates
route to a human; shared group photos are allowed within one household (one household credit).
"""
from __future__ import annotations

import hashlib

import cv2
import numpy as np
from PIL import Image

VERSION = "integrity-1"


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def dct_phash(image: Image.Image) -> str:
    """64-bit DCT perceptual hash: 32x32 greyscale, keep the 8x8 low frequencies, threshold at the median."""
    grey = np.asarray(image.convert("L").resize((32, 32), Image.Resampling.LANCZOS), dtype=np.float32)
    low = cv2.dct(grey)[:8, :8].flatten()
    bits = low[1:] > np.median(low[1:])  # skip the DC term
    value = 0
    for bit in bits:
        value = (value << 1) | int(bit)
    return f"{value:016x}"


def hamming(a: str, b: str) -> int:
    return bin(int(a, 16) ^ int(b, 16)).count("1")


def recapture_signal(image: Image.Image) -> float:
    """0..1 heuristic for photos of a screen or print: periodic high-frequency peaks (moire) in the spectrum.

    Untrained. Reported as a risk signal with its meaning; it never decides on its own.
    """
    grey = np.asarray(image.convert("L").resize((512, 512)), dtype=np.float32)
    grey -= grey.mean()
    spectrum = np.abs(np.fft.fftshift(np.fft.fft2(grey)))
    spectrum[256 - 24:256 + 24, 256 - 24:256 + 24] = 0  # drop low frequencies
    high = spectrum[spectrum > 0]
    if high.size == 0:
        return 0.0
    peakiness = float(np.percentile(high, 99.99) / (np.median(high) + 1e-6))
    return float(np.clip((peakiness - 60.0) / 140.0, 0.0, 1.0))


def check(data: bytes, frames: list[Image.Image], *, uid: str, household: str | None, index_exact, index_recent, near_hamming: int) -> dict:
    """Integrity evidence for one submission. index_* are repository lookups (no other users' media is exposed)."""
    digest = sha256(data)
    phashes = [dct_phash(f) for f in frames[:3]]
    exact = [h for h in index_exact(digest)]
    exact_other = [h for h in exact if h["uid"] != uid and not (household and h.get("household") == household)]
    exact_self = [h for h in exact if h["uid"] == uid]
    near_other = []
    for h in index_recent():
        if h["uid"] == uid or (household and h.get("household") == household):
            continue  # roommates may share a group photo; one household credit is enforced by the ledger
        if any(hamming(p, q) <= near_hamming for p in phashes for q in h.get("phashes", [])):
            near_other.append(h["sid"])
    recapture = max((recapture_signal(f) for f in frames[:3]), default=0.0)
    flags = []
    if exact_other:
        flags.append("exact_replay_other_account")
    if exact_self:
        flags.append("exact_replay_own")
    if near_other:
        flags.append("near_duplicate_other_account")
    if recapture >= 0.6:
        flags.append("possible_screen_recapture")
    return {
        "version": VERSION, "sha256": digest, "phashes": phashes, "flags": flags,
        "near_duplicate_candidates": near_other[:5], "recapture_signal": round(recapture, 3),
        "recapture_signal_meaning": "untrained spectral moire heuristic, 0..1; risk signal only",
    }
