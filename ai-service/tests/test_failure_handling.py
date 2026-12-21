import logging
from uuid import UUID

import pytest
from pydantic import SecretStr, ValidationError

from app.agency_config import AgencyConfig
from app.config import Settings
from app.graph import LeadStepFailure
from app.llm import build_chat_model
from app.main import LeadService
from app.schemas import LeadQualification


AGENCY_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
LEAD_ID = "11111111-1111-4111-8111-111111111111"


class FakeRepository:
    def __init__(self):
        self.saved = []
        self.pending_ids = {}

    def save_result(self, **kwargs):
        self.saved.append(kwargs)

    def get_pending_lead_ids(self, agency_id, *, include_manual_review=False):
        return self.pending_ids.get(agency_id, [])


def test_exhausted_model_failure_saves_fallback_and_logs_no_input(
    monkeypatch, caplog
):
    repository = FakeRepository()
    service = object.__new__(LeadService)
    service.settings = Settings(llm_provider="ollama", llm_model="test-model")
    service.agency_config = AgencyConfig()
    service.repository = repository
    service.checkpointer = object()
    sent_alerts = []

    def fail_processing(**kwargs):
        try:
            LeadQualification.model_validate(
                {"score": 101, "summary": "DO_NOT_LOG_CUSTOMER_CONTENT"}
            )
        except ValidationError as error:
            raise LeadStepFailure("qualify", error) from error

    monkeypatch.setattr("app.main.process_lead", fail_processing)
    monkeypatch.setattr(
        "app.main.send_manual_review_alert",
        lambda *, settings: sent_alerts.append(settings),
    )
    caplog.set_level(logging.ERROR)

    outcome = service.process(AGENCY_ID, LEAD_ID)

    assert outcome.result == "draft_saved"
    assert len(repository.saved) == 1
    fallback = repository.saved[0]
    assert fallback["qualification"].score == 0
    assert fallback["needs_manual_review"] is True
    assert "member of our team will review" in fallback["draft_reply"]
    assert sent_alerts == [service.settings]
    assert "step=qualify,error_type=ValidationError" in caplog.text
    assert "score:less_than_equal" in caplog.text
    assert "DO_NOT_LOG_CUSTOMER_CONTENT" not in caplog.text


def test_temporary_failure_skips_fallback_and_rate_limits_count_alerts(monkeypatch):
    repository = FakeRepository()
    agency_a = UUID(AGENCY_ID)
    agency_b = UUID("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")
    lead_a = UUID(LEAD_ID)
    lead_b = UUID("22222222-2222-4222-8222-222222222222")
    repository.pending_ids[agency_a] = [
        lead_a,
        UUID("33333333-3333-4333-8333-333333333333"),
        UUID("44444444-4444-4444-8444-444444444444"),
    ]
    repository.pending_ids[agency_b] = [lead_b]
    service = object.__new__(LeadService)
    service.settings = Settings(llm_provider="ollama", llm_model="test-model")
    service.agency_config = AgencyConfig()
    service.repository = repository
    service.checkpointer = object()
    alerts = []
    now = [100.0]

    def fail_temporarily(**kwargs):
        cause = TimeoutError("temporary")
        raise LeadStepFailure("extract", cause) from cause

    monkeypatch.setattr("app.main.process_lead", fail_temporarily)
    monkeypatch.setattr(
        "app.main.send_model_unavailable_alert",
        lambda *, settings, waiting_count: alerts.append(waiting_count),
    )
    monkeypatch.setattr("app.main.time.monotonic", lambda: now[0])
    monkeypatch.setattr("app.main._last_model_unavailable_alert", {})

    for agency_id, lead_id in (
        (agency_a, lead_a),
        (agency_a, UUID("33333333-3333-4333-8333-333333333333")),
        (agency_b, lead_b),
    ):
        with pytest.raises(LeadStepFailure):
            service.process(agency_id, lead_id)

    assert repository.saved == []
    assert alerts == [3, 1]

    now[0] += 901
    with pytest.raises(LeadStepFailure):
        service.process(agency_a, lead_a)

    assert alerts == [3, 1, 3]


def test_google_provider_retry_logs_are_suppressed(monkeypatch):
    provider_logger = logging.getLogger("langchain_google_genai.chat_models")
    previous_level = provider_logger.level
    try:
        monkeypatch.setattr(
            "app.llm.ChatGoogleGenerativeAI", lambda **kwargs: object()
        )

        build_chat_model(
            Settings(
                llm_provider="gemini",
                gemini_api_key=SecretStr("test-key"),
            )
        )

        assert provider_logger.level == logging.CRITICAL + 1
    finally:
        provider_logger.setLevel(previous_level)
