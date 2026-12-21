import hmac
import json
import logging
import re
import threading
import time
from contextlib import asynccontextmanager
from functools import lru_cache
from typing import Callable
from uuid import UUID

from fastapi import BackgroundTasks, FastAPI, Header, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from pydantic import ValidationError, SecretStr
from psycopg_pool import ConnectionPool

from app.checkpointer import TenantCheckpointSaver
from app.agency_config import AgencyConfig
from app.config import Settings
from app.graph import (
    LeadStepFailure,
    is_temporary_model_failure,
    process_lead,
)
from app.repository import (
    LeadRepository,
    create_supabase_client,
)
from app.schemas import (
    DatabaseWebhookEvent,
    ExtractedLeadFields,
    LeadQualification,
    ProcessingOutcome,
)
from app.telegram import (
    send_agent_alert,
    send_manual_review_alert,
    send_model_unavailable_alert,
)


logger = logging.getLogger(__name__)

LeadProcessor = Callable[[UUID, UUID], ProcessingOutcome]

_SAFE_PYDANTIC_FIELDS = frozenset(
    {
        "agency_id",
        "area",
        "budget",
        "email",
        "extracted_fields",
        "id",
        "lead_id",
        "location",
        "message",
        "name",
        "phone",
        "property_id",
        "qualification",
        "requested_for",
        "score",
        "summary",
        "text",
        "viewing",
        "preferred_time",
    }
)
_MODEL_FAILURE_STEPS = frozenset(
    {"extract", "qualify", "draft", "placeholder check"}
)
_MODEL_UNAVAILABLE_ALERT_COOLDOWN = 15 * 60
_model_unavailable_alert_lock = threading.Lock()
_last_model_unavailable_alert: dict[UUID, float] = {}


def _pydantic_error_details(error: Exception) -> list[str]:
    details = []
    current: BaseException | None = error
    seen = set()
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        if isinstance(current, ValidationError):
            for item in current.errors(
                include_input=False, include_context=False, include_url=False
            ):
                path = []
                for part in item.get("loc", ()):
                    if isinstance(part, int):
                        path.append(f"[{part}]")
                    elif isinstance(part, str) and part in _SAFE_PYDANTIC_FIELDS:
                        path.append(part)
                    else:
                        path.append("<field>")
                error_type = item.get("type")
                if not isinstance(error_type, str) or not re.fullmatch(
                    r"[a-z0-9_]+", error_type
                ):
                    error_type = "unknown_error"
                details.append(f"{'.'.join(path) or '<root>'}:{error_type}")
        current = current.__cause__ or current.__context__
    return sorted(set(details))


def _log_processing_failure(message: str, error: Exception) -> None:
    step = error.step if isinstance(error, LeadStepFailure) else "extract"
    cause = error.cause if isinstance(error, LeadStepFailure) else error
    while isinstance(cause, LeadStepFailure):
        cause = cause.cause
    details = _pydantic_error_details(error)
    logger.error(
        "%s (step=%s,error_type=%s,pydantic_errors=%s).",
        message,
        step,
        type(cause).__name__,
        ";".join(details) if details else "none",
    )


