import logging

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_ollama import ChatOllama
from langchain_openai import ChatOpenAI

from app.config import Settings


class ProviderConfigurationError(Exception):
    pass


def build_chat_model(settings: Settings) -> BaseChatModel:
    if settings.llm_provider == "ollama":
        return ChatOllama(
            model=settings.llm_model,
            base_url=settings.ollama_base_url,
            temperature=0,
            num_predict=settings.llm_max_tokens,
            max_retries=settings.llm_max_retries,
        )

    if settings.llm_provider == "gemini":
        if (
            settings.gemini_api_key is None
            or not settings.gemini_api_key.get_secret_value()
        ):
            raise ProviderConfigurationError("GEMINI_API_KEY is required for Gemini.")
        logging.getLogger("langchain_google_genai.chat_models").setLevel(
            logging.CRITICAL + 1
        )
        return ChatGoogleGenerativeAI(
            model=settings.llm_model,
            google_api_key=settings.gemini_api_key.get_secret_value(),
            temperature=0,
            max_output_tokens=settings.llm_max_tokens,
            max_retries=settings.llm_max_retries,
        )

    if settings.openai_api_key is None or not settings.openai_api_key.get_secret_value():
        raise ProviderConfigurationError("OPENAI_API_KEY is required for OpenAI.")
    return ChatOpenAI(
        model=settings.llm_model,
        api_key=settings.openai_api_key.get_secret_value(),
        temperature=0,
        max_tokens=settings.llm_max_tokens,
        max_retries=settings.llm_max_retries,
        timeout=30,
    )
