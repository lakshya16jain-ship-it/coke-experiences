"""Inference worker: one submission in, one decision and at most one ledger credit out.

Runs synchronously in development (FastAPI background task) and behind a queue in production; it is
retry-safe because state transitions are checked and awards are idempotent by key.
"""
from __future__ import annotations

import time
import traceback
from pathlib import Path

from PIL import Image

import config
import policy as decisions
from engines import drinknn, firstnn, fraudnn, integrity
from media import decode_image, video_frames
from storage import AwardRejected


def media_path(sid: str) -> Path | None:
    hits = list(config.MEDIA_DIR.glob(f"{sid}.*"))
    return hits[0] if hits else None


def process(repo, sid: str) -> dict:
    if not repo.update_submission(sid, {"state": "processing", "started_at": time.time()}, expect_state="queued"):
        return repo.get_submission(sid) or {}
    sub = repo.get_submission(sid)
    try:
        return _process(repo, sid, sub)
    except Exception as error:  # never award on failure; leave a retryable state
        repo.update_submission(sid, {"state": "error", "error": type(error).__name__})
        repo.add_event("job_error", sub["owner"], sid=sid, detail=traceback.format_exc(limit=3))
        raise


def _process(repo, sid: str, sub: dict) -> dict:
    pol = config.policy()
    path = media_path(sid)
    data = path.read_bytes()
    uid, household, kind = sub["owner"], sub.get("household"), sub["kind"]
    is_video = sub["mime"].startswith("video/")

    if is_video:
        if kind == "drink":
            cfg = pol["drinknn"]
            rgb, times = video_frames(str(path), fps=cfg["fps"], max_seconds=pol["media"]["max_video_seconds"])
            rgb, times = rgb[: cfg["max_frames"]], times[: cfg["max_frames"]]
        else:
            rgb, times = video_frames(str(path), count=pol["firstnn"]["sample_frames"], max_seconds=pol["media"]["max_video_seconds"], max_side=1024)
        frames = [Image.fromarray(f) for f in rgb]
    else:
        frames, rgb, times = [decode_image(data)], None, None

    integ = integrity.check(data, frames, uid=uid, household=household,
                            index_exact=repo.find_exact, index_recent=repo.recent_phashes,
                            near_hamming=pol["integrity"]["near_duplicate_hamming"])
    risk = fraudnn.assess(repo, uid, integ["flags"], pol)

    if kind == "first":
        spec = config.challenge(sub["challenge"])
        result = firstnn.analyze(frames, spec, pol["firstnn"])
        decision, reasons = decisions.decide_first(result, integ, risk, spec)
    else:
        if not is_video:
            raise ValueError("DrinkNN needs a video")
        result = drinknn.analyze(rgb, times, pol["drinknn"], config.sku_catalog())
        decision, reasons = decisions.decide_drink(result, integ, risk)
        overlay = config.MEDIA_DIR / f"{sid}.overlay.mp4"
        drinknn.render(rgb, result, str(overlay))

    repo.save_evidence(sid, {"submission": sid, "owner": uid, "integrity": integ, "risk": risk, "result": result,
                             "policy_version": pol["version"], "decided_at": time.time()})
    repo.add_hash(integ["sha256"], integ["phashes"], sid, uid, household)
    repo.update_submission(sid, {"state": "decided", "decision": decision, "reasons": reasons, "engine": result["engine"],
                                 "summary": public_summary(kind, result, integ)})
    if decision == decisions.REVIEW:
        repo.create_review(sid, reasons[0])
        repo.update_submission(sid, {"state": "review"})
    if decision == decisions.ACCEPT:
        award(repo, sid)
    return repo.get_submission(sid)


def award(repo, sid: str) -> dict | None:
    """Idempotent credit. Experience: one per user per challenge. Video: one per user per campaign week."""
    sub = repo.get_submission(sid)
    pol = config.policy()
    uid, household = sub["owner"], sub.get("household")
    if sub["kind"] == "first":
        week = sub["challenge"]
        points, featured = config.first_points(week)
        key, kind = f"{uid}:first:{week}", "first"
    else:
        week = config.campaign_week() or 0
        points, featured, key, kind = pol["points"]["video_bonus"], False, f"{uid}:{week}:video", "video"
    try:
        created, record = repo.award(key, uid=uid, sid=sid, kind=kind, points=points, week=week, household=household)
    except AwardRejected:
        return None
    if not created:
        repo.update_submission(sid, {"state": "decided", "award_note": "Already credited for this week or challenge."})
    return record


def public_summary(kind: str, result: dict, integ: dict) -> dict:
    """User-safe view: what was seen, never private risk features."""
    if kind == "first":
        return {"people": result["participants"], "seen": [k for k, v in result["evidence"].items() if v["status"] == "observed"],
                "objects": result["objects"][:8], "confidence": None}
    return {"brand": result["brand"]["label"], "sip_phases": [k for k, v in result["interaction"]["phase_frames"].items() if v is not None],
            "geometry_only_interaction_score": result["interaction"]["geometry_only_interaction_score"], "confidence": None}
