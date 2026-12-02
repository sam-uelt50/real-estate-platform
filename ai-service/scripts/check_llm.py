import logging

from app.config import Settings
from app.llm import build_chat_model


def main() -> int:
    logging.disable(logging.CRITICAL)
    try:
        model = build_chat_model(Settings())
        response = model.invoke("Reply with exactly: test reply")
        print(response.content)
        return 0
    except Exception as error:
        print(type(error).__name__)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
