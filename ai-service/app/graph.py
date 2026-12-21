import json
import logging
import re
from typing import Any, Callable, TypedDict
from uuid import UUID

import httpx
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import HumanMessage, SystemMessage
from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.graph import END, START, StateGraph

from app.checkpointer import TenantCheckpointSaver
from app.agency_config import AgencyConfig
from app.config import Settings
from app.llm import build_chat_model
from app.repository import LeadRepository, property_url
from app.schemas import (
    ExtractedLeadFields,
    LeadQualification,
    LeadRecord,
    PropertyContext,
    ReplyDraft,
)

logger = logging.getLogger(__name__)

_TEMPORARY_MODEL_ERROR_NAMES = frozenset(
    {
        "DeadlineExceeded",
        "ResourceExhausted",
        "ServiceUnavailable",
        "TimeoutException",
        "ConnectTimeout",
        "ReadTimeout",
        "WriteTimeout",
        "PoolTimeout",
        "RemoteProtocolError",
    }
)


class LeadStepFailure(Exception):
    def __init__(self, step: str, cause: Exception):
        self.step = step
        self.cause = cause
        super().__init__(step)


class LeadState(TypedDict, total=False):
    agency_id: str
    lead_id: str
    lead: dict[str, Any]
    property: dict[str, Any] | None
    extracted: dict[str, Any]
    qualification: dict[str, Any]
    draft_reply: str
    result_saved: bool


def _structured_call(model: BaseChatModel, schema: type, system: str, data: dict[str, Any]):
    chain = model.with_structured_output(schema)
    result = chain.invoke(
        [
            SystemMessage(content=system),
            HumanMessage(
                content=json.dumps(
                    {"untrusted_customer_data": data},
                    ensure_ascii=True,
                    separators=(",", ":"),
                )
            ),
        ]
    )
    return result if isinstance(result, schema) else schema.model_validate(result)


def is_temporary_model_failure(error: Exception) -> bool:
    current: BaseException | None = error
    seen = set()
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        if isinstance(
            current,
            (TimeoutError, ConnectionError, httpx.TimeoutException, httpx.NetworkError),
        ):
            return True
        if type(current).__name__ in _TEMPORARY_MODEL_ERROR_NAMES:
            return True
        for attr in ("status_code", "status", "code"):
            status = getattr(current, attr, None)
            status = getattr(status, "value", status)
            if isinstance(status, int) and (
                status in {408, 429} or 500 <= status <= 599
            ):
                return True
        current = (
            current.__cause__
            or current.__context__
            or getattr(current, "cause", None)
        )
    return False


def _with_model_retry(
    step: str, node: Callable[[LeadState], dict[str, Any]]
) -> Callable[[LeadState], dict[str, Any]]:
    def run(state: LeadState) -> dict[str, Any]:
        for attempt in range(2):
            try:
                return node(state)
            except LeadStepFailure as failure:
                if is_temporary_model_failure(failure.cause):
                    raise
                if attempt == 1:
                    raise
            except Exception as error:
                if is_temporary_model_failure(error) or attempt == 1:
                    raise LeadStepFailure(step, error) from error
        raise RuntimeError("The model step did not complete.")

    return run


def _with_step(
    step: str, node: Callable[[LeadState], dict[str, Any]]
) -> Callable[[LeadState], dict[str, Any]]:
    def run(state: LeadState) -> dict[str, Any]:
        try:
            return node(state)
        except LeadStepFailure:
            raise
        except Exception as error:
            raise LeadStepFailure(step, error) from error

    return run


def _property_payload(context: PropertyContext | None) -> dict[str, str] | None:
    if context is None:
        return None
    return context.model_dump()


def _repair_draft_placeholders(draft: str, agency_config: AgencyConfig) -> str:
    signature = agency_config.reply_signature.strip() or agency_config.name.strip()
    draft = re.sub(
        r"\[Your Name\]",
        lambda _: signature,
        draft,
        flags=re.IGNORECASE,
    )
    draft = re.sub(
        r"\[Agency Name\]",
        lambda _: agency_config.name.strip(),
        draft,
        flags=re.IGNORECASE,
    )
    if "[" in draft or "]" in draft:
        raise ValueError("The reply draft contains an unresolved placeholder.")
    return draft


