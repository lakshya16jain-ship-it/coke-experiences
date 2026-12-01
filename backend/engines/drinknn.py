"""DrinkNN (plan 05): temporal beverage interaction recognition on a short live video.

Pipeline: decode at 8 FPS -> detect containers and people (COCO detector, Grounding DINO fallback for cans)
-> IoU + constant-velocity tracking -> MediaPipe lip landmarks -> normalised mouth distance per frame
-> approach / contact / withdrawal state machine -> CLIP SKU check with an 'unknown' abstain class.

The system cannot establish ingestion, purchase or liquid contents. Brand is never inferred from colour.
Until the temporal head in training/temporal.py is trained on labelled clips, the interaction output is a
GEOMETRY-ONLY score and `confidence` is None.
"""
from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from engines import models, vlm

VERSION = "drinknn-0.2-geometry"
WEIGHTS = Path(__file__).resolve().parent.parent / "weights" / "drinknn_temporal.pt"


def _iou(a, b) -> float:
    x0, y0, x1, y1 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, x1 - x0) * max(0.0, y1 - y0)
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0.0


def _center(box) -> np.ndarray:
    return np.array([(box[0] + box[2]) / 2, (box[1] + box[3]) / 2])


class Tracker:
    """IoU association with a constant-velocity prediction; uncertain tracks reset after `max_missing` frames."""

    def __init__(self, iou_min: float = 0.2, max_missing: int = 4):
        self.iou_min, self.max_missing, self.tracks, self.next_id = iou_min, max_missing, [], 0

    def update(self, frame_index: int, boxes: list[list[float]]) -> list[tuple[int, list[float]]]:
        for t in self.tracks:
            t["pred"] = (np.array(t["box"]) + np.concatenate([t["vel"], t["vel"]])).tolist()
        assigned, used = [], set()
        for box in sorted(boxes, key=lambda b: -(b[2] - b[0]) * (b[3] - b[1])):
            best, best_iou = None, self.iou_min
            for t in self.tracks:
                if t["id"] in used or frame_index - t["last"] > self.max_missing:
                    continue
                score = _iou(box, t["pred"])
                if score > best_iou:
                    best, best_iou = t, score
            if best is None:
                best = {"id": self.next_id, "box": box, "vel": np.zeros(2), "last": frame_index, "frames": []}
                self.next_id += 1
                self.tracks.append(best)
            else:
                best["vel"] = 0.5 * best["vel"] + 0.5 * (_center(box) - _center(best["box"]))
                best["box"] = box
            best["last"] = frame_index
            best["frames"].append((frame_index, box))
            used.add(best["id"])
            assigned.append((best["id"], box))
        return assigned


def fill_gaps(containers: list[list[list[float]]], max_gap: int) -> int:
    """Linearly interpolates the drink box across short runs of frames with no detection (in place).

    The detector only runs on keyframes when it falls back to Grounding DINO, so without this most frames
    have no drink position and the approach/contact/withdrawal phases are never observed. Each empty run of
    at most `max_gap` frames between two detected frames gets the box that moves smoothly from the closest
    pair of boxes on either side. Returns how many frames were filled.
    """
    seen = [i for i, c in enumerate(containers) if c]
    filled = 0
    for a, b in zip(seen, seen[1:]):
        gap = b - a - 1
        if gap <= 0 or gap > max_gap:
            continue
        start, end = min(((p, q) for p in containers[a] for q in containers[b]),
                         key=lambda pq: np.linalg.norm(_center(pq[0]) - _center(pq[1])))
        for k in range(1, gap + 1):
            w = k / (gap + 1)
            containers[a + k] = [[round((1 - w) * s + w * e, 1) for s, e in zip(start, end)]]
            filled += 1
    return filled


def geometry(center, mouth, face_width, visible) -> list[float]:
    """Plan 05 feature contract: [normalised mouth distance, validity bit]."""
    if not visible or face_width <= 0:
        return [0.0, 0.0]
    return [float(np.linalg.norm(np.asarray(center) - np.asarray(mouth)) / face_width), 1.0]


def interaction_states(features: list[list[float]], cfg: dict) -> dict:
    """approach -> contact-like proximity -> withdrawal over valid frames. Geometry only."""
    states, phase, contact_run, contact_frames = [], "far", 0, 0
    seen = {"approach": None, "contact": None, "withdrawal": None}
    prev = None
    for i, (dist, valid) in enumerate(features):
        if not valid:
            states.append("no_face_or_drink")
            continue
        if dist <= cfg["contact_distance"]:
            contact_run += 1
            if contact_run >= cfg["min_contact_frames"] and seen["contact"] is None:
                seen["contact"] = i
            phase = "contact" if contact_run >= cfg["min_contact_frames"] else "approach"
        else:
            contact_run = 0
            if seen["contact"] is not None and dist >= cfg["approach_distance"] * 0.8 and seen["withdrawal"] is None:
                seen["withdrawal"] = i
                phase = "withdrawal"
            elif dist < cfg["approach_distance"] and prev is not None and dist < prev and seen["contact"] is None:
                phase = "approach"
                seen["approach"] = seen["approach"] if seen["approach"] is not None else i
            elif seen["contact"] is None:
                phase = "far"
        if phase == "contact":
            contact_frames += 1
        prev = dist
        states.append(phase)
    if seen["approach"] is None and seen["contact"] is not None:
        seen["approach"] = seen["contact"]  # fast approach inside one sample interval
    ordered = [k for k in ("approach", "contact", "withdrawal") if seen[k] is not None]
    in_order = all(seen[a] <= seen[b] for a, b in zip(ordered, ordered[1:]))
    score = (len(ordered) / 3.0) if in_order else 0.0
    return {"states": states, "phase_frames": seen, "contact_frames": contact_frames,
            "geometry_only_interaction_score": round(score, 3),
            "score_meaning": "fraction of approach/contact/withdrawal phases seen in order, from geometry alone; not a calibrated probability"}


