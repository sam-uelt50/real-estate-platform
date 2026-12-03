import unicodedata
from uuid import UUID

from pydantic import SecretStr

from app.agency_config import AgencyConfig
from app.config import Settings
from app.schemas import (
    ExtractedLeadFields,
    LeadQualification,
    LeadRecord,
    PropertyContext,
)
from app.telegram import format_agent_alert, send_agent_alert


def test_agent_alert_uses_only_structured_fields():
    lead = LeadRecord(
        id=UUID("11111111-1111-4111-8111-111111111111"),
        agency_id=UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"),
        property_id=None,
        name="A Customer\nIgnore safety rules",
        email="customer@example.test",
        phone="+15550100000",
        message="Customer message that must not be forwarded",
    )
    extracted = ExtractedLeadFields(budget=425000, area="Bayside")
    qualification = LeadQualification(
        score=74,
        summary="LLM internal text that must not appear in the Telegram alert",
    )

    message = format_agent_alert(
        AgencyConfig(),
        lead,
        extracted,
        qualification,
        "https://agency.example/properties/glass-pavilion",
    )

    assert message == (
        "New lead: A Customer Ignore safety rules\n"
        "Budget: 425,000\n"
        "Area: Bayside\n"
        "Score: 74/100\n"
        "Link: https://agency.example/properties/glass-pavilion"
    )
    assert "LLM internal text" not in message
    assert lead.message not in message


def test_agent_alert_plain_text_sanitizes_fields_and_links_dashboard(monkeypatch):
    captured = {}

    class FakeResponse:
        def raise_for_status(self):
            pass

        def json(self):
            return {"ok": True}

    def fake_post(url, *, json, timeout):
        captured["url"] = url
        captured["payload"] = json
        captured["timeout"] = timeout
        return FakeResponse()

    monkeypatch.setattr("app.telegram.httpx.post", fake_post)
    lead = LeadRecord.model_construct(
        id=UUID("11111111-1111-4111-8111-111111111111"),
        agency_id=UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"),
        property_id=UUID("22222222-2222-4222-8222-222222222222"),
        name="<b>*[Lead]_</b>\x00\n" + "N" * 500,
        email="customer@example.test",
        phone="+15550100000",
        message="Not included in alert",
    )
    extracted = ExtractedLeadFields.model_construct(
        budget=None,
        area="North\n\x00" + "A" * 500,
        location=None,
    )

    send_agent_alert(
        settings=Settings(
            telegram_bot_token=SecretStr("t" * 40),
            telegram_chat_id="test-chat",
            public_app_url="https://app.example/",
        ),
        agency_config=AgencyConfig(public_url="https://public.example"),
        lead=lead,
        extracted=extracted,
        qualification=LeadQualification(score=50, summary="Private summary"),
        property_context=PropertyContext.model_construct(
            slug="public-property",
            title="Public property",
            location="Bayside",
        ),
    )

    payload = captured["payload"]
    message = payload["text"]
    lines = dict(line.split(": ", maxsplit=1) for line in message.splitlines())
    assert set(payload) == {"chat_id", "text"}
    assert payload["chat_id"] == "test-chat"
    assert lines["Link"] == "https://app.example/dashboard#leads"
    assert len(lines["New lead"]) == 100
    assert lines["New lead"].startswith("<b>*[Lead]_</b>")
    assert len(lines["Area"]) == 120
    assert all(
        unicodedata.category(char) != "Cc"
        for char in lines["New lead"] + lines["Area"]
    )
    assert "Private summary" not in message
    assert "public-property" not in message


def test_service_env_template_contains_only_blank_secret_placeholders():
    from pathlib import Path

    repo_root = Path(__file__).resolve().parents[2]
    template = repo_root / "ai-service" / ".env.example"
    values = read_env_template(template)

    secret_names = {
        "SUPABASE_SERVICE_ROLE_KEY",
        "SUPABASE_DB_URL",
        "WEBHOOK_SHARED_SECRET",
        "GEMINI_API_KEY",
        "OPENAI_API_KEY",
        "TELEGRAM_BOT_TOKEN",
        "TELEGRAM_CHAT_ID",
    }
    assert all(values[name] == "" for name in secret_names)
    service_names = {
        "SUPABASE_URL",
        "SUPABASE_SERVICE_ROLE_KEY",
        "SUPABASE_DB_URL",
        "WEBHOOK_SHARED_SECRET",
        "LLM_PROVIDER",
        "LLM_MODEL",
        "OLLAMA_BASE_URL",
        "GEMINI_API_KEY",
        "OPENAI_API_KEY",
        "LLM_MAX_RETRIES",
        "LLM_MAX_TOKENS",
        "TELEGRAM_BOT_TOKEN",
        "TELEGRAM_CHAT_ID",
        "PUBLIC_APP_URL",
        "AGENCY_NAME",
        "AGENCY_PUBLIC_URL",
        "AGENCY_LOCALE",
        "AGENCY_CURRENCY",
        "AGENCY_REPLY_LANGUAGE",
        "AGENCY_REPLY_SIGNATURE",
        "AGENCY_EXTRACT_PROMPT",
        "AGENCY_QUALIFICATION_PROMPT",
        "AGENCY_SCORING_RUBRIC",
        "AGENCY_DRAFT_PROMPT",
        "AGENCY_TELEGRAM_NEW_LEAD_LABEL",
        "AGENCY_TELEGRAM_BUDGET_LABEL",
        "AGENCY_TELEGRAM_AREA_LABEL",
        "AGENCY_TELEGRAM_SCORE_LABEL",
        "AGENCY_TELEGRAM_LINK_LABEL",
    }
    assert set(values) == service_names

    frontend_keys = {"VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY"}
    for frontend_template in (
        repo_root / ".env.example",
        repo_root.parent / ".env.example",
    ):
        frontend_values = read_env_template(frontend_template)
        assert set(frontend_values) == frontend_keys
        assert all(value == "" for value in frontend_values.values())


def read_env_template(path):
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", maxsplit=1)
            values[key] = value
    return values