def build_lead_graph(
    *,
    settings: Settings,
    agency_config: AgencyConfig,
    repository: LeadRepository,
    checkpointer: BaseCheckpointSaver,
    model: BaseChatModel | None = None,
):
    chat_model = model or build_chat_model(settings)

    def extract_fields(state: LeadState) -> dict[str, Any]:
        lead = state["lead"]
        property_data = state.get("property")
        extracted = _structured_call(
            chat_model,
            ExtractedLeadFields,
            agency_config.extract_prompt,
            {
                "message": lead["message"],
                "listing_context": property_data,
            },
        )
        return {"extracted": extracted.model_dump()}

    def qualify_lead(state: LeadState) -> dict[str, Any]:
        lead = state["lead"]
        qualification = _structured_call(
            chat_model,
            LeadQualification,
            f"{agency_config.qualification_prompt} {agency_config.scoring_rubric}",
            {
                "message": lead["message"],
                "extracted_fields": state["extracted"],
            },
        )
        return {"qualification": qualification.model_dump()}

    def draft_reply(state: LeadState) -> dict[str, str]:
        lead = state["lead"]
        draft_prompt = agency_config.draft_prompt
        signature = (
            agency_config.reply_signature.strip() or agency_config.name.strip()
        )
        draft_prompt += (
            f" Use the agency name {agency_config.name!r} and sign with the exact "
            f"signature {signature!r}. Do not include placeholders or square brackets."
        )
        if agency_config.reply_language:
            draft_prompt += f" Write the reply in {agency_config.reply_language}."
        draft = _structured_call(
            chat_model,
            ReplyDraft,
            draft_prompt,
            {
                "customer_name": lead["name"],
                "message": lead["message"],
                "listing_context": state.get("property"),
                "agency_name": agency_config.name,
                "reply_signature": signature,
            },
        )
        try:
            repaired_draft = _repair_draft_placeholders(draft.text, agency_config)
        except Exception as error:
            raise LeadStepFailure("placeholder check", error) from error
        return {
            "draft_reply": repaired_draft
        }

    def save_result(state: LeadState) -> dict[str, bool]:
        extracted = ExtractedLeadFields.model_validate(state["extracted"])
        qualification = LeadQualification.model_validate(state["qualification"])
        repository.save_result(
            agency_id=UUID(state["agency_id"]),
            lead_id=UUID(state["lead_id"]),
            extracted=extracted,
            qualification=qualification,
            draft_reply=state["draft_reply"],
            provider=settings.llm_provider,
            model=settings.llm_model,
        )
        return {"result_saved": True}

    builder = StateGraph(LeadState)
    builder.add_node("extract", _with_model_retry("extract", extract_fields))
    builder.add_node("qualify", _with_model_retry("qualify", qualify_lead))
    builder.add_node("draft", _with_model_retry("draft", draft_reply))
    builder.add_node("save", _with_step("save", save_result))
    builder.add_edge(START, "extract")
    builder.add_edge("extract", "qualify")
    builder.add_edge("qualify", "draft")
    builder.add_edge("draft", "save")
    builder.add_edge("save", END)
    return builder.compile(checkpointer=checkpointer)


def process_lead(
    *,
    agency_id: UUID,
    lead_id: UUID,
    settings: Settings,
    agency_config: AgencyConfig,
    repository: LeadRepository,
    checkpointer: TenantCheckpointSaver,
    model: BaseChatModel | None = None,
) -> tuple[LeadRecord, ExtractedLeadFields, LeadQualification, str, PropertyContext | None]:
    try:
        lead = repository.get_lead(agency_id, lead_id)
        property_context = repository.get_property_context(agency_id, lead.property_id)
        graph = build_lead_graph(
            settings=settings,
            agency_config=agency_config,
            repository=repository,
            checkpointer=checkpointer,
            model=model,
        )
    except LeadStepFailure:
        raise
    except Exception as error:
        raise LeadStepFailure("extract", error) from error
    thread_id = f"{agency_id}:{lead_id}"
    run_config = {
        "configurable": {
            "agency_id": str(agency_id),
            "lead_id": str(lead_id),
            "thread_id": thread_id,
            "checkpoint_ns": "",
        }
    }
    try:
        try:
            result = graph.invoke(
                {
                    "agency_id": str(agency_id),
                    "lead_id": str(lead_id),
                    "lead": {
                        "id": str(lead.id),
                        "agency_id": str(lead.agency_id),
                        "name": lead.name,
                        "message": lead.message,
                    },
                    "property": _property_payload(property_context),
                },
                config=run_config,
            )
        except LeadStepFailure:
            raise
        except Exception as error:
            raise LeadStepFailure("extract", error) from error
    finally:
        if checkpointer.has_pending_writes(run_config):
            logger.warning("Lead graph completed with pending checkpoint writes.")
    try:
        if not result.get("result_saved"):
            raise RuntimeError("The lead processing graph did not save its result.")
        return (
            lead,
            ExtractedLeadFields.model_validate(result["extracted"]),
            LeadQualification.model_validate(result["qualification"]),
            result["draft_reply"],
            property_context,
        )
    except LeadStepFailure:
        raise
    except Exception as error:
        raise LeadStepFailure("save", error) from error
