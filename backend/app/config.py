"""Configuration shared by all optional OpenAI entry points."""

import os


def openai_api_key() -> str | None:
    """Keep blank and previously documented example values offline."""
    value = os.getenv("OPENAI_API_KEY", "").strip()
    if not value or value in {"cole_sua_chave_aqui", "sua_chave_real"}:
        return None
    return value
