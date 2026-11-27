"""Firebase ID-token authentication. The caller's uid is always server-derived from the token."""
from __future__ import annotations

import base64
import json
import os
from dataclasses import dataclass

from fastapi import Header, HTTPException

_initialized = False


def init_firebase() -> None:
    global _initialized
    if _initialized:
        return
    import firebase_admin
    from firebase_admin import credentials

    raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT", "").strip()
    if raw:
        info = json.loads(raw if raw.startswith("{") else base64.b64decode(raw).decode("utf-8"))
        firebase_admin.initialize_app(credentials.Certificate(info))
    else:
        firebase_admin.initialize_app()  # application default credentials
    _initialized = True


@dataclass(frozen=True)
class Caller:
    uid: str
    verified: bool
    staff: bool = False


def verify_token(token: str) -> Caller:
    """Overridden in tests. Phone sign-in or a verified email counts as verified."""
    init_firebase()
    from firebase_admin import auth

    claims = auth.verify_id_token(token, check_revoked=True)
    via_phone = claims.get("firebase", {}).get("sign_in_provider") == "phone" and bool(claims.get("phone_number"))
    return Caller(uid=claims["uid"], verified=via_phone or claims.get("email_verified") is True, staff=claims.get("staff") is True)


def caller(authorization: str = Header(default="")) -> Caller:
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(401, "Missing token")
    try:
        return verify_token(token)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(401, "Invalid token")


def verified_caller(authorization: str = Header(default="")) -> Caller:
    who = caller(authorization)
    if not who.verified:
        raise HTTPException(403, "Verify your phone number or email first")
    return who


def staff_caller(authorization: str = Header(default="")) -> Caller:
    who = caller(authorization)
    if not who.staff:
        raise HTTPException(403, "Reviewer access required")
    return who
