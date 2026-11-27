"""Locked evaluation helpers (plan 10). Report false acceptance with an exact one-sided upper bound,
automatic coverage, and accepted/rejected error rates separately. Do not report accuracy before this runs.
"""
from __future__ import annotations


def exact_upper_bound(false_accepts: int, negatives: int, confidence: float = 0.95) -> float:
    """One-sided exact (Clopper-Pearson) upper bound on the false-acceptance rate.

    With 0 false accepts the bound is 1 - (1 - confidence) ** (1 / n): n >= 149 gives < 2% at 95%.
    """
    if negatives <= 0:
        return 1.0
    if false_accepts == 0:
        return 1 - (1 - confidence) ** (1 / negatives)
    lo, hi = false_accepts / negatives, 1.0
    for _ in range(80):  # bisection on the binomial CDF
        mid = (lo + hi) / 2
        if _binom_cdf(false_accepts, negatives, mid) > 1 - confidence:
            lo = mid
        else:
            hi = mid
    return hi


def _binom_cdf(k: int, n: int, p: float) -> float:
    from math import comb

    return sum(comb(n, i) * p ** i * (1 - p) ** (n - i) for i in range(k + 1))


def report(decisions: list[dict]) -> dict:
    """decisions: [{'truth': 'positive'|'negative', 'decision': 'accept'|'reject'|'review'|'more_evidence'}]"""
    auto = [d for d in decisions if d["decision"] in ("accept", "reject")]
    negatives = [d for d in decisions if d["truth"] == "negative"]
    false_accepts = sum(1 for d in negatives if d["decision"] == "accept")
    accepted = [d for d in auto if d["decision"] == "accept"]
    rejected = [d for d in auto if d["decision"] == "reject"]
    return {
        "n": len(decisions), "negatives": len(negatives), "false_accepts": false_accepts,
        "false_acceptance_rate": false_accepts / len(negatives) if negatives else None,
        "false_acceptance_upper_95": exact_upper_bound(false_accepts, len(negatives)),
        "automatic_coverage": len(auto) / len(decisions) if decisions else None,
        "accepted_error_rate": sum(d["truth"] == "negative" for d in accepted) / len(accepted) if accepted else None,
        "rejected_error_rate": sum(d["truth"] == "positive" for d in rejected) / len(rejected) if rejected else None,
    }
