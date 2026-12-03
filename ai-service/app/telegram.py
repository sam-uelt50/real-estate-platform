import unicodedata

import httpx

from app.config import Settings
from app.schemas import ExtractedLeadFields, LeadQualification, LeadRecord, PropertyContext
from app.agency_config import AgencyConfig


class TelegramDeliveryError(Exception):
    pass


def _single_line(value: str, max_length: int) -> str:
    normalized = []
    for char in value:
        if unicodedata.category(char) == "Cc":
            if char.isspace():
                normalized.append(" ")
            continue
        normalized.append(char)
    return " ".join("".join(normalized).split())[:max_length]


def _dashboard_leads_url(settings: Settings, agency_config: AgencyConfig) -> str:
    base_url = settings.public_app_url or agency_config.public_url
    return f"{base_url.rstrip('/')}/dashboard#leads"


def format_agent_alert(
    agency_config: AgencyConfig,
    lead: LeadRecord,
    extracted: ExtractedLeadFields,
    qualification: LeadQualification,
    link: str,
) -> str:
    budget = f"{extracted.budget:,}" if extracted.budget is not None else "Not provided"
    area = _single_line(extracted.area or extracted.location or "Not provided", 120)
    name = _single_line(lead.name, 100)
    safe_link = _single_line(link, 500)
    return (
        f"{agency_config.telegram_new_lead_label}: {name}\n"
        f"{agency_config.telegram_budget_label}: {budget}\n"
        f"{agency_config.telegram_area_label}: {area}\n"
        f"{agency_config.telegram_score_label}: {qualification.score}/100\n"
        f"{agency_config.telegram_link_label}: {safe_link}"
    )


def send_agent_alert(
    *,
    settings: Settings,
    agency_config: AgencyConfig,
    lead: LeadRecord,
    extracted: ExtractedLeadFields,
    qualification: LeadQualification,
    property_context: PropertyContext | None,
) -> None:
    if (
        settings.telegram_bot_token is None
        or not settings.telegram_bot_token.get_secret_value()
        or not settings.telegram_chat_id
    ):
        raise TelegramDeliveryError("Telegram agent alert is not configured.")

    message = format_agent_alert(
        agency_config,
        lead,
        extracted,
        qualification,
        _dashboard_leads_url(settings, agency_config),
    )
    token = settings.telegram_bot_token.get_secret_value()
    try:
        response = httpx.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": settings.telegram_chat_id, "text": message},
            timeout=10,
        )
        response.raise_for_status()
    except httpx.HTTPError:
        raise TelegramDeliveryError("Telegram agent alert delivery failed.") from None

    result = response.json()
    if result.get("ok") is not True:
        raise TelegramDeliveryError("Telegram agent alert delivery failed.")
