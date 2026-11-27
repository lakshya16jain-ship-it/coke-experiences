"""System of record. Firestore in production, an in-memory twin for tests and local demos.

Collections (plan 08): submissions, evidence (private), reviews, ledger (append-only, keyed by award key),
events, integrityHashes. Points are also mirrored into the app's existing fields (openingAccounts,
leaders, housePools, houses) inside the same transaction, so the app's balances and boards stay correct.
"""
from __future__ import annotations

import os
import threading
import time
import uuid
from copy import deepcopy
from typing import Any

FIELD_BY_KIND = {"first": "firstPoints", "video": "verifiedPoints"}


class AwardRejected(Exception):
    pass


class MemoryRepository:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self.submissions: dict[str, dict] = {}
        self.evidence: dict[str, dict] = {}
        self.reviews: dict[str, dict] = {}
        self.ledger: dict[str, dict] = {}
        self.events: list[dict] = []
        self.hashes: list[dict] = []
        self.accounts: dict[str, dict] = {}
        self.members: dict[str, str] = {}  # uid -> house code
        self.pools: dict[str, dict] = {}

    # submissions
    def create_submission(self, doc: dict) -> str:
        sid = uuid.uuid4().hex
        with self._lock:
            self.submissions[sid] = {**doc, "id": sid}
        return sid

    def get_submission(self, sid: str) -> dict | None:
        with self._lock:
            doc = self.submissions.get(sid)
            return deepcopy(doc) if doc else None

    def update_submission(self, sid: str, fields: dict, expect_state: str | None = None) -> bool:
        with self._lock:
            doc = self.submissions.get(sid)
            if not doc or (expect_state and doc.get("state") != expect_state):
                return False
            doc.update(fields)
            return True

    def save_evidence(self, sid: str, doc: dict) -> None:
        with self._lock:
            self.evidence[sid] = deepcopy(doc)

    # events and velocity
    def add_event(self, kind: str, actor: str, **data: Any) -> None:
        with self._lock:
            self.events.append({"kind": kind, "actor": actor, "ts": time.time(), **data})

    def count_events(self, actor: str, kind: str, since: float) -> int:
        with self._lock:
            return sum(1 for e in self.events if e["actor"] == actor and e["kind"] == kind and e["ts"] >= since)

    # integrity index
    def find_exact(self, sha256: str) -> list[dict]:
        with self._lock:
            return [deepcopy(h) for h in self.hashes if h["sha256"] == sha256]

    def recent_phashes(self, limit: int = 5000) -> list[dict]:
        with self._lock:
            return deepcopy(self.hashes[-limit:])

    def add_hash(self, sha256: str, phashes: list[str], sid: str, uid: str, household: str | None) -> None:
        with self._lock:
            self.hashes.append({"sha256": sha256, "phashes": phashes, "sid": sid, "uid": uid, "household": household, "ts": time.time()})

    # households
    def household_of(self, uid: str) -> str | None:
        return self.members.get(uid)

    def household_members(self, code: str) -> list[str]:
        return [u for u, c in self.members.items() if c == code]

    # reviews
    def create_review(self, sid: str, reason: str, appeal: str | None = None) -> str:
        rid = uuid.uuid4().hex
        with self._lock:
            self.reviews[rid] = {"id": rid, "sid": sid, "reason": reason, "appeal": appeal, "state": "open", "ts": time.time()}
        return rid

    def open_reviews(self) -> list[dict]:
        with self._lock:
            return [deepcopy(r) for r in self.reviews.values() if r["state"] == "open"]

    def resolve_review(self, rid: str, reviewer: str, outcome: str) -> dict | None:
        with self._lock:
            review = self.reviews.get(rid)
            if not review or review["state"] != "open":
                return None
            review.update(state="resolved", reviewer=reviewer, outcome=outcome, resolved_at=time.time())
            return deepcopy(review)

    # ledger (idempotent award)
    def award(self, key: str, *, uid: str, sid: str, kind: str, points: int, week: int, household: str | None) -> tuple[bool, dict]:
        with self._lock:
            if key in self.ledger:
                self.add_event("duplicate_award_attempt", uid, key=key)
                return False, deepcopy(self.ledger[key])
            sub = self.submissions.get(sid)
            if not sub or sub["owner"] != uid or sub.get("decision") != "accept":
                self.add_event("invalid_ledger_attempt", uid, key=key)
                raise AwardRejected("submission is not an accepted submission of this user")
            record = {"key": key, "recipient": uid, "points": points, "kind": kind, "week": week, "source": sid, "household": household, "ts": time.time()}
            self.ledger[key] = record
            account = self.accounts.setdefault(uid, {})
            field = FIELD_BY_KIND[kind]
            account[field] = account.get(field, 0) + points
            if household:
                pool = self.pools.setdefault(household, {"earned": 0, "contributions": {}})
                pool["earned"] += points
                pool["contributions"][uid] = pool["contributions"].get(uid, 0) + points
            sub.update(state="awarded", award_key=key, awarded_points=points)
            return True, deepcopy(record)


