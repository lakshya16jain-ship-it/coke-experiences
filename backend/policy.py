"""Server policy: turns engine evidence into one decision. Points are never decided by a model or the client.

Decisions: accept | more_evidence | review | reject. Reasons are user-safe; private features stay in evidence.
"""
from __future__ import annotations

ACCEPT, MORE, REVIEW, REJECT = "accept", "more_evidence", "review", "reject"


def _integrity(integrity: dict) -> tuple[str, str] | None:
    flags = integrity["flags"]
    if "exact_replay_other_account" in flags:
        return REJECT, "This photo or video was already submitted by another account. You can appeal if that's a mistake."
    if "exact_replay_own" in flags:
        return REJECT, "You already submitted this exact photo or video."
    if "near_duplicate_other_account" in flags:
        return REVIEW, "A person will take a quick look at this one."
    return None


def _risk(risk: dict) -> tuple[str, str] | None:
    if risk["route"] == "review":
        return REVIEW, "A person will take a quick look at this one."
    if risk["route"] == "step_up":
        return MORE, "Please take a fresh photo or video in the app."
    return None


def decide_first(result: dict, integrity: dict, risk: dict, spec: dict) -> tuple[str, list[str]]:
    for rule in (_integrity(integrity), _risk(risk)):
        if rule:
            return rule[0], [rule[1]]
    if not result["enough_people"]:
        need = spec.get("min_people", 1)
        return MORE, [f"This First needs {need} {'person' if need == 1 else 'people'} in the photo."]
    if not result["required_met"]:
        wanted = ", ".join(spec["required_evidence"][:2])
        return MORE, [f"We couldn't see the First. Show more of where you are or what you're doing (for example: {wanted})."]
    # The recapture signal is an untrained heuristic: it never rejects on its own, it only asks a person to look.
    if "possible_screen_recapture" in integrity["flags"]:
        return REVIEW, ["A person will take a quick look at this one."]
    return ACCEPT, ["First verified."]


def decide_drink(result: dict, integrity: dict, risk: dict) -> tuple[str, list[str]]:
    for rule in (_integrity(integrity), _risk(risk)):
        if rule:
            return rule[0], [rule[1]]
    brand = result["brand"]
    if brand["label"] == "unknown":
        return MORE, ["Keep your Coca-Cola in view so we can see what it is."]
    if not brand["eligible"]:
        return MORE, ["That doesn't look like a Coca-Cola product. The bonus is for Coca-Cola drinks."]
    if result["interaction"]["geometry_only_interaction_score"] < 1.0:
        return MORE, ["We didn't see a sip. Bring the drink to your mouth, take a sip, then lower it."]
    if not result["same_person"]:
        return REVIEW, ["A person will take a quick look at this one."]
    return ACCEPT, ["Video verified."]
