import pytest
from pydantic import ValidationError

from app.config import Settings


def test_model_retries_and_tokens_have_hard_upper_bounds():
    with pytest.raises(ValidationError):
        Settings(llm_max_retries=4)
    with pytest.raises(ValidationError):
        Settings(llm_max_tokens=1025)

    settings = Settings(llm_max_retries=3, llm_max_tokens=1024)
    assert settings.llm_max_retries == 3
    assert settings.llm_max_tokens == 1024