class FirestoreRepository:  # pragma: no cover - exercised against a real project
    def __init__(self) -> None:
        from auth import init_firebase
        from firebase_admin import firestore

        init_firebase()
        self.fs = firestore
        self.db = firestore.client()

    def create_submission(self, doc: dict) -> str:
        ref = self.db.collection("submissions").document()
        ref.set({**doc, "id": ref.id})
        return ref.id

    def get_submission(self, sid: str) -> dict | None:
        snap = self.db.collection("submissions").document(sid).get()
        return snap.to_dict() if snap.exists else None

    def update_submission(self, sid: str, fields: dict, expect_state: str | None = None) -> bool:
        ref = self.db.collection("submissions").document(sid)

        @self.fs.transactional
        def run(tx):
            snap = ref.get(transaction=tx)
            if not snap.exists or (expect_state and snap.get("state") != expect_state):
                return False
            tx.update(ref, fields)
            return True

        return run(self.db.transaction())

    def save_evidence(self, sid: str, doc: dict) -> None:
        self.db.collection("evidence").document(sid).set(doc)

    def add_event(self, kind: str, actor: str, **data: Any) -> None:
        self.db.collection("events").add({"kind": kind, "actor": actor, "ts": time.time(), **data})

    def count_events(self, actor: str, kind: str, since: float) -> int:
        q = self.db.collection("events").where("actor", "==", actor).where("kind", "==", kind).where("ts", ">=", since)
        return sum(1 for _ in q.stream())

    def find_exact(self, sha256: str) -> list[dict]:
        return [d.to_dict() for d in self.db.collection("integrityHashes").where("sha256", "==", sha256).limit(20).stream()]

    def recent_phashes(self, limit: int = 5000) -> list[dict]:
        q = self.db.collection("integrityHashes").order_by("ts", direction="DESCENDING").limit(limit)
        return [d.to_dict() for d in q.stream()]

    def add_hash(self, sha256: str, phashes: list[str], sid: str, uid: str, household: str | None) -> None:
        self.db.collection("integrityHashes").document(sid).set({"sha256": sha256, "phashes": phashes, "sid": sid, "uid": uid, "household": household, "ts": time.time()})

    def household_of(self, uid: str) -> str | None:
        docs = list(self.db.collection("houseMembers").where("uid", "==", uid).limit(1).stream())
        return docs[0].get("code") if docs else None

    def household_members(self, code: str) -> list[str]:
        return [d.get("uid") for d in self.db.collection("houseMembers").where("code", "==", code).limit(9).stream()]

    def create_review(self, sid: str, reason: str, appeal: str | None = None) -> str:
        ref = self.db.collection("reviews").document()
        ref.set({"id": ref.id, "sid": sid, "reason": reason, "appeal": appeal, "state": "open", "ts": time.time()})
        return ref.id

    def open_reviews(self) -> list[dict]:
        return [d.to_dict() for d in self.db.collection("reviews").where("state", "==", "open").limit(200).stream()]

    def resolve_review(self, rid: str, reviewer: str, outcome: str) -> dict | None:
        ref = self.db.collection("reviews").document(rid)
        snap = ref.get()
        if not snap.exists or snap.get("state") != "open":
            return None
        ref.update({"state": "resolved", "reviewer": reviewer, "outcome": outcome, "resolved_at": time.time()})
        return {**snap.to_dict(), "state": "resolved", "outcome": outcome}

    def award(self, key: str, *, uid: str, sid: str, kind: str, points: int, week: int, household: str | None) -> tuple[bool, dict]:
        inc = self.fs.Increment
        ledger = self.db.collection("ledger").document(key.replace("/", "_"))
        sub_ref = self.db.collection("submissions").document(sid)
        account = self.db.collection("openingAccounts").document(uid)

        @self.fs.transactional
        def run(tx):
            existing = ledger.get(transaction=tx)
            sub = sub_ref.get(transaction=tx)
            if existing.exists:
                return False, existing.to_dict()
            if not sub.exists or sub.get("owner") != uid or sub.get("decision") != "accept":
                raise AwardRejected("submission is not an accepted submission of this user")
            record = {"key": key, "recipient": uid, "points": points, "kind": kind, "week": week, "source": sid, "household": household, "ts": time.time()}
            tx.create(ledger, record)
            tx.set(account, {FIELD_BY_KIND[kind]: inc(points)}, merge=True)
            if kind == "first":
                tx.set(account.collection("stamps").document(str(week)), {"week": week, "points": points, "verifiedAt": self.fs.SERVER_TIMESTAMP}, merge=True)
            tx.set(self.db.collection("leaders").document(uid), {"points": inc(points), "house": household}, merge=True)
            if household:
                tx.set(self.db.collection("housePools").document(household), {"earned": inc(points), "contributions": {uid: inc(points)}}, merge=True)
                tx.set(self.db.collection("houses").document(household), {"earned": inc(points)}, merge=True)
                tx.set(account, {"pooledPoints": inc(points)}, merge=True)
            tx.update(sub_ref, {"state": "awarded", "award_key": key, "awarded_points": points})
            return True, record

        created, record = run(self.db.transaction())
        if not created:
            self.add_event("duplicate_award_attempt", uid, key=key)
        return created, record


_repo: Any = None


def repository():
    global _repo
    if _repo is None:
        _repo = MemoryRepository() if os.environ.get("REPOSITORY", "firestore") == "memory" else FirestoreRepository()
    return _repo


def set_repository(repo) -> None:
    global _repo
    _repo = repo
