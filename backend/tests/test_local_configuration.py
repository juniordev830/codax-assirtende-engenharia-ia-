"""A fresh local setup must not contact a provider before intentional opt-in."""

from pathlib import Path

import pytest
from dotenv import dotenv_values
from fastapi.testclient import TestClient

from app import ai_code_review, documentacao, main, multi_file_review


@pytest.fixture
def no_external_calls(monkeypatch):
    def forbidden(*args, **kwargs):
        pytest.fail("Unconfigured local mode must not start external processing")

    for module in (main, ai_code_review, multi_file_review, documentacao):
        monkeypatch.setattr(module, "AsyncOpenAI", forbidden)
    for module in (ai_code_review, multi_file_review):
        monkeypatch.setattr(module, "inspect_public_source", forbidden)
    monkeypatch.delenv("CODAX_ACCESS_TOKEN", raising=False)


def assert_local_mode():
    with TestClient(main.app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["ai_configured"] is False
        capabilities = client.get("/api/capabilities")
        assert capabilities.json()["ai"]["configured"] is False
        assert capabilities.json()["ai"]["model"] == "rules"

        chat = client.post("/api/chat", json={"message": "Ajude-me com Python"})
        assert chat.status_code == 200
        assert chat.json()["mode"] == "local"

        guide = client.post("/api/documentacao/consultar", json={
            "pergunta": "Como iniciar a API?", "modo": "ia",
            "confirma_processamento_externo": True,
        })
        assert guide.status_code == 200
        assert guide.json()["modo"] == "local"

        selected = {"path": "src/main.py", "expected_sha": "a" * 40}
        assert client.post("/api/github/repos/projeto/ai-review", json={
            **selected, "confirmed_external_processing": True,
        }).status_code == 503
        assert client.post("/api/github/repos/projeto/diff-proposal", json={
            "files": [selected], "confirmed_external_processing": True,
            "preview_only": True,
        }).status_code == 503


def test_example_configuration_starts_locally(monkeypatch, no_external_calls):
    # The distributed template is the exact starting point in the setup guide.
    example = Path(__file__).resolve().parents[1] / ".env.example"
    values = dotenv_values(example)
    assert values["OPENAI_API_KEY"] == ""
    for name, value in values.items():
        if value is not None:
            monkeypatch.setenv(name, value)
    assert_local_mode()


@pytest.mark.parametrize("value", ["", "   ", "cole_sua_chave_aqui", "sua_chave_real"])
def test_blank_and_documented_placeholders_keep_local_mode(monkeypatch, no_external_calls, value):
    monkeypatch.setenv("OPENAI_API_KEY", value)
    assert_local_mode()
