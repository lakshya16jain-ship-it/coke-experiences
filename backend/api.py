"""House to Home verification API (plan 03). Every route derives the user from a Firebase ID token.

Run: uvicorn api:app --host 127.0.0.1 --port 8000   (from backend/)
"""
from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import time

from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

import config
from auth import Caller, staff_caller, verified_caller
from schemas import AppealIn, FinalizeOut, ReviewDecisionIn, UploadIn, UploadOut
from storage import repository
from workers import inference

app = FastAPI(title="House to Home verification", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=config.cors_origins(), allow_methods=["GET", "POST", "PUT"],
                   allow_headers=["Authorization", "Content-Type", "X-Upload-Token"], max_age=600)
EXT = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov"}


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _owned(sid: str, who: Caller) -> dict:
    sub = repository().get_submission(sid)
    if not sub or sub["owner"] != who.uid:
        raise HTTPException(404, "Not found")
    return sub


@app.get("/healthz")
def health():
    return {"ok": True, "version": app.version, "policy": config.policy()["version"]}


@app.post("/v1/uploads", response_model=UploadOut)
def create_upload(body: UploadIn, who: Caller = Depends(verified_caller)):
    pol, repo = config.policy(), repository()
    media = pol["media"]
    allowed = media["video_mimes"] if body.kind == "drink" else media["photo_mimes"] + media["video_mimes"]
    if body.mime not in allowed:
        raise HTTPException(415, "Unsupported file type")
    limit = media["max_video_bytes"] if body.mime.startswith("video/") else media["max_photo_bytes"]
    if body.size <= 0 or body.size > limit:
        raise HTTPException(413, "File too large")
    if body.kind == "first" and not config.challenge(body.challenge_id or 0):
        raise HTTPException(422, "Unknown First")
    now = time.time()
    if repo.count_events(who.uid, "submission_created", now - 3600) >= pol["quotas"]["submissions_per_hour"] * 2:
        raise HTTPException(429, "Too many submissions. Try again later.")
    token = secrets.token_urlsafe(32)
    sid = repo.create_submission({
        "owner": who.uid, "household": repo.household_of(who.uid), "kind": body.kind, "challenge": body.challenge_id,
        "mime": body.mime, "size": body.size, "state": "created", "week": config.campaign_week(),
        "upload_token": _token_hash(token), "upload_expires": now + media["upload_token_seconds"], "created_at": now,
    })
    repo.add_event("submission_created", who.uid, sid=sid, submission_kind=body.kind)
    return UploadOut(submission_id=sid, upload_url=f"/v1/uploads/{sid}", upload_token=token, expires_in=media["upload_token_seconds"])


@app.put("/v1/uploads/{sid}")
async def receive_upload(sid: str, request: Request, x_upload_token: str = Header(default="")):
    """Scoped, single-use, short-lived upload (stands in for a signed storage URL; media is never public)."""
    repo = repository()
    sub = repo.get_submission(sid)
    if not sub or sub["state"] != "created" or not x_upload_token or not hmac.compare_digest(sub["upload_token"], _token_hash(x_upload_token)):
        raise HTTPException(403, "Upload not allowed")
    if time.time() > sub["upload_expires"]:
        raise HTTPException(410, "Upload link expired")
    data = await request.body()
    if len(data) != sub["size"]:
        raise HTTPException(400, "Size does not match")
    config.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    (config.MEDIA_DIR / f"{sid}.{EXT[sub['mime']]}").write_bytes(data)
    if not repo.update_submission(sid, {"state": "uploaded", "upload_token": None}, expect_state="created"):
        raise HTTPException(409, "Already uploaded")
    return {"state": "uploaded"}


@app.post("/v1/submissions/{sid}/finalize", status_code=202, response_model=FinalizeOut)
def finalize(sid: str, background: BackgroundTasks, who: Caller = Depends(verified_caller)):
    repo = repository()
    _owned(sid, who)
    if not repo.update_submission(sid, {"state": "queued", "queued_at": time.time()}, expect_state="uploaded"):
        current = repo.get_submission(sid)["state"]
        return FinalizeOut(submission_id=sid, state=current)  # retry-safe: no second job
    if os.environ.get("SYNC_JOBS") == "1":
        inference.process(repo, sid)
    else:
        background.add_task(inference.process, repo, sid)
    return FinalizeOut(submission_id=sid, state="queued")


@app.get("/v1/submissions/{sid}")
def status(sid: str, who: Caller = Depends(verified_caller)):
    sub = _owned(sid, who)
    return {k: sub.get(k) for k in ("id", "kind", "challenge", "state", "decision", "reasons", "engine", "summary", "awarded_points", "award_note")}


@app.get("/v1/submissions/{sid}/overlay")
def overlay(sid: str, who: Caller = Depends(verified_caller)):
    _owned(sid, who)
    path = config.MEDIA_DIR / f"{sid}.overlay.mp4"
    if not path.exists():
        raise HTTPException(404, "No overlay")
    return FileResponse(path, media_type="video/mp4")


@app.post("/v1/submissions/{sid}/appeal")
def appeal(sid: str, body: AppealIn, who: Caller = Depends(verified_caller)):
    sub = _owned(sid, who)
    if sub.get("decision") not in ("reject", "more_evidence"):
        raise HTTPException(409, "Only declined submissions can be appealed")
    rid = repository().create_review(sid, "appeal", appeal=body.message)
    repository().update_submission(sid, {"state": "review"})
    return {"review_id": rid, "state": "review"}


@app.get("/v1/households/{hid}/summary")
def household_summary(hid: str, who: Caller = Depends(verified_caller)):
    repo = repository()
    if repo.household_of(who.uid) != hid:
        raise HTTPException(404, "Not found")
    return {"household": hid, "members": len(repo.household_members(hid))}


@app.post("/internal/jobs/{sid}")
def internal_job(sid: str, authorization: str = Header(default="")):
    expected = os.environ.get("INTERNAL_TOKEN", "")
    if not expected or not hmac.compare_digest(authorization, f"Bearer {expected}"):
        raise HTTPException(403, "Forbidden")
    return inference.process(repository(), sid)


@app.get("/v1/review/queue")
def review_queue(who: Caller = Depends(staff_caller)):
    repo = repository()
    return [{**r, "submission": repo.get_submission(r["sid"])} for r in repo.open_reviews()]


@app.post("/v1/review/{rid}")
def review_decide(rid: str, body: ReviewDecisionIn, who: Caller = Depends(staff_caller)):
    repo = repository()
    review = repo.resolve_review(rid, who.uid, body.outcome)
    if not review:
        raise HTTPException(404, "No open review")
    repo.update_submission(review["sid"], {"decision": body.outcome, "state": "decided", "reasons": [body.note or ("Approved by a reviewer." if body.outcome == "accept" else "Declined by a reviewer.")]})
    record = inference.award(repo, review["sid"]) if body.outcome == "accept" else None
    return {"review": review, "award": record}
