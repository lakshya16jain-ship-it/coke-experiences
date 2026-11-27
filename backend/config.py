"""Settings and versioned configuration for the House to Home verification backend.

Secrets come from the environment (never from git):
  FIREBASE_SERVICE_ACCOUNT  service-account JSON, raw or base64 (or GOOGLE_APPLICATION_CREDENTIALS path)
  GEMINI_API_KEY, GEMINI_MODEL  optional VLM provider; without them the VLM stage is skipped
  INTERNAL_TOKEN            shared secret for the service-only worker callback
  CORS_ORIGINS              comma-separated allowlist
  REPOSITORY                'firestore' (default) or 'memory' (tests, local demo)
"""
from __future__ import annotations

import json
import os
from datetime import date, datetime, timedelta
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
CONFIGS = ROOT / "configs"
MEDIA_DIR = Path(os.environ.get("MEDIA_DIR", Path(__file__).resolve().parent / ".media"))


@lru_cache
def load(name: str) -> dict:
    return json.loads((CONFIGS / name).read_text(encoding="utf-8"))


def policy() -> dict:
    return load("policy.json")


def challenge(week: int) -> dict | None:
    return next((c for c in load("challenges.json")["challenges"] if c["week"] == week), None)


def sku_catalog() -> dict:
    return load("sku_catalog.json")


def cors_origins() -> list[str]:
    raw = os.environ.get("CORS_ORIGINS", "https://coke-experiences.vercel.app,http://localhost:5173,capacitor://localhost,https://localhost")
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def campaign_week(now: datetime | None = None) -> int | None:
    """Campaign week from SERVER time only (never the phone clock). Weeks run Monday to Sunday, Toronto time."""
    cfg = policy()["campaign"]
    tz = ZoneInfo(cfg["timezone"])
    now = (now or datetime.now(tz)).astimezone(tz)
    start = datetime.combine(date.fromisoformat(cfg["start"]), datetime.min.time(), tz)
    if now < start:
        return None
    week = (now - start) // timedelta(days=7) + 1
    return int(week) if week <= cfg["weeks"] else None


def first_points(week: int, now: datetime | None = None) -> tuple[int, bool]:
    """Base points from the challenge spec; doubled only when done in its own week (catch-up stays 1x)."""
    spec = challenge(week)
    if not spec:
        raise ValueError(f"unknown challenge {week}")
    featured = campaign_week(now) == week
    multiplier = policy()["points"]["first_multiplier_in_week"] if featured else 1
    return spec["points"] * multiplier, featured
