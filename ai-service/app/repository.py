from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from supabase import Client, create_client

from app.config import Settings
from app.schemas import (
    ExtractedLeadFields,
    LeadQualification,
    LeadRecord,
    PropertyContext,
    ViewingRequestRecord,
)


class TenantResourceNotFound(Exception):
    pass


def create_supabase_client(settings: Settings) -> Client:
    if (
        not settings.supabase_url
        or settings.supabase_service_role_key is None
        or not settings.supabase_service_role_key.get_secret_value()
    ):
        raise RuntimeError("Supabase service configuration is incomplete.")
    return create_client(
        settings.supabase_url,
        settings.supabase_service_role_key.get_secret_value(),
    )


class LeadRepository:
    def __init__(self, client: Client):
        self.client = client

    def get_pending_lead_ids(
        self, agency_id: UUID, *, include_manual_review: bool = False
    ) -> list[UUID]:
        leads = (
            self.client.table("leads")
            .select("id")
            .eq("agency_id", str(agency_id))
            .execute()
            .data
            or []
        )
        results = (
            self.client.table("lead_ai_results")
            .select("lead_id,needs_manual_review")
            .eq("agency_id", str(agency_id))
            .execute()
            .data
            or []
        )
        result_flags = {
            str(row["lead_id"]): row.get("needs_manual_review") is True
            for row in results
        }
        return [
            UUID(row["id"])
            for row in leads
            if row["id"] not in result_flags
            or (
                include_manual_review
                and result_flags[row["id"]]
            )
        ]

    def get_lead(self, agency_id: UUID, lead_id: UUID) -> LeadRecord:
        deployment = (
            self.client.table("deployment_settings")
            .select("agency_id")
            .eq("agency_id", str(agency_id))
            .eq("singleton", True)
            .maybe_single()
            .execute()
        )
        if not deployment.data:
            raise TenantResourceNotFound("Lead not found for this agency.")

        response = (
            self.client.table("leads")
            .select("id,agency_id,property_id,name,email,phone,message")
            .eq("id", str(lead_id))
            .eq("agency_id", str(agency_id))
            .maybe_single()
            .execute()
        )
        if not response.data:
            raise TenantResourceNotFound("Lead not found for this agency.")
        return LeadRecord.model_validate(response.data)

    def get_property_context(
        self, agency_id: UUID, property_id: UUID | None
    ) -> PropertyContext | None:
        if property_id is None:
            return None

        response = (
            self.client.table("properties")
            .select("slug,title,location")
            .eq("id", str(property_id))
            .eq("agency_id", str(agency_id))
            .eq("is_published", True)
            .maybe_single()
            .execute()
        )
        if not response.data:
            return None
        return PropertyContext.model_validate(response.data)

    def get_property_title(
        self, agency_id: UUID, property_id: UUID | None
    ) -> str | None:
        if property_id is None:
            return None

        response = (
            self.client.table("properties")
            .select("title")
            .eq("id", str(property_id))
            .eq("agency_id", str(agency_id))
            .maybe_single()
            .execute()
        )
        if not response.data:
            return None
        return response.data["title"]

    def get_viewing_request(
        self, agency_id: UUID, lead_id: UUID
    ) -> ViewingRequestRecord | None:
        response = (
            self.client.table("viewing_appointments")
            .select("requested_for,preferred_time")
            .eq("agency_id", str(agency_id))
            .eq("lead_id", str(lead_id))
            .order("created_at", desc=True)
            .limit(1)
            .maybe_single()
            .execute()
        )
        if not response.data:
            return None
        return ViewingRequestRecord.model_validate(response.data)

    def save_result(
        self,
        *,
        agency_id: UUID,
        lead_id: UUID,
        extracted: ExtractedLeadFields,
        qualification: LeadQualification,
        draft_reply: str,
        provider: str,
        model: str,
        needs_manual_review: bool = False,
    ) -> dict[str, Any]:
        self.get_lead(agency_id, lead_id)
        row = {
            "agency_id": str(agency_id),
            "lead_id": str(lead_id),
            "extracted_budget": extracted.budget,
            "extracted_area": extracted.area,
            "extracted_location": extracted.location,
            "qualification_score": qualification.score,
            "qualification_summary": qualification.summary,
            "draft_reply": draft_reply,
            "reply_status": "draft",
            "needs_manual_review": needs_manual_review,
            "llm_provider": provider,
            "llm_model": model,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        response = (
            self.client.table("lead_ai_results")
            .upsert(row, on_conflict="agency_id,lead_id")
            .execute()
        )
        if not response.data:
            raise RuntimeError("The lead draft was not saved.")
        return response.data[0] if isinstance(response.data, list) else response.data


def property_url(base_url: str, property_context: PropertyContext | None) -> str:
    base = base_url.rstrip("/")
    if property_context is None:
        return f"{base}/dashboard"
    return f"{base}/properties/{property_context.slug}"
