import logging
import re
import traceback
from pathlib import Path
from typing import Any
from urllib.parse import urlparse
from uuid import NAMESPACE_URL, UUID, uuid5

from dotenv import dotenv_values
from pydantic import SecretStr
from psycopg_pool import ConnectionPool
from supabase import create_client

from app.agency_config import AgencyConfig
from app.checkpointer import TenantCheckpointSaver
from app.config import Settings
from app.graph import process_lead
from app.repository import LeadRepository


DEV_PROJECT_REF = "faomisnldjxannqydyzo"
FAKE_LEAD_ID = uuid5(
    NAMESPACE_URL, "real-estate-dev/test-agency-a/fake-lead-pipeline"
)
FAKE_LEAD = {
    "id": str(FAKE_LEAD_ID),
    "name": "Test Lead",
    "email": "test@example.com",
    "phone": "+1 555 010 0199",
    "message": "Looking for a demo home in Bayside around $500,000.",
    "property_id": None,
}


class _DiagnosticTable:
    _OPERATIONS = {"delete", "insert", "select", "update", "upsert"}

    def __init__(self, table: str, builder: Any, redactions: list[str]):
        self._table = table
        self._builder = builder
        self._redactions = redactions
        self._operation = "unknown"

    def __getattr__(self, name: str):
        method = getattr(self._builder, name)
        if name == "execute":
            def execute(*args, **kwargs):
                return method(*args, **kwargs)

            return execute

        if not callable(method):
            return method

        def apply(*args, **kwargs):
            result = method(*args, **kwargs)
            if callable(getattr(result, "execute", None)):
                self._builder = result
                if name in self._OPERATIONS:
                    self._operation = name
                return self
            return result

        return apply


class _DiagnosticClient:
    def __init__(self, client: Any, redactions: list[str]):
        self._client = client
        self._redactions = redactions

    def table(self, name: str) -> _DiagnosticTable:
        return _DiagnosticTable(
            name, self._client.table(name), self._redactions
        )


def _redact(message: str, values: list[str]) -> str:
    for value in values:
        if value and value in message:
            if len(value) < 4:
                return "[REDACTED]"
            message = message.replace(value, "[REDACTED]")
    message = re.sub(r"https?://[^\s\"'<>]+", "[REDACTED_URL]", message)
    message = re.sub(
        r"(?i)\b(authorization|apikey|api[_-]?key|key|secret|token|"
        r"x-[\w-]*(?:secret|token))"
        r"\s*[:=]\s*[^\s,;]+",
        r"\1=[REDACTED]",
        message,
    )
    message = re.sub(r"(?i)\bbearer\s+\S+", "Bearer [REDACTED]", message)
    message = re.sub(
        r"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b",
        "[REDACTED_TOKEN]",
        message,
    )
    message = re.sub(
        r"\b(?:sk[-_]|rk[-_]|pk[-_]|AIza|ya29\.|gh[pousr]_|xox[baprs]-|"
        r"sbp_|sb_secret_|sb_publishable_)"
        r"[A-Za-z0-9_-]{8,}\b",
        "[REDACTED_TOKEN]",
        message,
    )
    return message


def _redaction_values(*configs: Any) -> list[str]:
    values = [
        value
        for value in dotenv_values(".env").values()
        if isinstance(value, str) and len(value) >= 4
    ]
    for config in configs:
        for field_name in type(config).model_fields:
            value = getattr(config, field_name)
            if isinstance(value, SecretStr):
                value = value.get_secret_value()
            elif value is not None and not isinstance(value, str):
                value = str(value)
            if isinstance(value, str) and len(value) >= 4:
                values.append(value)
    return sorted(set(values), key=len, reverse=True)


def _report_failure(error: Exception, redactions: list[str]) -> None:
    message = getattr(error, "message", None)
    if not isinstance(message, str) or not message:
        message = str(error)
    print(f"Exception message: {_redact(message, redactions)}")
    for frame, line_number in traceback.walk_tb(error.__traceback__):
        print(f"Frame: {Path(frame.f_code.co_filename).name}:{line_number}")


