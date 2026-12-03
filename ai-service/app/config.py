from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    supabase_url: str | None = None
    supabase_service_role_key: SecretStr | None = None
    supabase_db_url: SecretStr | None = None
    webhook_shared_secret: SecretStr | None = None
    public_app_url: str | None = None

    llm_provider: Literal["ollama", "gemini", "openai"] = "ollama"
    llm_model: str = "llama3.1"
    ollama_base_url: str = "http://127.0.0.1:11434"
    gemini_api_key: SecretStr | None = None
    openai_api_key: SecretStr | None = None
    llm_max_retries: int = Field(default=2, ge=0, le=3)
    llm_max_tokens: int = Field(default=512, ge=64, le=1024)

    telegram_bot_token: SecretStr | None = None
    telegram_chat_id: str | None = None
