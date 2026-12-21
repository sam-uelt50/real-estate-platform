import unicodedata
from uuid import UUID

from pydantic import SecretStr

from app.agency_config import AgencyConfig
from app.config import Settings
from app.schemas import (
    ExtractedLeadFields,
    LeadQualification,
    LeadRecord,
    ViewingRequestRecord,
)
from app.telegram import (
    format_agent_alert,
    send_agent_alert,
    send_manual_review_alert,
    send_model_unavailable_alert,
)


def test_agent_alert_includes_all_lead_and_viewing_fields():
    lead = LeadRecord(
        id=UUID("11111111-1111-4111-8111-111111111111"),
        agency_id=UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"),
        property_id=UUID("22222222-2222-4222-8222-222222222222"),
        name="A Customer",
        email="customer@example.test",
        phone="+15550100000",
        message="Interested in viewing this home.",
    )
    extracted = ExtractedLeadFields(budget=425000, area="Bayside")
    qualification = LeadQualification(
        score=74,
        summary="LLM internal summary",
    )

    message = format_agent_alert(
        AgencyConfig(),
        lead,
        extracted,
        qualification,
        "https://agency.example/properties/glass-pavilion",
        "Glass Pavilion",
        ViewingRequestRecord(
            requested_for="2026-12-20",
            preferred_time="Afternoon",
        ),
    )

    assert message == (
        "New lead: A Customer\n"
        "Email: customer@example.test\n"
        "Phone: +15550100000\n"
        "Property: Glass Pavilion\n"
        "Preferred viewing date: 2026-12-20\n"
        "Preferred viewing time: Afternoon\n"
        "Budget: 425,000\n"
        "Area: Bayside\n"
        "Score: 74/100\n"
        "Link: https://agency.example/properties/glass-pavilion\n"
        "Customer message (written by the customer, not verified):\n"
        "Interested in viewing this home."
    )
    assert "LLM internal summary" not in message


def test_agent_alert_shows_not_provided_for_missing_fields():
    lead = LeadRecord.model_construct(
        id=UUID("11111111-1111-4111-8111-111111111111"),
        agency_id=UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"),
        property_id=None,
        name="",
        email="",
        phone="",
        message="",
    )
    message = format_agent_alert(
        AgencyConfig(),
        lead,
        ExtractedLeadFields(budget=None, area=None, location=None),
        LeadQualification(score=50, summary="Private summary"),
        "https://agency.example/dashboard",
        None,
        None,
    )

    assert "New lead: Not provided" in message
    assert "Email: Not provided" in message
    assert "Phone: Not provided" in message
    assert "Property: Not provided" in message
    assert "Preferred viewing date: Not provided" in message
    assert "Preferred viewing time: Not provided" in message
    assert "Budget: Not provided" in message
    assert "Area: Not provided" in message
    assert (
        "Customer message (written by the customer, not verified):\nNot provided"
        in message
    )


def test_alert_sanitizes_customer_text_and_disables_link_previews(monkeypatch):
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
        name="<b>*[Lead]_</b>\x00\n\u200b",
        email="customer@example.test",
        phone="+15550100000",
        message="See https://customer.test\n<b>**hello**</b>\u200b\u202e",
    )

    send_agent_alert(
        settings=Settings(
            telegram_bot_token=SecretStr("t" * 40),
            telegram_chat_id="test-chat",
            public_app_url="https://app.example/",
        ),
        agency_config=AgencyConfig(public_url="https://public.example"),
        lead=lead,
        extracted=ExtractedLeadFields(budget=None, area="North", location=None),
        qualification=LeadQualification(score=50, summary="Private summary"),
        property_title="Public property",
        viewing_request=None,
    )

    payload = captured["payload"]
    message = payload["text"]
    assert set(payload) == {"chat_id", "text", "disable_web_page_preview"}
    assert payload["chat_id"] == "test-chat"
    assert payload["disable_web_page_preview"] is True
    assert "parse_mode" not in payload
    assert "Link: https://app.example/dashboard#leads" in message
    assert "New lead: <b>*[Lead]_</b>" in message
    assert "https[:]//customer.test" in message
    assert "<b>**hello**</b>" in message
    customer_name = message.split("New lead: ", maxsplit=1)[1].split(
        "\n", maxsplit=1
    )[0]
    customer_message = message.split(
        "Customer message (written by the customer, not verified):\n", maxsplit=1
    )[1]
    assert all(
        unicodedata.category(char) not in {"Cc", "Cf"}
        for char in customer_name + customer_message
    )
    assert "Private summary" not in message
    assert "public-property" not in message


def test_agent_alert_caps_customer_fields_and_whole_alert():
    lead = LeadRecord.model_construct(
        id=UUID("11111111-1111-4111-8111-111111111111"),
        agency_id=UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"),
        property_id=None,
        name="N" * 150,
        email="e" * 200,
        phone="1" * 60,
        message="M" * 10000,
    )
    message = format_agent_alert(
        AgencyConfig(),
        lead,
        ExtractedLeadFields(budget=None, area=None, location=None),
        LeadQualification(score=50, summary="Private summary"),
        "https://agency.example/dashboard",
        None,
        None,
    )

    customer_message = message.split(
        "Customer message (written by the customer, not verified):\n", maxsplit=1
    )[1]
    alert_lines = message.splitlines()
    assert len(alert_lines[0].removeprefix("New lead: ")) == 100
    assert len(alert_lines[1].removeprefix("Email: ")) == 120
    assert len(alert_lines[2].removeprefix("Phone: ")) == 40
    assert len(customer_message) == 500
    assert len(message) <= 3500
    assert "Private summary" not in message


def test_manual_review_alert_sends_only_a_fixed_plain_text_note(monkeypatch):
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
    send_manual_review_alert(
        settings=Settings(
            telegram_bot_token=SecretStr("t" * 40),
            telegram_chat_id="test-chat",
        )
    )

    payload = captured["payload"]
    assert set(payload) == {"chat_id", "text", "disable_web_page_preview"}
    assert payload["text"] == "A lead needs manual review."
    assert payload["disable_web_page_preview"] is True
    assert "parse_mode" not in payload


def test_model_unavailable_alert_contains_only_waiting_count(monkeypatch):
    captured = {}

    class FakeResponse:
        def raise_for_status(self):
            pass

        def json(self):
            return {"ok": True}

    def fake_post(url, *, json, timeout):
        captured["payload"] = json
        return FakeResponse()

    monkeypatch.setattr("app.telegram.httpx.post", fake_post)
    send_model_unavailable_alert(
        settings=Settings(
            telegram_bot_token=SecretStr("t" * 40),
            telegram_chat_id="test-chat",
        ),
        waiting_count=7,
    )

    payload = captured["payload"]
    assert set(payload) == {"chat_id", "text", "disable_web_page_preview"}
    assert payload["text"] == (
        "7 lead(s) are waiting because the AI model is unavailable."
    )
    assert payload["disable_web_page_preview"] is True
    assert "parse_mode" not in payload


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
