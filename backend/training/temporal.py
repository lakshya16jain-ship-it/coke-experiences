"""DrinkNN temporal head (plan 05 step 5): dilated 1-D convolutions over per-frame features.

Input per frame: [normalised mouth distance, validity, velocity, drink-track visible, face visible].
Outputs (multi-task, masked BCE): sip action, same-person association. Brand comes from the SKU classifier.
"""
from __future__ import annotations

import torch
from torch import nn

FEATURES = 5


class TemporalHead(nn.Module):
    def __init__(self, channels: int = 32):
        super().__init__()
        layers, c_in = [], FEATURES
        for dilation in (1, 2, 4, 8):
            layers += [nn.Conv1d(c_in, channels, kernel_size=3, padding=dilation, dilation=dilation), nn.GELU()]
            c_in = channels
        self.body = nn.Sequential(*layers)
        self.heads = nn.Linear(channels, 2)  # [sip, same_person]
        self.temperature = nn.Parameter(torch.ones(1), requires_grad=False)  # fitted on validation only

    def forward(self, x: torch.Tensor, mask: torch.Tensor) -> torch.Tensor:
        """x: (batch, frames, FEATURES); mask: (batch, frames) 1 for real frames. Returns logits (batch, 2)."""
        h = self.body(x.transpose(1, 2))
        weights = mask.unsqueeze(1)
        pooled = (h * weights).sum(-1) / weights.sum(-1).clamp(min=1)
        return self.heads(pooled) / self.temperature


def frame_features(geometry: list[list[float]], track_visible: list[bool], face_visible: list[bool]) -> torch.Tensor:
    rows, prev = [], None
    for (dist, valid), tv, fv in zip(geometry, track_visible, face_visible):
        velocity = (dist - prev) if (valid and prev is not None) else 0.0
        rows.append([dist, valid, velocity, float(tv), float(fv)])
        prev = dist if valid else prev
    return torch.tensor(rows, dtype=torch.float32)
