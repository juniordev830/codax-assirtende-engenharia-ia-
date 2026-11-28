# Engenharia reversa e estudo — J.A.R.V.I.S. Dev

## Objetivo e fluxo

Assistente local de programação com backend FastAPI e interface React. backend/app/main.py coordena sessões, respostas locais e operações de leitura. Os módulos de inspeção e integração isolam as fontes de dados e o encaminhamento opcional à OpenAI.

**Tecnologias identificadas** · JavaScript, Python, React, FastAPI, Vite, Node.js.

**Revisão de referência** · `b4335daa2ce0`.

```mermaid
flowchart TD
    Front["Interface React"] --> API["API FastAPI"]
    API --> Session["Sessões de conversa"]
    API --> Local["Resposta local"]
    API --> Remote["Integração opcional OpenAI"]
    API --> Read["Leitura de repositórios públicos"]
```

## Mapa do código

| Caminho | Papel de leitura | Símbolos selecionados |
| --- | --- | --- |
| [backend/app/__init__.py](../backend/app/__init__.py) | Implementação | — |
| [backend/app/ai_code_review.py](../backend/app/ai_code_review.py) | Implementação | `contains_probable_secret`, `review_with_ai` |
| [backend/app/code_inspection.py](../backend/app/code_inspection.py) | Implementação | `safe_source_path`, `_verified_repo`, `list_reviewable_files`, `inspect_source`, `inspect_public_source` |
| [backend/app/github_readonly.py](../backend/app/github_readonly.py) | Implementação | `configured_owner`, `_client_factory`, `_read`, `_public_repo`, `list_public_repositories` |
| [backend/app/main.py](../backend/app/main.py) | Ponto de leitura para entrada ou composição | `_limited`, `access_control`, `github_repositories`, `github_repository_files`, `github_repository_source` |
| [backend/app/multi_file_review.py](../backend/app/multi_file_review.py) | Implementação | `_validate_repository`, `_validate_selections`, `load_selected_files`, `review_multiple_locally`, `render_proposed_diffs` |
| [backend/app/security.py](../backend/app/security.py) | Implementação | `parse_allowed_origins`, `is_local_host`, `is_valid_access_token`, `log_access_event` |
| [backend/app/sessions.py](../backend/app/sessions.py) | Implementação | `_path`, `_digest`, `create`, `valid`, `revoke` |
| [frontend/src/App.jsx](../frontend/src/App.jsx) | Implementação | `App`, `changeHistoryPreference`, `resetConversation`, `exportConversation`, `appendMessage` |
| [frontend/src/CodeReviewPanel.jsx](../frontend/src/CodeReviewPanel.jsx) | Implementação | `CodeReviewPanel`, `inspect`, `analyzeWithAI` |
| [frontend/src/MultiReviewPanel.jsx](../frontend/src/MultiReviewPanel.jsx) | Implementação | `MultiReviewPanel`, `toggleFile`, `runLocal`, `propose` |
| [frontend/src/chatExport.mjs](../frontend/src/chatExport.mjs) | Implementação | `formatConversation`, `downloadConversation` |
| [frontend/src/chatHistory.mjs](../frontend/src/chatHistory.mjs) | Implementação | `normalizeMessages`, `buildContext`, `loadHistory`, `saveHistory`, `clearHistory` |
| [frontend/src/chatRequestGate.mjs](../frontend/src/chatRequestGate.mjs) | Implementação | `createChatRequestGate` |
| [frontend/src/codeReviewApi.mjs](../frontend/src/codeReviewApi.mjs) | Implementação | `validSourcePath`, `listSourceFiles`, `reviewSelectedSource`, `requestAIReview` |
| [frontend/src/githubApi.mjs](../frontend/src/githubApi.mjs) | Implementação | `getGithubRepositories`, `getGithubRepository` |
| [frontend/src/githubRequestUtils.mjs](../frontend/src/githubRequestUtils.mjs) | Implementação | `validRepositoryName`, `readApiResult` |
| [frontend/src/main.jsx](../frontend/src/main.jsx) | Ponto de leitura para entrada ou composição | — |
| [frontend/src/multiReviewApi.mjs](../frontend/src/multiReviewApi.mjs) | Implementação | `validSelections`, `parse`, `reviewBatch`, `requestDiffProposal` |
| [frontend/vite.config.mjs](../frontend/vite.config.mjs) | Implementação | — |
| [frontend/index.html](../frontend/index.html) | Marcação ou estilos da interface | — |
| [frontend/src/style.css](../frontend/src/style.css) | Marcação ou estilos da interface | — |

## Configuração e referências

A [arquitetura](ARQUITETURA.md) detalha as responsabilidades e os vínculos do sistema.

Ambiente e dependências: [backend/requirements.txt](../backend/requirements.txt), [frontend/package.json](../frontend/package.json).

Referências existentes: [docs/GUIA_DE_VALIDACAO.md](GUIA_DE_VALIDACAO.md).

## Roteiro de estudo e desenvolvimento

1. Comece pelo fluxo descrito acima e localize seus pontos de entrada no mapa. Acompanhe uma entrada válida até a transformação ou a resposta.
2. Abra um teste relacionado ao fluxo e descreva qual regra ele protege. Compare o tratamento esperado para entradas válidas, inválidas e nos limites.
3. Ao adicionar uma regra, determine qual módulo controla o dado e cubra o caso nesse nível. Em seguida, confira o efeito no comando, na API ou na interface de entrada.

**Pergunta de entrevista**

Como testar o contrato do assistente local mantendo a integração externa substituível?

## Testes versionados

Arquivos para começar a leitura dos cenários de teste: [backend/tests/conftest.py](../backend/tests/conftest.py), [backend/tests/test_access.py](../backend/tests/test_access.py), [backend/tests/test_ai_code_review.py](../backend/tests/test_ai_code_review.py), [backend/tests/test_api.py](../backend/tests/test_api.py), [backend/tests/test_codax_profiles.py](../backend/tests/test_codax_profiles.py), [backend/tests/test_code_inspection.py](../backend/tests/test_code_inspection.py), [backend/tests/test_github_readonly.py](../backend/tests/test_github_readonly.py).

Os comandos e versões de runtime usados no CI ficam em [.github/workflows/backend-tests.yml](../.github/workflows/backend-tests.yml), [.github/workflows/ci.yml](../.github/workflows/ci.yml).

[Voltar ao README](../README.md).