def brand_check(crops: list[Image.Image], catalog: dict) -> dict:
    if not crops:
        return {"label": "unknown", "eligible": False, "reason": "no drink crop"}
    labels = catalog["labels"]
    probs = models.clip_probs(crops, [l["prompt"] for l in labels]).mean(axis=0)
    order = np.argsort(-probs)
    top, second = labels[order[0]], labels[order[1]]
    margin = float(probs[order[0]] - probs[order[1]])
    confident = probs[order[0]] >= catalog["min_probability"] and margin >= catalog["min_margin"]
    label = top["id"] if confident else "unknown"
    return {"label": label, "eligible": bool(confident and top["eligible"]),
            "top": [{"id": labels[i]["id"], "p": round(float(probs[i]), 3)} for i in order[:3]],
            "margin": round(margin, 3), "abstained": not confident,
            "meaning": "CLIP zero-shot label probabilities over a fixed catalog; abstains when unsure"}


def _crop(rgb: np.ndarray, box, pad: float = 0.15) -> Image.Image:
    h, w = rgb.shape[:2]
    bw, bh = box[2] - box[0], box[3] - box[1]
    x0, y0 = max(0, int(box[0] - pad * bw)), max(0, int(box[1] - pad * bh))
    x1, y1 = min(w, int(box[2] + pad * bw)), min(h, int(box[3] + pad * bh))
    return Image.fromarray(rgb[y0:y1, x0:x1])


def nearest_point(box, point) -> np.ndarray:
    """Closest point of a box to the mouth (the rim of a held can is far above its centre)."""
    return np.array([min(max(point[0], box[0]), box[2]), min(max(point[1], box[1]), box[3])])


def _overlap(a, b) -> float:
    x0, y0, x1, y1 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, x1 - x0) * max(0.0, y1 - y0)
    return inter / max(1.0, min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1])))


