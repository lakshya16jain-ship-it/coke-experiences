"""Real-model tests (slow; downloads pretrained weights on first run). Run: pytest -m slow

These are qualitative fixture checks, not benchmarks: no accuracy is claimed from them (plan 05, 10).
"""
import os
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

import config

pytestmark = pytest.mark.slow
SEED = config.ROOT / "public" / "seed"
FIXTURES = Path(os.environ.get("DRINKNN_FIXTURES", Path.home() / "Downloads"))
CLIPS = sorted(FIXTURES.glob("DrinkNN_*.mp4"))


def test_firstnn_sees_people_in_a_group_photo():
    from engines import firstnn

    img = Image.open(SEED / "clink.jpg").convert("RGB")
    out = firstnn.analyze([img], config.challenge(26), config.policy()["firstnn"])
    assert out["participants"] >= 1
    assert out["confidence"] is None
    print("objects:", out["objects"], "evidence:", out["evidence"])


def test_firstnn_does_not_accept_an_unrelated_photo_for_poutine():
    from engines import firstnn
    import policy

    img = Image.open(SEED / "sign.jpg").convert("RGB")
    spec = config.challenge(3)  # First poutine
    out = firstnn.analyze([img], spec, config.policy()["firstnn"])
    decision, _ = policy.decide_first(out, {"flags": []}, {"route": "routine"}, spec)
    print("poutine evidence on an unrelated photo:", out["evidence"])
    assert decision != "accept"


@pytest.mark.skipif(not CLIPS, reason="DrinkNN fixture videos not found")
@pytest.mark.parametrize("clip", CLIPS, ids=lambda p: p.name)
def test_drinknn_runs_end_to_end_on_fixture_clip(clip, tmp_path):
    from engines import drinknn
    from media import video_frames

    cfg = config.policy()["drinknn"]
    frames, times = video_frames(str(clip), fps=cfg["fps"], max_seconds=12)
    out = drinknn.analyze(frames[: cfg["max_frames"]], times[: cfg["max_frames"]], cfg, config.sku_catalog())
    overlay = drinknn.render(frames[: cfg["max_frames"]], out, str(tmp_path / f"{clip.stem}.overlay.mp4"))
    print(clip.name, {"faces": out["max_faces"], "track": out["drink_track"], "source": out["container_source"],
                      "phases": out["interaction"]["phase_frames"], "score": out["interaction"]["geometry_only_interaction_score"],
                      "brand": out["brand"]})
    assert out["confidence"] is None
    assert len(out["geometry"]) == len(out["per_frame"])
    assert Path(overlay).stat().st_size > 0


@pytest.mark.skipif(not CLIPS, reason="DrinkNN fixture videos not found")
def test_drinknn_hard_negative_frozen_frames_are_not_a_sip():
    """Holding-only negative built from a real clip: the first frame repeated, so nothing moves."""
    from engines import drinknn
    from media import video_frames

    cfg = config.policy()["drinknn"]
    frames, times = video_frames(str(CLIPS[0]), fps=cfg["fps"], max_seconds=2)
    still = [frames[0]] * 24
    out = drinknn.analyze(still, [i / 8 for i in range(24)], cfg, config.sku_catalog())
    assert out["interaction"]["geometry_only_interaction_score"] < 1.0
