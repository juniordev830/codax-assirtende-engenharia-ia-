# Arquitetura do Codax

[main.jsx](../frontend/src/main.jsx) inicia a interface React. [main.py](../backend/app/main.py) compõe a API FastAPI e aplica o controle de acesso aos recursos. A integração remota usa configuração separada do fluxo local.

| Fluxo | Implementação | Ponto de estudo |
| --- | --- | --- |
| Sessão do navegador | [sessions.py](../backend/app/sessions.py) | SQLite guarda digest e prazo. A API define cookie HttpOnly e SameSite estrito e aplica a revogação ao sair. |
| Resposta de chat | [main.py](../backend/app/main.py) | O endpoint recebe a conversa, escolhe o fluxo e apresenta a resposta ao cliente. |
| Leitura de projeto | [github_readonly.py](../backend/app/github_readonly.py) e [code_inspection.py](../backend/app/code_inspection.py) | A seleção do repositório e a validação da fonte acontecem antes da leitura; [CodeReviewPanel](../frontend/src/CodeReviewPanel.jsx) mantém as seleções estáveis durante a revisão para preservar a correspondência com a prévia. |
| Revisão assistida | [ai_code_review.py](../backend/app/ai_code_review.py) | A preparação identifica conteúdo que exige tratamento antes de enviar contexto a um serviço externo. |

Teste a sessão com uma configuração local e confirme a expiração e a revogação em [test_access.py](../backend/tests/test_access.py). Em alterações de integração, cubra o modo local e simule o serviço remoto no teste. O [guia de configuração](VSCODE_GITHUB_SETUP.md) descreve a preparação do ambiente.

O ditado da interface usa o reconhecimento de voz do navegador e preenche apenas um rascunho. O envio explícito passa pela mesma porta de requisição do chat; callbacks de sessões canceladas não enviam nem alteram o rascunho. O navegador pode usar processamento remoto de áudio.
