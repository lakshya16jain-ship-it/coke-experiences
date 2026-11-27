"""FraudNN (plan 07): account and household risk from trusted server events. Rules first.

Output is a risk PRIORITY, not a finding of fraud. Excluded on purpose: shared IP, shared device and shared
household (normal in shared housing), and any demographic, nationality, appearance or face attribute.
A trained gradient-boosted model replaces these weights only after reviewers supply reliable labels.
"""
from __future__ import annotations

import time

VERSION = "fraudnn-rules-1"
ALLOWED_FEATURES = ("confirmed_replay", "invalid_ledger_attempt", "abnormal_velocity", "confirmed_referral_abuse")


def risk_priority(features: dict, weights: dict) -> tuple[int, list[str]]:
    score, reasons = 0, []
    for key in ALLOWED_FEATURES:
        if features.get(key, False):
            score += int(weights[key])
            reasons.append(key)
    return min(score, 100), reasons


def route(score: int, thresholds: dict) -> str:
    """<step_up routine, step_up..review-1 step-up (fresh capture), >=review reviewer queue. Never a ban."""
    if score >= thresholds["review"]:
        return "review"
    if score >= thresholds["step_up"]:
        return "step_up"
    return "routine"


def features_for(repo, uid: str, integrity_flags: list[str], quotas: dict, now: float | None = None) -> dict:
    now = now or time.time()
    hour = repo.count_events(uid, "submission_created", now - 3600)
    day = repo.count_events(uid, "submission_created", now - 86400)
    return {
        "confirmed_replay": "exact_replay_other_account" in integrity_flags,
        "invalid_ledger_attempt": repo.count_events(uid, "invalid_ledger_attempt", now - 30 * 86400) > 0,
        "abnormal_velocity": hour > quotas["submissions_per_hour"] or day > quotas["submissions_per_day"],
        "confirmed_referral_abuse": False,  # no referral rewards exist yet
    }


def assess(repo, uid: str, integrity_flags: list[str], policy: dict) -> dict:
    features = features_for(repo, uid, integrity_flags, policy["quotas"])
    score, reasons = risk_priority(features, policy["fraud_weights"])
    return {"version": VERSION, "score": score, "reasons": reasons, "route": route(score, policy["risk"]),
            "score_meaning": "rule-based priority 0..100, not a calibrated probability"}
