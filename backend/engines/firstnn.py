"""FirstNN (plan 04): experience-conditioned visual verification for the weekly Firsts.

Detects visible people and challenge evidence; never identities. Until a fusion head is trained on
consented, household-split data, the decision is a transparent rule over detector/grounding/VLM evidence
and `confidence` is None. Detector and grounding scores are reported with their actual meaning.
"""
from __future__ import annotations

from PIL import Image

from engines import models, vlm

VERSION = "firstnn-0.2-rules"
PERSON = "person"
GENERIC_ALTERNATIVES = ["a photo of a person", "a photo of a sign or text", "a photo of a room", "a photo of a street or building",
                        "a photo of a table", "a photo of clothing", "a photo of an everyday object"]


def analyze(frames: list[Image.Image], spec: dict, cfg: dict) -> dict:
    detections = models.detect(frames, cfg["detector_threshold"])
    people_per_frame = [sum(1 for d in frame if d["label"] == PERSON) for frame in detections]
    faces_per_frame = [len(models.face_boxes(f)) for f in frames]
    participants = max(max(people_per_frame, default=0), max(faces_per_frame, default=0))

    phrases = list(spec["required_evidence"]) + list(spec.get("optional_evidence", []))
    grounded: list[dict] = []
    for i, frame in enumerate(frames[:4]):  # grounding is the slow stage; 4 frames bound the cost
        grounded += [{**g, "frame": i} for g in models.ground(frame, phrases, cfg["grounding_threshold"])]

    # Second opinion: Grounding DINO tiny scores imaginary objects around 0.4, so each hit must also be
    # confirmed by CLIP on the cropped region against generic alternatives before it counts.
    for g in grounded:
        x0, y0, x1, y1 = g["box"]
        frame = frames[g["frame"]]
        pad_x, pad_y = 0.1 * (x1 - x0), 0.1 * (y1 - y0)
        crop = frame.crop((max(0, x0 - pad_x), max(0, y0 - pad_y), min(frame.width, x1 + pad_x), min(frame.height, y1 + pad_y)))
        if crop.width < 8 or crop.height < 8:
            g["verified"], g["clip_p"] = False, 0.0
            continue
        probs = models.clip_probs([crop], [f"a photo of {g['phrase']}"] + GENERIC_ALTERNATIVES)[0]
        g["clip_p"] = round(float(probs[0]), 3)
        g["verified"] = bool(probs[0] >= cfg.get("verify_crop_probability", 0.5))

    vlm_result = vlm.evidence(frames[:4], f"Does this show someone doing this activity: {spec['title']}?", spec["required_evidence"]) if vlm.configured() else None

    def status(item: str) -> dict:
        hits = [g for g in grounded if g.get("verified") and (item.lower() in g["phrase"].lower() or g["phrase"].lower() in item.lower())]
        best = max((g["score"] for g in hits), default=None)
        vlm_status = (vlm_result or {}).get("items", {}).get(item)
        if best is not None or vlm_status == "observed":
            state = "observed"
        elif vlm_status == "absent":
            state = "absent"
        else:
            state = "uncertain" if vlm_status == "uncertain" else "not_detected"
        return {"status": state, "grounding_score": best, "vlm": vlm_status}

    evidence = {item: status(item) for item in spec["required_evidence"]}
    required_met = any(e["status"] == "observed" for e in evidence.values())
    common = sorted({d["label"] for frame in detections for d in frame})
    return {
        "engine": VERSION, "models": {k: models.VERSIONS[k] for k in ("detector", "grounding", "faces")},
        "vlm": vlm_result and {k: vlm_result.get(k) for k in ("version", "model", "question", "items", "summary", "error")},
        "participants": participants, "people_per_frame": people_per_frame, "faces_per_frame": faces_per_frame,
        "objects": common, "grounded": grounded[:20], "evidence": evidence,
        "required_met": required_met, "enough_people": participants >= spec.get("min_people", 1),
        "confidence": None, "confidence_note": "no calibrated head yet; decision is a rule over detector, grounding and VLM evidence",
        "detections": detections[:2],
    }
