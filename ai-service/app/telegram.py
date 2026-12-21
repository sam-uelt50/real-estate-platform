import unicodedata

import httpx

from app.config import Settings
from app.agency_config import AgencyConfig
from app.schemas import (
    ExtractedLeadFields,
    LeadQualification,
    LeadRecord,
    ViewingRequestRecord,
)


class TelegramDeliveryError(Exception):
    pass


def _single_line(
    value: str | None, max_length: int, *, defang_urls: bool = True
) -> str:
    if value is None:
        return "Not provided"
    normalized = []
    for char in value:
        if unicodedata.category(char) in {"Cc", "Cf"}:
            if char.isspace():
                normalized.append(" ")
            continue
        normalized.append(char)
    text = " ".join("".join(normalized).split())
    if defang_urls:
        text = text.replace("://", "[:]//")
    return text[:max_length] or "Not provided"


def _dashboard_leads_url(settings: Settings, agency_config: AgencyConfig) -> str:
    base_url = settings.public_app_url or agency_config.public_url
    return f"{base_url.rstrip('/')}/dashboard#leads"


def format_agent_alert(
    agency_config: AgencyConfig,
    lead: LeadRecord,
    extracted: ExtractedLeadFields,
    qualification: LeadQualification,
    link: str,
    property_title: str | None,
    viewing_request: ViewingRequestRecord | None,
) -> str:
    budget = f"{extracted.budget:,}" if extracted.budget is not None else "Not provided"
    area = _single_line(extracted.area or extracted.location or "Not provided", 120)
    name = _single_line(lead.name, 100)
    email = _single_line(lead.email, 120)
    phone = _single_line(lead.phone, 40)
    customer_message = _single_line(lead.message, 500)
    property_title = _single_line(property_title, 500)
    viewing_date = _single_line(
        viewing_request.requested_for.isoformat()
        if viewing_request is not None
        else None,
        40,
    )
    viewing_time = _single_line(
        viewing_request.preferred_time if viewing_request is not None else None, 40
    )
    safe_link = _single_line(link, 500, defang_urls=False)
    message = (
        f"{agency_config.telegram_new_lead_label}: {name}\n"
        f"Email: {email}\n"
        f"Phone: {phone}\n"
        f"Property: {property_title}\n"
        f"Preferred viewing date: {viewing_date}\n"
        f"Preferred viewing time: {viewing_time}\n"
        f"{agency_config.telegram_budget_label}: {budget}\n"
        f"{agency_config.telegram_area_label}: {area}\n"
        f"{agency_config.telegram_score_label}: {qualification.score}/100\n"
        f"{agency_config.telegram_link_label}: {safe_link}\n"
        "Customer message (written by the customer, not verified):\n"
        f"{customer_message}"
    )
    return message[:3500]


def send_agent_alert(
    *,
    settings: Settings,
    agency_config: AgencyConfig,
    lead: LeadRecord,
    extracted: ExtractedLeadFields,
    qualification: LeadQualification,
    property_title: str | None,
    viewing_request: ViewingRequestRecord | None,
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
        property_title,
        viewing_request,
    )
    token = settings.telegram_bot_token.get_secret_value()
    try:
        response = httpx.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={
                "chat_id": settings.telegram_chat_id,
                "text": message,
                "disable_web_page_preview": True,
            },
            timeout=10,
        )
        response.raise_for_status()
    except httpx.HTTPError:
        raise TelegramDeliveryError("Telegram agent alert delivery failed.") from None

    result = response.json()
    if result.get("ok") is not True:
        raise TelegramDeliveryError("Telegram agent alert delivery failed.")


def send_manual_review_alert(*, settings: Settings) -> None:
    if (
        settings.telegram_bot_token is None
        or not settings.telegram_bot_token.get_secret_value()
        or not settings.telegram_chat_id
    ):
        raise TelegramDeliveryError("Telegram manual review alert is not configured.")

    token = settings.telegram_bot_token.get_secret_value()
    try:
        response = httpx.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={
                "chat_id": settings.telegram_chat_id,
                "text": "A lead needs manual review.",
                "disable_web_page_preview": True,
            },
            timeout=10,
        )
        response.raise_for_status()
    except httpx.HTTPError:
        raise TelegramDeliveryError(
            "Telegram manual review alert delivery failed."
        ) from None

    result = response.json()
    if result.get("ok") is not True:
        raise TelegramDeliveryError("Telegram manual review alert delivery failed.")


def send_model_unavailable_alert(
    *, settings: Settings, waiting_count: int
) -> None:
    if (
        settings.telegram_bot_token is None
        or not settings.telegram_bot_token.get_secret_value()
        or not settings.telegram_chat_id
    ):
        raise TelegramDeliveryError(
            "Telegram model availability alert is not configured."
        )

    token = settings.telegram_bot_token.get_secret_value()
    try:
        response = httpx.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={
                "chat_id": settings.telegram_chat_id,
                "text": (
                    f"{waiting_count} lead(s) are waiting because the AI model "
                    "is unavailable."
                ),
                "disable_web_page_preview": True,
            },
            timeout=10,
        )
        response.raise_for_status()
    except httpx.HTTPError:
        raise TelegramDeliveryError(
            "Telegram model availability alert delivery failed."
        ) from None

    result = response.json()
    if result.get("ok") is not True:
        raise TelegramDeliveryError(
            "Telegram model availability alert delivery failed."
        )