def analyze(frames: list[np.ndarray], times: list[float], cfg: dict, catalog: dict) -> dict:
    pil = [Image.fromarray(f) for f in frames]
    dets = models.detect(pil, 0.3)
    containers = [[d["box"] for d in frame if d["label"] in cfg["container_classes"]] for frame in dets]
    persons = [sum(1 for d in frame if d["label"] == "person") for frame in dets]
    source = "coco_detector"
    if sum(1 for c in containers if c) < 0.25 * len(frames):  # cans are not a COCO class
        source = "grounding_keyframes"
        step = max(1, round(cfg["fps"] / cfg.get("keyframes_per_second", 2)))  # keyframes bound the slow grounding stage
        for i in range(0, len(frames), step)[: cfg.get("max_keyframes", 16)]:
            if not containers[i]:
                containers[i] = [g["box"] for g in models.ground(pil[i], ["soda can", "drink bottle", "cup"], 0.3)][:3]
    filled = fill_gaps(containers, max_gap=max(2, round(cfg["fps"])))
    if filled:
        source += "+interpolated"

    tracker, mesh, hands = Tracker(max_missing=max(4, round(cfg["fps"]))), models.new_face_mesh(), models.new_hands()
    per_frame = []
    for i, rgb in enumerate(frames):
        tracked = tracker.update(i, containers[i])
        per_frame.append({"t": times[i], "tracks": tracked, "faces": models.mouths(mesh, rgb), "hands": models.hand_boxes(hands, rgb)})
    mesh.close()
    hands.close()

    # The drink track: longest track that comes closest to a mouth.
    def track_score(track):
        best = min((np.linalg.norm(nearest_point(box, f["mouth"]) - f["mouth"]) / max(f["face_width"], 1)
                    for fi, box in track["frames"] for f in per_frame[fi]["faces"]), default=99)
        return len(track["frames"]) / (1 + best)

    drink = max(tracker.tracks, key=track_score, default=None)
    # The hand holding the drink: overlaps the drink box where both are seen, then followed by continuity.
    drink_hand, last_hand = [None] * len(per_frame), None
    for i, frame in enumerate(per_frame):
        box = next((b for tid, b in frame["tracks"] if drink and tid == drink["id"]), None)
        if not frame["hands"]:
            continue
        if box is not None:
            best = max(frame["hands"], key=lambda hb: _overlap(hb, box))
            if _overlap(best, box) > 0.05:
                drink_hand[i] = last_hand = best
                continue
        if last_hand is not None:
            best = max(frame["hands"], key=lambda hb: _iou(hb, last_hand))
            if _iou(best, last_hand) > 0.1:
                drink_hand[i] = last_hand = best

    features, face_index, used = [], [], []
    for i, frame in enumerate(per_frame):
        box = next((b for tid, b in frame["tracks"] if drink and tid == drink["id"]), None)
        target = box if box is not None else drink_hand[i]
        if target is None or not frame["faces"]:
            features.append([0.0, 0.0])
            face_index.append(None)
            used.append(None)
            continue
        points = [nearest_point(target, f["mouth"]) for f in frame["faces"]]
        dists = [np.linalg.norm(p - f["mouth"]) / max(f["face_width"], 1) for p, f in zip(points, frame["faces"])]
        k = int(np.argmin(dists))
        face_index.append(k)
        used.append("drink_box" if box is not None else "drink_hand")
        features.append(geometry(points[k], frame["faces"][k]["mouth"], frame["faces"][k]["face_width"], True))

    interaction = interaction_states(features, cfg)
    contact_faces = {face_index[i] for i, s in enumerate(interaction["states"]) if s == "contact" and face_index[i] is not None}
    max_faces = max((len(f["faces"]) for f in per_frame), default=0)
    same_person = len(contact_faces) <= 1 and (max_faces <= 1 or len(contact_faces) == 1)

    crops = []
    if drink:
        biggest = sorted(drink["frames"], key=lambda fb: -(fb[1][2] - fb[1][0]) * (fb[1][3] - fb[1][1]))[:4]
        crops = [_crop(frames[fi], box) for fi, box in biggest]
    brand = brand_check(crops, catalog)
    vlm_result = vlm.evidence(crops[:2] or pil[:2], "Is the drink identifiable as a Coca-Cola product from its branding (not colour alone)?", ["Coca-Cola branding legible"]) if vlm.configured() else None

    return {
        "engine": VERSION, "models": {k: models.VERSIONS[k] for k in ("detector", "grounding", "clip", "faces", "hands")},
        "frames": len(frames), "fps": cfg["fps"], "container_source": source,
        "geometry_target": used, "geometry_meaning": "distance from the mouth to the nearest edge of the drink box (or the hand holding it), in face widths",
        "drink_track": drink and {"id": drink["id"], "frames": len(drink["frames"])},
        "max_people": max(persons, default=0), "max_faces": max_faces,
        "geometry": [[round(d, 3), v] for d, v in features], "interaction": interaction,
        "same_person": same_person, "brand": brand, "vlm": vlm_result,
        "confidence": None, "confidence_note": "temporal head not trained yet" if not WEIGHTS.exists() else "temporal head loaded",
        "per_frame": [{"t": f["t"], "tracks": [[tid, [round(v, 1) for v in b]] for tid, b in f["tracks"]],
                       "faces": [{"mouth": [round(float(v), 1) for v in face["mouth"]], "face_width": round(face["face_width"], 1)} for face in f["faces"]]}
                      for f in per_frame],
    }


def render(frames: list[np.ndarray], result: dict, out_path: str) -> str:
    """Overlay video: real detector boxes, drink-track history, timestamp, measured mouth distance and state."""
    h, w = frames[0].shape[:2]
    writer = cv2.VideoWriter(out_path, cv2.VideoWriter_fourcc(*"mp4v"), result["fps"], (w, h))
    history, drink_id = [], (result["drink_track"] or {}).get("id")
    for i, rgb in enumerate(frames):
        img = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
        info = result["per_frame"][i]
        for tid, box in info["tracks"]:
            colour = (19, 6, 227) if tid == drink_id else (180, 180, 180)
            cv2.rectangle(img, (int(box[0]), int(box[1])), (int(box[2]), int(box[3])), colour, 2)
            if tid == drink_id:
                history.append((int((box[0] + box[2]) / 2), int((box[1] + box[3]) / 2)))
        for a, b in zip(history, history[1:]):
            cv2.line(img, a, b, (19, 6, 227), 2)
        for face in info["faces"]:
            cv2.circle(img, (int(face["mouth"][0]), int(face["mouth"][1])), 5, (255, 255, 255), -1)
        dist, valid = result["geometry"][i]
        state = result["interaction"]["states"][i]
        lines = [f"t={info['t']:.2f}s  state={state}", f"mouth distance={dist:.2f} face widths" if valid else "mouth distance: n/a",
                 f"geometry-only score={result['interaction']['geometry_only_interaction_score']}", f"brand={result['brand']['label']}"]
        for k, text in enumerate(lines):
            cv2.putText(img, text, (10, 22 + 20 * k), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 3)
            cv2.putText(img, text, (10, 22 + 20 * k), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1)
        writer.write(img)
    writer.release()
    return out_path
