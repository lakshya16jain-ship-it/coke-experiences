"""Labelled clip dataset for the DrinkNN temporal head.

labels.jsonl, one consented clip per line:
  {"path": "clips/0001.mp4", "household": "h017", "participant": "p044", "sip": 1, "same_person": 1,
   "negative_type": null | "holding_only" | "other_brand" | "phone_near_face" | "pouring" | "other_person" | "replay" | "empty_gesture"}
Unknown or ambiguous cases carry sip=null / same_person=null and are masked out of the loss.
"""
from __future__ import annotations

import json
import random
from collections import defaultdict
from pathlib import Path

import torch

from training.temporal import frame_features


def load_labels(path: str | Path) -> list[dict]:
    return [json.loads(line) for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]


def household_split(rows: list[dict], seed: int = 7, ratios=(0.7, 0.15, 0.15)) -> tuple[list, list, list]:
    """70/15/15 split by HOUSEHOLD before any augmentation, so no household spans two splits."""
    by_house = defaultdict(list)
    for row in rows:
        by_house[row["household"]].append(row)
    houses = sorted(by_house)
    random.Random(seed).shuffle(houses)
    n = len(houses)
    a, b = round(n * ratios[0]), round(n * (ratios[0] + ratios[1]))
    pick = lambda hs: [r for h in hs for r in by_house[h]]
    return pick(houses[:a]), pick(houses[a:b]), pick(houses[b:])


def featurize(row: dict, analyze) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
    """Runs the DrinkNN perception pipeline (detector, tracker, lips) and returns (features, targets, target_mask)."""
    result = analyze(row["path"])
    track_ids = (result["drink_track"] or {}).get("id")
    track_visible = [any(t[0] == track_ids for t in f["tracks"]) for f in result["per_frame"]]
    face_visible = [bool(f["faces"]) for f in result["per_frame"]]
    x = frame_features(result["geometry"], track_visible, face_visible)
    targets = torch.tensor([row.get("sip") or 0, row.get("same_person") or 0], dtype=torch.float32)
    mask = torch.tensor([row.get("sip") is not None, row.get("same_person") is not None], dtype=torch.float32)
    return x, targets, mask
