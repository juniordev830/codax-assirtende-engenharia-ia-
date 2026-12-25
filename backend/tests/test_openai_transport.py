"""Exercise Codax's real Responses client against an in-process HTTP transport."""
import json

import httpx
import pytest
from fastapi.testclient import TestClient
from openai import AsyncOpenAI

from app import ai_code_review, main, multi_file_review

TOKEN = "test-only-placeholder"
PROVIDER_URL = "https://provider.invalid/v1"
SOURCE = "def total():\n    return 1\n"
SHA = "a" * 40
PATH = "src/calc.py"
REPO_API = "/api/github/repos/sample-repo"


@pytest.fixture
def client(monkeypatch):
    monkeypatch.delenv("CODAX_ACCESS_TOKEN", raising=False)
    monkeypatch.setenv("OPENAI_API_KEY", TOKEN)
    with TestClient(main.app) as app_client:
        yield app_client


@pytest.fixture
def provider(monkeypatch):
    def install(module, reply):
        requests = []

        def respond(request):
            assert request.method == "POST"
            assert str(request.url) == f"{PROVIDER_URL}/responses"
            assert request.headers["authorization"] == f"Bearer {TOKEN}"
            requests.append(json.loads(request.content))
            return reply(request)

        def real_client(**options):
            transport = httpx.MockTransport(respond)
            return AsyncOpenAI(
                **options,
                base_url=PROVIDER_URL,
                http_client=httpx.AsyncClient(transport=transport, trust_env=False),
            )

        monkeypatch.setattr(module, "AsyncOpenAI", real_client)
        return requests

    return install


@pytest.fixture
def synthetic_source(monkeypatch):
    async def inspect(repo, path):
        assert (repo, path) == ("sample-repo", PATH)
        return {"path": path, "content": SOURCE, "sha": SHA}

    for module in (ai_code_review, multi_file_review):
        monkeypatch.setattr(module, "inspect_public_source", inspect)


def text_reply(text):
    return httpx.Response(
        200,
        json={
            "id": "resp_test",
            "object": "response",
            "created_at": 1700000000,
            "model": "synthetic-model",
            "status": "completed",
            "output": [{
                "id": "msg_test",
                "role": "assistant",
                "status": "completed",
                "type": "message",
                "content": [{"type": "output_text", "text": text, "annotations": []}],
            }],
        },
    )


def test_chat_serializes_history_and_extracts_output_text(client, provider):
    requests = provider(main, lambda _: text_reply(" Resposta simulada "))
    history = [{"role": "assistant", "content": "Mensagem anterior"}]

    response = client.post("/api/chat", json={"message": "  Minha mensagem  ", "history": history})

    assert response.status_code == 200, response.text
    assert response.json() == {"reply": "Resposta simulada", "mode": "openai", "model": main.MODEL}
    assert len(requests) == 1
    assert requests[0]["store"] is False
    assert requests[0]["input"] == history + [{"role": "user", "content": "Minha mensagem"}]
    assert requests[0]["model"] == main.MODEL


def test_code_review_parses_real_client_response(client, provider, synthetic_source):
    requests = provider(ai_code_review, lambda _: text_reply("Inclua um teste."))
    response = client.post(
        f"{REPO_API}/ai-review",
        json={"path": PATH, "expected_sha": SHA, "confirmed_external_processing": True},
    )

    assert response.status_code == 200, response.text
    assert response.json()["analysis"] == "Inclua um teste."
    assert response.json()["modified_files"] is False
    assert len(requests) == 1
    assert requests[0]["store"] is False
    assert "return 1" in requests[0]["input"]


def test_multifile_preview_decodes_json_from_output_text(client, provider, synthetic_source):
    proposal = {"summary": "Melhorar o tipo", "changes": [{
        "path": PATH,
        "new_content": "def total() -> int:\n    return 1\n",
        "reason": "Declarar o tipo de retorno",
    }]}
    requests = provider(multi_file_review, lambda _: text_reply(json.dumps(proposal)))
    response = client.post(f"{REPO_API}/diff-proposal", json={
        "files": [{"path": PATH, "expected_sha": SHA}],
        "confirmed_external_processing": True,
        "preview_only": True,
    })

    assert response.status_code == 200, response.text
    assert response.json()["preview_only"] is True
    assert response.json()["modified_files"] is False
    assert "+def total() -> int:" in response.json()["proposals"][0]["diff"]
    assert len(requests) == 1
    assert requests[0]["store"] is False
    assert "return 1" in requests[0]["input"]


@pytest.mark.parametrize(("upstream", "expected"), [(401, 503), (429, 429), (500, 502)])
def test_chat_maps_sdk_http_errors_without_leaking_provider_body(client, provider, upstream, expected):
    provider(main, lambda _: httpx.Response(upstream, headers={"retry-after": "0.01"}, json={
        "error": {"message": "upstream details", "type": "test_error"},
    }))

    response = client.post("/api/chat", json={"message": "Teste"})

    assert response.status_code == expected, response.text
    assert "upstream details" not in response.text
    assert TOKEN not in response.text


def test_chat_rejects_empty_provider_text(client, provider):
    provider(main, lambda _: text_reply(" "))

    response = client.post("/api/chat", json={"message": "Teste"})

    assert response.status_code == 502, response.text
    assert "não retornou texto" in response.json()["detail"]
