---
name: revisar-guia
description: Compara o contrato do guia do Codax com a API e os recursos MCP locais.
disable-model-invocation: true
context: fork
agent: revisor-guia-codax
---

Compare `docs/specs/001-mcp-documentacao.md` e
`docs/specs/002-consulta-documentacao.md` com `mcp_demo/server.py` e
`backend/app/documentacao.py`. Confira o registro da rota no backend e
a cobertura em `mcp_demo/tests/test_stdio.py` e
`backend/tests/test_documentacao.py`.

Cubra separadamente as URIs MCP fixas, o resultado sem fonte, a origem
das citações e a confirmação do usuário no modo com IA. Ao final,
liste as divergências com arquivo e linha. Se não encontrar nenhuma
nos arquivos lidos, diga isso sem dar uma aprovação geral ao projeto.
