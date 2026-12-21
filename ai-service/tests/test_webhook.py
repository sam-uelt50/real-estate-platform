from uuid import UUID

from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.config import Settings
from app.main import create_app
from app.schemas import ProcessingOutcome


AGENCY_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
LEAD_ID = UUID("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")
SECRET = "s" * 40


def valid_event() -> dict:
    return {
        "type": "INSERT",
        "table": "leads",
        "schema": "public",
        "record": {"id": str(LEAD_ID), "agency_id": str(AGENCY_ID)},
    }


def test_webhook_rejects_missing_or_invalid_secret_before_body_processing():
    app = create_app(
        Settings(webhook_shared_secret=SecretStr(SECRET)),
        processor=lambda agency_id, lead_id: ProcessingOutcome(
            agency_id=agency_id, lead_id=lead_id, result="draft_saved"
        ),
    )
    client = TestClient(app)

    missing = client.post("/webhooks/supabase/leads", content="not json")
    invalid = client.post(
        "/webhooks/supabase/leads",
        json=valid_event(),
        headers={"X-Webhook-Secret": "wrong"},
    )

    assert missing.status_code == 401
    assert invalid.status_code == 401


def test_webhook_rejects_requests_when_service_secret_is_not_configured():
    app = create_app(
        Settings(webhook_shared_secret=None),
        processor=lambda agency_id, lead_id: ProcessingOutcome(
            agency_id=agency_id, lead_id=lead_id, result="draft_saved"
        ),
    )

    response = TestClient(app).post(
        "/webhooks/supabase/leads",
        json=valid_event(),
        headers={"X-Webhook-Secret": SECRET},
    )

    assert response.status_code == 503


def test_webhook_accepts_valid_secret_and_event():
    processed = []

    app = create_app(
        Settings(webhook_shared_secret=SecretStr(SECRET)),
        processor=lambda agency_id, lead_id: processed.append((agency_id, lead_id))
        or ProcessingOutcome(
            agency_id=agency_id, lead_id=lead_id, result="draft_saved"
        ),
    )

    response = TestClient(app).post(
        "/webhooks/supabase/leads",
        json=valid_event(),
        headers={"X-Webhook-Secret": SECRET},
    )

    assert response.status_code == 202
    assert response.json() == {"status": "accepted"}
    assert processed == [(AGENCY_ID, LEAD_ID)]


def test_repeated_webhook_is_accepted_and_background_failure_is_logged(caplog):
    def fail_processing(agency_id, lead_id):
        raise RuntimeError("private lead row content")

    app = create_app(
        Settings(webhook_shared_secret=SecretStr(SECRET)),
        processor=fail_processing,
    )
    client = TestClient(app)

    responses = [
        client.post(
            "/webhooks/supabase/leads",
            json=valid_event(),
            headers={"X-Webhook-Secret": SECRET},
        )
        for _ in range(2)
    ]

    assert [response.status_code for response in responses] == [202, 202]
    assert (
        "Background lead processing failed "
        "(step=extract,error_type=RuntimeError,pydantic_errors=none)."
    ) in caplog.text
    assert "private lead row content" not in caplog.text


def test_health_route_returns_ok_without_database_configuration():
    app = create_app(
        Settings(webhook_shared_secret=SecretStr(SECRET)),
        processor=lambda agency_id, lead_id: ProcessingOutcome(
            agency_id=agency_id, lead_id=lead_id, result="draft_saved"
        ),
    )

    response = TestClient(app).get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