def _validate_dev_settings(settings: Settings) -> str:
    if not settings.supabase_url:
        raise RuntimeError("Supabase URL is missing.")
    if urlparse(settings.supabase_url).hostname != f"{DEV_PROJECT_REF}.supabase.co":
        raise RuntimeError("Supabase URL is not the approved dev project.")
    if settings.supabase_service_role_key is None:
        raise RuntimeError("Supabase service key is missing.")
    if settings.supabase_db_url is None:
        raise RuntimeError("Supabase database URL is missing.")

    database_url = settings.supabase_db_url.get_secret_value()
    if DEV_PROJECT_REF not in database_url:
        raise RuntimeError("Database URL is not the approved dev project.")
    return database_url


def _get_test_agency_id(client: _DiagnosticClient) -> UUID:
    response = (
        client.table("agencies")
        .select("id")
        .eq("name", "Test Agency A")
        .limit(2)
        .execute()
    )
    if not response.data or len(response.data) != 1:
        raise RuntimeError("Expected exactly one dev test agency.")
    agency_id = UUID(response.data[0]["id"])

    deployment = (
        client.table("deployment_settings")
        .select("agency_id")
        .eq("agency_id", str(agency_id))
        .eq("singleton", True)
        .maybe_single()
        .execute()
    )
    if deployment is None or not deployment.data:
        raise RuntimeError("Test Agency A is not the active deployment agency.")
    return agency_id


def _ensure_fake_lead(client: _DiagnosticClient, agency_id: UUID) -> None:
    row = {**FAKE_LEAD, "agency_id": str(agency_id)}
    response = (
        client.table("leads")
        .select("id,agency_id,name,email,phone,message,property_id")
        .eq("id", str(FAKE_LEAD_ID))
        .maybe_single()
        .execute()
    )
    if response is not None and response.data:
        if any(response.data.get(key) != value for key, value in row.items()):
            raise RuntimeError("Stable fake lead ID is already used by other data.")
        return
    client.table("leads").insert(row).execute()


def _tier(score: int) -> str:
    if score >= 70:
        return "High"
    if score >= 40:
        return "Medium"
    return "Low"


def main() -> int:
    logging.disable(logging.CRITICAL)
    pool = None
    redactions = _redaction_values()
    try:
        settings = Settings()
        agency_config = AgencyConfig()
        redactions = _redaction_values(settings, agency_config)
        database_url = _validate_dev_settings(settings)
        client = _DiagnosticClient(
            create_client(
                settings.supabase_url,
                settings.supabase_service_role_key.get_secret_value(),
            ),
            redactions,
        )
        agency_id = _get_test_agency_id(client)
        _ensure_fake_lead(client, agency_id)

        pool = ConnectionPool(
            conninfo=database_url,
            min_size=1,
            max_size=5,
            open=True,
        )
        _, _, qualification, _, _ = process_lead(
            agency_id=agency_id,
            lead_id=FAKE_LEAD_ID,
            settings=settings,
            agency_config=agency_config,
            repository=LeadRepository(client),
            checkpointer=TenantCheckpointSaver(pool),
        )
        rows = (
            client.table("lead_ai_results")
            .select("agency_id,lead_id,qualification_score,reply_status")
            .eq("lead_id", str(FAKE_LEAD_ID))
            .execute()
            .data
        )
        matching_rows = [
            row for row in rows if row.get("agency_id") == str(agency_id)
        ]
        if len(rows) != 1 or len(matching_rows) != 1:
            raise RuntimeError("AI result is missing or not agency-scoped.")

        result = matching_rows[0]
        print(f"Score: {qualification.score}")
        print(f"Tier: {_tier(qualification.score)}")
        print(f"Draft status: {result['reply_status']}")
        print("Exactly one AI result row for correct agency: yes")
        return 0
    except Exception as error:
        _report_failure(error, redactions)
        return 1
    finally:
        if pool is not None:
            pool.close()


if __name__ == "__main__":
    raise SystemExit(main())
