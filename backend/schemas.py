"""Request/response schemas. Point values are never accepted from the client."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class UploadIn(BaseModel):
    kind: Literal["first", "drink"]
    mime: str = Field(max_length=40)
    size: int = Field(gt=0)
    challenge_id: int | None = Field(default=None, ge=1, le=52)


class UploadOut(BaseModel):
    submission_id: str
    upload_url: str
    upload_token: str
    expires_in: int


class FinalizeOut(BaseModel):
    submission_id: str
    state: str


class AppealIn(BaseModel):
    message: str = Field(default="", max_length=500)


class ReviewDecisionIn(BaseModel):
    outcome: Literal["accept", "reject"]
    note: str = Field(default="", max_length=300)
