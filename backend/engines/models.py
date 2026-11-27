"""Pretrained models, loaded lazily once per process. All run on CPU; a GPU is used when available.

Licences (confirm before production): torchvision detection weights (BSD-3), Grounding DINO tiny
(Apache-2.0), CLIP ViT-B/32 (MIT), MediaPipe (Apache-2.0). MediaPipe is used for face boxes and lip
landmarks only; no biometric templates or identity matching.
"""
from __future__ import annotations

import threading
from functools import lru_cache

import numpy as np
import torch
from PIL import Image

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
VERSIONS = {
    "detector": "torchvision-fasterrcnn_mobilenet_v3_large_fpn-coco",
    "grounding": "IDEA-Research/grounding-dino-tiny",
    "clip": "openai/clip-vit-base-patch32",
    "faces": "mediapipe-face_detection+face_mesh",
    "hands": "mediapipe-hands-lite",
}
_lock = threading.Lock()
torch.set_num_threads(max(1, torch.get_num_threads()))


@lru_cache(maxsize=1)
def _detector():
    from torchvision.models.detection import FasterRCNN_MobileNet_V3_Large_FPN_Weights, fasterrcnn_mobilenet_v3_large_fpn

    weights = FasterRCNN_MobileNet_V3_Large_FPN_Weights.DEFAULT
    model = fasterrcnn_mobilenet_v3_large_fpn(weights=weights, box_score_thresh=0.3).eval().to(DEVICE)
    return model, weights.transforms(), weights.meta["categories"]


def detect(images: list[Image.Image], threshold: float) -> list[list[dict]]:
    """COCO objects per image: [{'label','score','box':[x0,y0,x1,y1]}]. Scores are detector scores, not calibrated."""
    model, transform, categories = _detector()
    with _lock, torch.inference_mode():
        out = model([transform(img.convert("RGB")).to(DEVICE) for img in images])
    results = []
    for o in out:
        items = []
        for box, label, score in zip(o["boxes"].tolist(), o["labels"].tolist(), o["scores"].tolist()):
            if score >= threshold:
                items.append({"label": categories[label], "score": round(score, 3), "box": [round(v, 1) for v in box]})
        results.append(items)
    return results


@lru_cache(maxsize=1)
def _grounding():
    from transformers import AutoModelForZeroShotObjectDetection, AutoProcessor

    processor = AutoProcessor.from_pretrained(VERSIONS["grounding"])
    model = AutoModelForZeroShotObjectDetection.from_pretrained(VERSIONS["grounding"]).eval().to(DEVICE)
    return processor, model


def ground(image: Image.Image, phrases: list[str], threshold: float) -> list[dict]:
    """Text-conditioned detection for challenge-specific objects (e.g. 'poutine', 'carved pumpkin')."""
    processor, model = _grounding()
    text = ". ".join(p.lower().strip(". ") for p in phrases) + "."
    image = image.convert("RGB")
    with _lock, torch.inference_mode():
        inputs = processor(images=image, text=text, return_tensors="pt").to(DEVICE)
        outputs = model(**inputs)
        result = processor.post_process_grounded_object_detection(
            outputs, inputs.input_ids, box_threshold=threshold, text_threshold=threshold, target_sizes=[image.size[::-1]]
        )[0]
    return [
        {"phrase": label, "score": round(float(score), 3), "box": [round(float(v), 1) for v in box]}
        for label, score, box in zip(result["labels"], result["scores"], result["boxes"])
        if label
    ]


@lru_cache(maxsize=1)
def _clip():
    from transformers import CLIPModel, CLIPProcessor

    return CLIPProcessor.from_pretrained(VERSIONS["clip"]), CLIPModel.from_pretrained(VERSIONS["clip"]).eval().to(DEVICE)


def clip_probs(images: list[Image.Image], prompts: list[str]) -> np.ndarray:
    """Zero-shot label probabilities, one row per image."""
    processor, model = _clip()
    with _lock, torch.inference_mode():
        inputs = processor(text=prompts, images=[i.convert("RGB") for i in images], return_tensors="pt", padding=True).to(DEVICE)
        return model(**inputs).logits_per_image.softmax(dim=-1).cpu().numpy()


@lru_cache(maxsize=1)
def _faces():
    import mediapipe as mp

    return mp.solutions.face_detection.FaceDetection(model_selection=1, min_detection_confidence=0.5)


def face_boxes(image: Image.Image) -> list[dict]:
    """Visible faces as boxes (people count evidence only; never identity)."""
    rgb = np.asarray(image.convert("RGB"))
    h, w = rgb.shape[:2]
    with _lock:
        res = _faces().process(rgb)
    boxes = []
    for det in res.detections or []:
        b = det.location_data.relative_bounding_box
        boxes.append({"score": round(float(det.score[0]), 3), "box": [round(b.xmin * w, 1), round(b.ymin * h, 1), round((b.xmin + b.width) * w, 1), round((b.ymin + b.height) * h, 1)]})
    return boxes


def new_hands():
    """A fresh hand tracker per video. Hands are a fast per-frame proxy for where a held drink is."""
    import mediapipe as mp

    return mp.solutions.hands.Hands(static_image_mode=False, max_num_hands=2, model_complexity=0, min_detection_confidence=0.5, min_tracking_confidence=0.5)


def hand_boxes(hands, rgb: np.ndarray) -> list[list[float]]:
    h, w = rgb.shape[:2]
    res = hands.process(rgb)
    boxes = []
    for lm in res.multi_hand_landmarks or []:
        xs = [p.x * w for p in lm.landmark]
        ys = [p.y * h for p in lm.landmark]
        boxes.append([min(xs), min(ys), max(xs), max(ys)])
    return boxes


def new_face_mesh():
    """A fresh tracker per video (MediaPipe face mesh keeps temporal state)."""
    import mediapipe as mp

    return mp.solutions.face_mesh.FaceMesh(static_image_mode=False, max_num_faces=2, refine_landmarks=False, min_detection_confidence=0.5, min_tracking_confidence=0.5)


def mouths(mesh, rgb: np.ndarray) -> list[dict]:
    """Mouth centre (between landmarks 13 and 14) and face width (234 to 454) for each face, in pixels."""
    h, w = rgb.shape[:2]
    res = mesh.process(rgb)
    found = []
    for lm in res.multi_face_landmarks or []:
        p = lm.landmark
        mouth = np.array([(p[13].x + p[14].x) / 2 * w, (p[13].y + p[14].y) / 2 * h])
        width = float(np.hypot((p[454].x - p[234].x) * w, (p[454].y - p[234].y) * h))
        found.append({"mouth": mouth, "face_width": width})
    return found
