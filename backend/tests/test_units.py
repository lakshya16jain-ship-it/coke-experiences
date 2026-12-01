"""Fast unit tests: integrity, FraudNN, DrinkNN geometry, policy, ledger idempotency, evaluation maths."""
import io
import threading

import numpy as np
import pytest
from PIL import Image

import config
from engines import fraudnn, integrity
from engines.drinknn import fill_gaps, geometry, interaction_states
import policy

SEED = config.ROOT / "public" / "seed"


def _jpeg(img, quality):
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=quality)
    return Image.open(io.BytesIO(buf.getvalue()))


# ---------- integrity ----------
def test_phash_survives_resize_and_recompression():
    img = Image.open(SEED / "clink.jpg").convert("RGB")
    variant = _jpeg(img.resize((img.width // 2, img.height // 2)), 55)
    assert integrity.hamming(integrity.dct_phash(img), integrity.dct_phash(variant)) <= 6


def test_phash_separates_different_photos():
    a = integrity.dct_phash(Image.open(SEED / "clink.jpg"))
    b = integrity.dct_phash(Image.open(SEED / "sign.jpg"))
    assert integrity.hamming(a, b) > 12


def test_exact_replay_other_account_flags_but_roommates_may_share():
    img = Image.open(SEED / "hug.jpg").convert("RGB")
    data = (SEED / "hug.jpg").read_bytes()
    index = [{"sha256": integrity.sha256(data), "phashes": [integrity.dct_phash(img)], "sid": "s1", "uid": "alice", "household": "HOUSE1"}]
    lookup = lambda d: [h for h in index if h["sha256"] == d]
    stranger = integrity.check(data, [img], uid="bob", household="OTHER", index_exact=lookup, index_recent=lambda: index, near_hamming=8)
    roommate = integrity.check(data, [img], uid="carol", household="HOUSE1", index_exact=lookup, index_recent=lambda: index, near_hamming=8)
    assert "exact_replay_other_account" in stranger["flags"]
    assert roommate["flags"] == [] or "possible_screen_recapture" in roommate["flags"]


def test_recapture_signal_is_bounded():
    value = integrity.recapture_signal(Image.open(SEED / "sign.jpg"))
    assert 0.0 <= value <= 1.0


# ---------- FraudNN ----------
def test_risk_weights_and_routing_follow_the_plan():
    pol = config.policy()
    assert fraudnn.risk_priority({}, pol["fraud_weights"]) == (0, [])
    score, reasons = fraudnn.risk_priority({"confirmed_replay": True, "abnormal_velocity": True}, pol["fraud_weights"])
    assert (score, reasons) == (50, ["confirmed_replay", "abnormal_velocity"])
    assert fraudnn.route(29, pol["risk"]) == "routine"
    assert fraudnn.route(30, pol["risk"]) == "step_up"
    assert fraudnn.route(60, pol["risk"]) == "review"
    assert fraudnn.risk_priority({k: True for k in fraudnn.ALLOWED_FEATURES}, pol["fraud_weights"])[0] == 100


def test_shared_ip_device_and_household_are_not_risk_features():
    assert not {"shared_ip", "shared_device", "same_household", "nationality", "face"} & set(fraudnn.ALLOWED_FEATURES)
    score, _ = fraudnn.risk_priority({"shared_ip": True, "shared_device": True, "same_household": True}, config.policy()["fraud_weights"])
    assert score == 0


def test_velocity_from_server_events(repo):
    for _ in range(13):
        repo.add_event("submission_created", "u1")
    assert fraudnn.features_for(repo, "u1", [], config.policy()["quotas"])["abnormal_velocity"] is True
    assert fraudnn.features_for(repo, "u2", [], config.policy()["quotas"])["abnormal_velocity"] is False


# ---------- DrinkNN geometry ----------
CFG = config.policy()["drinknn"]


def _seq(distances):
    return [[d, 1.0] for d in distances]


def test_geometry_contract_masks_invisible_faces():
    assert geometry((0, 0), np.array([3, 4]), 10, True) == [0.5, 1.0]
    assert geometry((0, 0), np.array([3, 4]), 0, True) == [0.0, 0.0]
    assert geometry((0, 0), np.array([3, 4]), 10, False) == [0.0, 0.0]


def test_full_sip_scores_one():
    out = interaction_states(_seq([1.6, 1.2, 0.7, 0.4, 0.1, 0.05, 0.1, 0.6, 1.1, 1.5]), CFG)
    assert out["geometry_only_interaction_score"] == 1.0
    assert out["phase_frames"]["approach"] <= out["phase_frames"]["contact"] <= out["phase_frames"]["withdrawal"]


def test_holding_without_sipping_is_not_a_full_interaction():
    out = interaction_states(_seq([0.5, 0.45, 0.5, 0.48, 0.52, 0.5]), CFG)
    assert out["geometry_only_interaction_score"] < 1.0
    assert out["phase_frames"]["contact"] is None


def test_single_frame_touch_does_not_count_as_contact():
    out = interaction_states(_seq([1.5, 0.6, 0.1, 0.6, 1.5]), CFG)
    assert out["phase_frames"]["contact"] is None


# ---------- policy ----------
SPEC = config.challenge(3)
CLEAN = {"flags": []}
ROUTINE = {"route": "routine"}


def test_first_policy():
    ok = {"enough_people": True, "required_met": True}
    assert policy.decide_first(ok, CLEAN, ROUTINE, SPEC)[0] == "accept"
    assert policy.decide_first({**ok, "required_met": False}, CLEAN, ROUTINE, SPEC)[0] == "more_evidence"
    assert policy.decide_first(ok, {"flags": ["exact_replay_other_account"]}, ROUTINE, SPEC)[0] == "reject"
    assert policy.decide_first(ok, CLEAN, {"route": "review"}, SPEC)[0] == "review"
    assert policy.decide_first(ok, {"flags": ["possible_screen_recapture"]}, ROUTINE, SPEC)[0] == "more_evidence"


def test_drink_policy_never_accepts_unknown_brand():
    base = {"brand": {"label": "coca-cola-can", "eligible": True}, "interaction": {"geometry_only_interaction_score": 1.0}, "same_person": True}
    assert policy.decide_drink(base, CLEAN, ROUTINE)[0] == "accept"
    assert policy.decide_drink({**base, "brand": {"label": "unknown", "eligible": False}}, CLEAN, ROUTINE)[0] == "more_evidence"
    assert policy.decide_drink({**base, "brand": {"label": "pepsi", "eligible": False}}, CLEAN, ROUTINE)[0] == "more_evidence"
    assert policy.decide_drink({**base, "interaction": {"geometry_only_interaction_score": 0.67}}, CLEAN, ROUTINE)[0] == "more_evidence"
    assert policy.decide_drink({**base, "same_person": False}, CLEAN, ROUTINE)[0] == "review"


# ---------- ledger ----------
def test_concurrent_awards_produce_exactly_one_credit(repo):
    sid = repo.create_submission({"owner": "u1", "kind": "video", "decision": "accept", "state": "decided"})
    results = []

    def go():
        results.append(repo.award("u1:20:video", uid="u1", sid=sid, kind="video", points=50, week=20, household="H1")[0])

    threads = [threading.Thread(target=go) for _ in range(16)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert results.count(True) == 1
    assert repo.accounts["u1"]["verifiedPoints"] == 50
    assert repo.pools["H1"]["earned"] == 50


def test_award_requires_an_accepted_submission_of_the_same_user(repo):
    from storage import AwardRejected

    sid = repo.create_submission({"owner": "u1", "kind": "first", "decision": "more_evidence"})
    with pytest.raises(AwardRejected):
        repo.award("u1:first:3", uid="u1", sid=sid, kind="first", points=150, week=3, household=None)
    other = repo.create_submission({"owner": "u2", "kind": "first", "decision": "accept"})
    with pytest.raises(AwardRejected):
        repo.award("u1:first:3", uid="u1", sid=other, kind="first", points=150, week=3, household=None)


# ---------- points from server config ----------
def test_first_points_follow_deck_tiers_and_double_only_in_week():
    from datetime import datetime
    from zoneinfo import ZoneInfo

    tz = ZoneInfo("America/Toronto")
    assert config.challenge(16)["points"] == 200 and config.challenge(3)["points"] == 150 and config.challenge(1)["points"] == 100
    in_week = datetime(2026, 9, 22, 12, tzinfo=tz)  # week 3
    assert config.campaign_week(in_week) == 3
    assert config.first_points(3, in_week) == (300, True)
    assert config.first_points(1, in_week) == (100, False)  # catch-up stays 1x


# ---------- evaluation maths ----------
def test_149_clean_negatives_bound_false_acceptance_below_two_percent():
    from training.evaluate import exact_upper_bound

    assert exact_upper_bound(0, 149) < 0.02 < exact_upper_bound(0, 148)


# ---------- DrinkNN keyframe gap filling ----------
def test_fill_gaps_interpolates_short_runs_between_keyframes():
    containers = [[[0, 0, 10, 10]], [], [], [], [[40, 0, 50, 10]]]
    assert fill_gaps(containers, max_gap=4) == 3
    assert containers[2] == [[20.0, 0.0, 30.0, 10.0]]


def test_fill_gaps_leaves_long_runs_empty():
    containers = [[[0, 0, 10, 10]]] + [[] for _ in range(9)] + [[[40, 0, 50, 10]]]
    assert fill_gaps(containers, max_gap=4) == 0
    assert all(c == [] for c in containers[1:10])
