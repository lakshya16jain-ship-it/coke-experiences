"""API contract tests with the engines stubbed (the real-model tests live in test_models.py)."""
import pytest

from conftest import bearer
import config

PHOTO = (config.ROOT / "public" / "seed" / "clink.jpg").read_bytes()


@pytest.fixture
def stub_firstnn(monkeypatch):
    from engines import firstnn

    def fake(frames, spec, cfg):
        return {"engine": "stub", "participants": 2, "evidence": {e: {"status": "observed"} for e in spec["required_evidence"][:1]},
                "required_met": True, "enough_people": True, "objects": ["person"], "confidence": None}

    monkeypatch.setattr(firstnn, "analyze", fake)


def _submit(client, uid, data=PHOTO, week=3, mime="image/jpeg"):
    up = client.post("/v1/uploads", json={"kind": "first", "mime": mime, "size": len(data), "challenge_id": week}, headers=bearer(uid))
    assert up.status_code == 200, up.text
    body = up.json()
    put = client.put(body["upload_url"], content=data, headers={"X-Upload-Token": body["upload_token"]})
    assert put.status_code == 200, put.text
    return body["submission_id"]


def test_requests_without_a_token_are_denied(client):
    assert client.post("/v1/uploads", json={"kind": "first", "mime": "image/jpeg", "size": 10, "challenge_id": 3}).status_code == 401
    assert client.get("/v1/submissions/abc").status_code == 401


def test_unverified_accounts_cannot_submit(client):
    r = client.post("/v1/uploads", json={"kind": "first", "mime": "image/jpeg", "size": 10, "challenge_id": 3}, headers=bearer("u1", "unverified"))
    assert r.status_code == 403


def test_upload_token_is_scoped_and_single_use(client):
    up = client.post("/v1/uploads", json={"kind": "first", "mime": "image/jpeg", "size": len(PHOTO), "challenge_id": 3}, headers=bearer("u1")).json()
    assert client.put(up["upload_url"], content=PHOTO, headers={"X-Upload-Token": "wrong"}).status_code == 403
    assert client.put(up["upload_url"], content=PHOTO, headers={"X-Upload-Token": up["upload_token"]}).status_code == 200
    assert client.put(up["upload_url"], content=PHOTO, headers={"X-Upload-Token": up["upload_token"]}).status_code == 403


def test_other_users_cannot_see_or_finalize_a_submission(client, stub_firstnn):
    sid = _submit(client, "u1")
    assert client.get(f"/v1/submissions/{sid}", headers=bearer("u2")).status_code == 404
    assert client.post(f"/v1/submissions/{sid}/finalize", headers=bearer("u2")).status_code == 404


def test_accepted_first_is_credited_once_with_server_points(client, repo, stub_firstnn):
    sid = _submit(client, "u1")
    assert client.post(f"/v1/submissions/{sid}/finalize", headers=bearer("u1")).status_code == 202
    status = client.get(f"/v1/submissions/{sid}", headers=bearer("u1")).json()
    assert status["decision"] == "accept" and status["state"] == "awarded"
    points, _ = config.first_points(3)
    assert status["awarded_points"] == points
    # finalize retry: no second job, no second credit
    assert client.post(f"/v1/submissions/{sid}/finalize", headers=bearer("u1")).json()["state"] == "awarded"
    assert len(repo.ledger) == 1
    # a second accepted photo for the same First is not credited again
    other = (config.ROOT / "public" / "seed" / "sign.jpg").read_bytes()
    sid2 = _submit(client, "u1", data=other)
    client.post(f"/v1/submissions/{sid2}/finalize", headers=bearer("u1"))
    assert len(repo.ledger) == 1


def test_the_same_photo_from_another_account_is_rejected(client, repo, stub_firstnn):
    sid = _submit(client, "u1")
    client.post(f"/v1/submissions/{sid}/finalize", headers=bearer("u1"))
    sid2 = _submit(client, "u2")
    client.post(f"/v1/submissions/{sid2}/finalize", headers=bearer("u2"))
    status = client.get(f"/v1/submissions/{sid2}", headers=bearer("u2")).json()
    assert status["decision"] == "reject" and status.get("awarded_points") is None


def test_client_cannot_send_points(client):
    r = client.post("/v1/uploads", json={"kind": "first", "mime": "image/jpeg", "size": 10, "challenge_id": 3, "points": 9999}, headers=bearer("u1"))
    assert r.status_code == 200  # extra field ignored; points come only from configs/
    assert "points" not in r.json()


def test_review_queue_needs_staff_and_reviewer_accept_awards(client, repo, stub_firstnn, monkeypatch):
    import policy

    monkeypatch.setattr(policy, "decide_first", lambda *a: ("review", ["A person will take a quick look at this one."]))
    sid = _submit(client, "u1")
    client.post(f"/v1/submissions/{sid}/finalize", headers=bearer("u1"))
    assert client.get("/v1/review/queue", headers=bearer("u1")).status_code == 403
    queue = client.get("/v1/review/queue", headers=bearer("rev", "staff")).json()
    assert len(queue) == 1
    decided = client.post(f"/v1/review/{queue[0]['id']}", json={"outcome": "accept"}, headers=bearer("rev", "staff")).json()
    assert decided["award"]["points"] == config.first_points(3)[0]
