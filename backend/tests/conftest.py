import os
import sys
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))
os.environ.setdefault("REPOSITORY", "memory")
os.environ.setdefault("SYNC_JOBS", "1")


@pytest.fixture
def repo(tmp_path, monkeypatch):
    import config
    import storage

    monkeypatch.setattr(config, "MEDIA_DIR", tmp_path / "media")
    fresh = storage.MemoryRepository()
    storage.set_repository(fresh)
    return fresh


@pytest.fixture
def client(repo, monkeypatch):
    """API client whose tokens look like 'test:<uid>[:unverified][:staff]'."""
    import auth
    from fastapi.testclient import TestClient

    def fake_verify(token: str):
        parts = token.split(":")
        if parts[0] != "test" or len(parts) < 2:
            raise ValueError("bad token")
        return auth.Caller(uid=parts[1], verified="unverified" not in parts, staff="staff" in parts)

    monkeypatch.setattr(auth, "verify_token", fake_verify)
    import api

    return TestClient(api.app)


def bearer(uid: str, *extra: str) -> dict:
    return {"Authorization": "Bearer " + ":".join(["test", uid, *extra])}