class LeadService:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.agency_config = AgencyConfig()
        client = create_supabase_client(settings)
        database_url = settings.supabase_db_url
        if database_url is None or not database_url.get_secret_value():
            raise RuntimeError("SUPABASE_DB_URL is required for checkpoint storage.")
        self.pool = ConnectionPool(
            conninfo=database_url.get_secret_value(),
            min_size=1,
            max_size=5,
            open=True,
        )
        self.repository = LeadRepository(client)
        self.checkpointer = TenantCheckpointSaver(self.pool)

    def process(self, agency_id: UUID, lead_id: UUID) -> ProcessingOutcome:
        try:
            lead, extracted, qualification, draft_reply, _ = process_lead(
                agency_id=agency_id,
                lead_id=lead_id,
                settings=self.settings,
                agency_config=self.agency_config,
                repository=self.repository,
                checkpointer=self.checkpointer,
            )
        except LeadStepFailure as error:
            if error.step not in _MODEL_FAILURE_STEPS:
                raise
            _log_processing_failure("Lead processing failed", error)
            if is_temporary_model_failure(error.cause):
                self._maybe_alert_model_unavailable(agency_id, lead_id)
                raise
            return self._save_manual_review_result(agency_id, lead_id)
        if not draft_reply:
            error = LeadStepFailure("draft", RuntimeError("The reply draft is empty."))
            _log_processing_failure("Lead processing failed", error)
            return self._save_manual_review_result(agency_id, lead_id)
        try:
            lead = self.repository.get_lead(agency_id, lead_id)
            property_title = self.repository.get_property_title(
                agency_id, lead.property_id
            )
            viewing_request = self.repository.get_viewing_request(agency_id, lead_id)
            send_agent_alert(
                settings=self.settings,
                agency_config=self.agency_config,
                lead=lead,
                extracted=extracted,
                qualification=qualification,
                property_title=property_title,
                viewing_request=viewing_request,
            )
        except Exception as error:
            raise LeadStepFailure("alert", error) from error
        return ProcessingOutcome(
            agency_id=agency_id,
            lead_id=lead_id,
            result="draft_saved",
        )

    def _save_manual_review_result(
        self, agency_id: UUID, lead_id: UUID
    ) -> ProcessingOutcome:
        try:
            self.repository.save_result(
                agency_id=agency_id,
                lead_id=lead_id,
                extracted=ExtractedLeadFields(
                    budget=None, area=None, location=None
                ),
                qualification=LeadQualification(
                    score=0, summary="Manual review required."
                ),
                draft_reply=(
                    "Thank you for your inquiry. A member of our team will review "
                    "your request and follow up."
                ),
                provider=self.settings.llm_provider,
                model=self.settings.llm_model,
                needs_manual_review=True,
            )
        except Exception as error:
            raise LeadStepFailure("save", error) from error
        try:
            send_manual_review_alert(settings=self.settings)
        except Exception as error:
            raise LeadStepFailure("alert", error) from error
        return ProcessingOutcome(
            agency_id=agency_id,
            lead_id=lead_id,
            result="draft_saved",
        )

    def _maybe_alert_model_unavailable(
        self, agency_id: UUID, lead_id: UUID
    ) -> None:
        now = time.monotonic()
        with _model_unavailable_alert_lock:
            last_sent = _last_model_unavailable_alert.get(agency_id)
            if (
                last_sent is not None
                and now - last_sent < _MODEL_UNAVAILABLE_ALERT_COOLDOWN
            ):
                return
            _last_model_unavailable_alert[agency_id] = now

        try:
            waiting_count = len(
                self.repository.get_pending_lead_ids(agency_id)
            )
            if waiting_count == 0:
                waiting_count = 1
            send_model_unavailable_alert(
                settings=self.settings,
                waiting_count=waiting_count,
            )
        except Exception as error:
            _log_processing_failure(
                "Model unavailable alert failed",
                LeadStepFailure("alert", error),
            )

    def close(self) -> None:
        self.pool.close()


def _webhook_secret_matches(
    configured_secret: SecretStr | None, provided_secret: str | None
) -> bool:
    if configured_secret is None or provided_secret is None:
        return False
    expected = configured_secret.get_secret_value()
    expected_bytes = expected.encode("utf-8")
    provided_bytes = provided_secret.encode("utf-8")
    return len(expected_bytes) >= 32 and hmac.compare_digest(
        expected_bytes, provided_bytes
    )


def process_pending_leads(
    service: LeadService,
    agency_id: UUID,
    *,
    include_manual_review: bool = False,
) -> int:
    processed = 0
    for lead_id in service.repository.get_pending_lead_ids(
        agency_id, include_manual_review=include_manual_review
    ):
        try:
            service.process(agency_id, lead_id)
        except Exception as error:
            _log_processing_failure("Catch-up lead processing failed", error)
        else:
            processed += 1
    return processed


def create_app(
    settings: Settings | None = None,
    processor: LeadProcessor | None = None,
) -> FastAPI:
    app_settings = settings or Settings()
    runtime_lock = threading.Lock()
    runtime: LeadService | None = None

    def get_runtime() -> LeadService:
        nonlocal runtime
        with runtime_lock:
            if runtime is None:
                runtime = LeadService(app_settings)
            return runtime

    def process_safely(agency_id: UUID, lead_id: UUID) -> None:
        try:
            if processor is not None:
                processor(agency_id, lead_id)
            else:
                get_runtime().process(agency_id, lead_id)
        except Exception as error:
            _log_processing_failure("Background lead processing failed", error)

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        yield
        if runtime is not None:
            await run_in_threadpool(runtime.close)

    application = FastAPI(title="Real Estate Lead AI Service", lifespan=lifespan)

    @application.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @application.post("/webhooks/supabase/leads")
    async def process_supabase_lead(
        request: Request,
        background_tasks: BackgroundTasks,
        x_webhook_secret: str | None = Header(default=None),
    ) -> JSONResponse:
        if app_settings.webhook_shared_secret is None:
            raise HTTPException(
                status_code=503,
                detail="Webhook shared secret is not configured.",
            )
        if not _webhook_secret_matches(
            app_settings.webhook_shared_secret, x_webhook_secret
        ):
            raise HTTPException(status_code=401, detail="Invalid webhook secret.")

        try:
            payload = await request.json()
        except (json.JSONDecodeError, UnicodeDecodeError):
            raise HTTPException(status_code=400, detail="Invalid JSON body.") from None
        try:
            event = DatabaseWebhookEvent.model_validate(payload)
        except ValidationError as error:
            raise HTTPException(status_code=422, detail="Invalid lead webhook event.") from error

        agency_id = event.record.agency_id
        lead_id = event.record.id
        background_tasks.add_task(process_safely, agency_id, lead_id)
        return JSONResponse(
            status_code=202,
            content={"status": "accepted"},
        )

    return application


@lru_cache(maxsize=1)
def get_app() -> FastAPI:
    return create_app()


app = get_app()
