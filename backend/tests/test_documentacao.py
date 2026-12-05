import json
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from openai import OpenAIError

from app import documentacao, main


client = TestClient(main.app)
rota = "/api/documentacao/consultar"


def test_consulta_local_com_fontes_publicas_e_sem_chamar_modelo(monkeypatch):
    def proibido(**kwargs):
        pytest.fail("modo local não pode chamar IA")

    monkeypatch.setenv("OPENAI_API_KEY", "somente-teste")
    monkeypatch.setattr(documentacao, "AsyncOpenAI", proibido)
    resposta = client.post(rota, json={"pergunta": "  Como INICIAR a API e salvar o HISTÓRICO? "})
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["modo"] == "local"
    assert "8765" in dados["resposta"] and "40 mensagens" in dados["resposta"]
    assert [fonte["id"] for fonte in dados["fontes"]] == ["api", "privacidade"]
    assert all("65c3f04f03d85f6f4677c37ab815452685ff3e91" in fonte["url"] for fonte in dados["fontes"])


def test_sem_fonte_nao_acessa_modelo_mesmo_com_consentimento(monkeypatch):
    def proibido(**kwargs):
        pytest.fail("sem fonte não é para chamar IA")

    monkeypatch.setenv("OPENAI_API_KEY", "somente-teste")
    monkeypatch.setattr(documentacao, "AsyncOpenAI", proibido)
    resposta = client.post(rota, json={
        "pergunta": "Qual o melhor aeroporto de Natal?",
        "modo": "ia", "confirma_processamento_externo": True,
    })
    assert resposta.status_code == 200
    assert resposta.json()["modo"] == "sem_fonte"
    assert resposta.json()["fontes"] == []


def test_geracao_enviaria_apenas_pergunta_e_trecho_selecionado(monkeypatch):
    class GeradorSimulado:
        def __init__(self, **config):
            assert config["timeout"] == 12.0 and config["max_retries"] == 0
            assert config["base_url"] == "https://api.openai.com/v1"
            self.responses = self

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def create(self, **pedido):
            assert pedido["max_output_tokens"] == 350
            assert pedido["store"] is False and "tools" not in pedido
            dados = json.loads(pedido["input"])
            assert set(dados) == {"pergunta", "referencias"}
            assert dados["pergunta"] == "Qual é o limite do histórico?"
            assert [item["id"] for item in dados["referencias"]] == ["privacidade"]
            assert "40 mensagens" in dados["referencias"][0]["trecho"]
            return SimpleNamespace(output_text="O histórico opcional guarda até 40 mensagens.")

    monkeypatch.setenv("OPENAI_API_KEY", "somente-teste")
    monkeypatch.setattr(documentacao, "AsyncOpenAI", GeradorSimulado)
    resposta = client.post(rota, json={
        "pergunta": "Qual é o limite do histórico?",
        "modo": "ia", "confirma_processamento_externo": True,
    })
    assert resposta.status_code == 200
    assert resposta.json()["modo"] == "ia"
    assert resposta.json()["fontes"][0]["id"] == "privacidade"
    assert resposta.json()["resposta"] == "O histórico opcional guarda até 40 mensagens."


@pytest.mark.parametrize("conteudo", [
    {"pergunta": "   "},
    {"pergunta": "a" * 401},
    {"pergunta": "Qual porta da API?", "modo": "ia"},
    {"pergunta": "Qual porta da API?", "arquivo": "documento.txt"},
])
def test_recusa_entrada_invalida_e_ia_sem_confirmacao(conteudo):
    assert client.post(rota, json=conteudo).status_code == 422


def test_api_preserva_controle_de_acesso(monkeypatch):
    monkeypatch.setenv("CODAX_ACCESS_TOKEN", "x" * 40)
    assert client.post(rota, json={"pergunta": "Qual porta da API?"}).status_code == 401


def test_falha_do_provedor_retorna_trecho_local_sem_expor_erro(monkeypatch):
    async def falhou(*args):
        raise OpenAIError("detalhe que não deve sair na resposta")

    monkeypatch.setenv("OPENAI_API_KEY", "somente-teste")
    monkeypatch.setattr(documentacao, "_gerar", falhou)
    resposta = client.post(rota, json={
        "pergunta": "Qual a porta da API?", "modo": "ia",
        "confirma_processamento_externo": True,
    })
    assert resposta.status_code == 200
    assert resposta.json()["modo"] == "local"
    assert "Geração indisponível" in resposta.json()["aviso"]
    assert "detalhe" not in resposta.text
    assert resposta.json()["fontes"][0]["id"] == "api"
