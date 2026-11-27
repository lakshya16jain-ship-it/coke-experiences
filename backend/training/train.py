"""Train the DrinkNN temporal head: masked multi-task BCE, household-disjoint split, temperature scaling on
validation only (never on test). Writes backend/weights/drinknn_temporal.pt.

  python -m training.train --labels data/labels.jsonl --epochs 40
"""
from __future__ import annotations

import argparse
from pathlib import Path

import torch
from torch.nn.utils.rnn import pad_sequence

from training.dataset import featurize, household_split, load_labels
from training.temporal import TemporalHead

WEIGHTS = Path(__file__).resolve().parent.parent / "weights" / "drinknn_temporal.pt"


def batchify(items):
    xs, ys, ms = zip(*items)
    lengths = torch.tensor([len(x) for x in xs])
    x = pad_sequence(list(xs), batch_first=True)
    frame_mask = (torch.arange(x.shape[1])[None, :] < lengths[:, None]).float()
    return x, frame_mask, torch.stack(ys), torch.stack(ms)


def masked_bce(logits, targets, mask, pos_weight=None):
    loss = torch.nn.functional.binary_cross_entropy_with_logits(logits, targets, reduction="none", pos_weight=pos_weight)
    return (loss * mask).sum() / mask.sum().clamp(min=1)


def fit_temperature(model, val):
    """Single-parameter temperature fitted on validation logits only."""
    x, fm, y, m = batchify(val)
    with torch.no_grad():
        model.temperature.fill_(1.0)
        logits = model(x, fm)
    best_t, best = 1.0, float("inf")
    for t in torch.linspace(0.5, 5.0, 46):
        loss = masked_bce(logits / t, y, m).item()
        if loss < best:
            best_t, best = float(t), loss
    model.temperature.fill_(best_t)
    return best_t


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--labels", required=True)
    parser.add_argument("--epochs", type=int, default=40)
    args = parser.parse_args()
    from engines import drinknn
    import config
    from media import video_frames

    pol = config.policy()["drinknn"]

    def analyze(path):
        frames, times = video_frames(path, fps=pol["fps"])
        return drinknn.analyze(frames[: pol["max_frames"]], times[: pol["max_frames"]], pol, config.sku_catalog())

    rows = load_labels(args.labels)
    train_rows, val_rows, test_rows = household_split(rows)
    train, val = [featurize(r, analyze) for r in train_rows], [featurize(r, analyze) for r in val_rows]
    model = TemporalHead()
    opt = torch.optim.AdamW(model.parameters(), lr=2e-3, weight_decay=1e-3)
    for epoch in range(args.epochs):
        model.train()
        x, fm, y, m = batchify(train)
        loss = masked_bce(model(x, fm), y, m)
        opt.zero_grad()
        loss.backward()
        opt.step()
        if epoch % 10 == 0:
            print(f"epoch {epoch} loss {loss.item():.4f}")
    model.eval()
    print("temperature", fit_temperature(model, val))
    WEIGHTS.parent.mkdir(exist_ok=True)
    torch.save({"state_dict": model.state_dict(), "test_households": sorted({r["household"] for r in test_rows})}, WEIGHTS)
    print("saved", WEIGHTS, "- evaluate on the locked test split with training/evaluate.py before reporting any accuracy")


if __name__ == "__main__":
    main()
