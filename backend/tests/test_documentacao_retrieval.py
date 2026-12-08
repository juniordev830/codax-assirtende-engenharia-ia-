"""Testa o seletor e monta somente a rota do guia; nenhum modelo é usado."""

from fastapi import FastAPI
from fastapi.testclient import TestClient
import pytest

from app import documentacao


app = FastAPI()
app.include_router(documentacao.router)
client = TestClient(app)
route = "/api/documentacao/consultar"


@pytest.mark.parametrize("question", [
    "Qual é o preço de uma passagem aérea pela API?",
    "Qual é a previsão de chuva pela API local?",
    "API",
    "Qual modelo de bicicleta sem marcha?",
    "Quanto custa essa contratação?",
])
def test_generic_words_do_not_count_as_local_evidence(question):
    assert documentacao._selecionar(question) == []


@pytest.mark.parametrize(("question", "expected"), [
    ("Qual é a pôrta da API local?", ["api"]),
    ("Como INICIAR a API e salvar o HISTÓRICO?", ["api", "privacidade"]),
    ("Qual é o LIMITE do histórico?", ["privacidade"]),
    ("Como iniciar a API, salvar o histórico e configurar o modelo OpenAI?", ["api", "ia"]),
])
def test_supported_intent_preserves_normalization_and_ranking(question, expected):
    result = documentacao._selecionar(question)
    assert [item.id for item in result] == expected
    assert all("65c3f04f03d85f6f4677c37ab815452685ff3e91" in item.url for item in result)


def test_unsupported_question_uses_no_generator_and_exposes_no_sources(monkeypatch):
    async def forbidden(*args, **kwargs):
        raise AssertionError("Pergunta sem fonte não pode chamar o gerador")

    monkeypatch.setenv("OPENAI_API_KEY", "somente-fixture")
    monkeypatch.setattr(documentacao, "_gerar", forbidden)
    response = client.post(route, json={
        "pergunta": "Qual é o preço de uma passagem aérea pela API?",
        "modo": "ia",
        "confirma_processamento_externo": True,
    })
    assert response.status_code == 200
    assert response.json()["modo"] == "sem_fonte"
    assert response.json()["fontes"] == []
