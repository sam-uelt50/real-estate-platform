import hmac
import json
import logging
import threading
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
from app.repository import (
    LeadRepository,
    create_supabase_client,
)
from app.schemas import DatabaseWebhookEvent, ProcessingOutcome
from app.graph import process_lead
from app.telegram import send_agent_alert


logger = logging.getLogger(__name__)

LeadProcessor = Callable[[UUID, UUID], ProcessingOutcome]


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
        lead, extracted, qualification, draft_reply, property_context = process_lead(
            agency_id=agency_id,
            lead_id=lead_id,
            settings=self.settings,
            agency_config=self.agency_config,
            repository=self.repository,
            checkpointer=self.checkpointer,
        )
        if not draft_reply:
            raise RuntimeError("The reply draft is empty.")
        send_agent_alert(
            settings=self.settings,
            agency_config=self.agency_config,
            lead=lead,
            extracted=extracted,
            qualification=qualification,
            property_context=property_context,
        )
        return ProcessingOutcome(
            agency_id=agency_id,
            lead_id=lead_id,
            result="draft_saved",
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


def process_pending_leads(service: LeadService, agency_id: UUID) -> int:
    processed = 0
    for lead_id in service.repository.get_pending_lead_ids(agency_id):
        try:
            service.process(agency_id, lead_id)
        except Exception as error:
            logger.error(
                "Catch-up lead processing failed (error_type=%s).",
                type(error).__name__,
            )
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
            logger.error(
                "Background lead processing failed (error_type=%s).",
                type(error).__name__,
            )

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
