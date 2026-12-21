from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class LeadWebhookRecord(BaseModel):
    id: UUID
    agency_id: UUID


class DatabaseWebhookEvent(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: Literal["INSERT"]
    table: Literal["leads"]
    schema_name: Literal["public"] = Field(alias="schema")
    record: LeadWebhookRecord


class LeadRecord(BaseModel):
    id: UUID
    agency_id: UUID
    property_id: UUID | None
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=3, max_length=254)
    phone: str = Field(min_length=7, max_length=24)
    message: str = Field(default="", max_length=500)


class PropertyContext(BaseModel):
    slug: str
    title: str
    location: str


class ViewingRequestRecord(BaseModel):
    requested_for: date
    preferred_time: str


class ExtractedLeadFields(BaseModel):
    model_config = ConfigDict(extra="forbid")

    budget: int | None = Field(default=None, ge=0, le=1_000_000_000)
    area: str | None = Field(default=None, max_length=120)
    location: str | None = Field(default=None, max_length=120)


class LeadQualification(BaseModel):
    model_config = ConfigDict(extra="forbid")

    score: int = Field(ge=0, le=100)
    summary: str = Field(min_length=1, max_length=1000)


class ReplyDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=1500)


class ProcessingOutcome(BaseModel):
    agency_id: UUID
    lead_id: UUID
    result: Literal["draft_saved"]
