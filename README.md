# J.A.R.V.I.S. Dev

**Navegação** · [Estado atual](#estado-atual) · [Requisitos](#requisitos) · [Configuração](#configuração) · [Código e estudo](docs/ENGENHARIA_REVERSA.md)

Assistente de programação em português do Brasil, com interface React e API local FastAPI. Funciona em modo local sem chave ou, opcionalmente, com integração à OpenAI Responses API.

## Estado atual

- API local com endpoint de saúde `GET /api/health`.
- Endpoint de conversa `POST /api/chat` com validação de entrada.
- Mensagens vazias ou formadas somente por espaços são rejeitadas.
- Sem `OPENAI_API_KEY`, o backend oferece respostas locais determinísticas para orientações básicas de Git, Python e Node.js.
- Com `OPENAI_API_KEY`, o backend pode usar a OpenAI Responses API; esse uso é opcional e pode gerar custos.
- Testes automatizados da API, testes de memória no frontend e execução via GitHub Actions.
- Conversas com contexto recente limitado: até 12 mensagens anteriores e 12.000 caracteres por requisição.
- Histórico opcional no armazenamento deste navegador (máximo de 40 mensagens), com opção de apagar a conversa.
- Explorador GitHub **somente de leitura** para listar repositórios públicos e consultar prévias de README (sem token GitHub).
- Revisão inicial de código: seleção explícita de um arquivo público, visualização do texto e sugestões **heurísticas** com números de linha, gratuitas e sem IA externa.
- Análise semântica opcional com IA: exige autorização específica por arquivo e pode gerar custos adicionais de API.
- A chave da API fica no backend e nunca deve ser colocada no frontend ou enviada ao GitHub.

> O assistente ainda não executa comandos no computador, não lê arquivos locais nem altera projetos automaticamente. A interface não deve ser interpretada como prova de que essas funções existem.

## Guia público via MCP (piloto local)

O servidor opcional publica dois recursos Markdown por entrada e saída
padrão (stdio), sem porta de rede, chamada a IA ou acesso a arquivos do
usuário. O cliente pode listar os recursos e ler `codax://ajuda/inicio` e
`codax://ajuda/privacidade`; os resumos apontam para a fonte pública.

Em PowerShell, na raiz do projeto, com Python 3.11 ou superior:

```powershell
py -m venv .venv-mcp
.\.venv-mcp\Scripts\python.exe -m pip install -r mcp_demo/requirements.txt
.\.venv-mcp\Scripts\python.exe -m unittest discover -s mcp_demo/tests -v
```

Para conectar, configure um host MCP compatível com recursos para iniciar
o Python desse ambiente com os argumentos `-m mcp_demo.server` e a raiz
do checkout como diretório de trabalho. O servidor aguarda mensagens do
cliente; não é uma aplicação web. A validação usa o
[SDK oficial do MCP para Python](https://py.sdk.modelcontextprotocol.io/)
via subprocesso. Não há ferramentas de agente, índice RAG ou teste com
Claude Code neste piloto. Veja a [especificação](docs/specs/001-mcp-documentacao.md).

## Consulta ao guia com fontes

O endpoint `POST /api/documentacao/consultar` consulta um catálogo
pequeno e fixo a partir do guia público. Em modo local, devolve os trechos
mais relevantes à pergunta e os links originais. Sem evidência,
responde que não encontrou a informação. Não pesquisa no GitHub nem
envia arquivos, histórico de conversa ou documentos privados.

Corpo JSON para o modo local:

```json
{"pergunta":"Qual é a porta da API local?"}
```

Use a mesma autenticação das outras rotas do Codax. Para gerar o texto
com os trechos recuperados (RAG), é preciso uma chave OpenAI configurada
no backend e enviar também `"modo":"ia"` e
`"confirma_processamento_externo":true`. Nesse caso, a pergunta e os
trechos escolhidos são enviados à OpenAI e podem gerar custo. Não inclua
segredos na pergunta. As fontes exibidas são as selecionadas pela API,
não endereços inventados pelo modelo. Se a geração falhar, a API devolve
os trechos locais.

Não há mudança na interface. O caminho de IA foi testado com provedor
simulado, não com conta real. Veja a
[especificação](docs/specs/002-consulta-documentacao.md).

## Requisitos

- Linux ou Windows. O frontend é verificado no Ubuntu e no Windows do GitHub Actions; prefira sistemas operacionais ainda suportados.
- Python 3.10 ou superior: o CI do backend verifica especificamente 3.10 e 3.12; prefira 3.12 para um novo ambiente. O piloto MCP usa 3.12 na CI.
- Node.js 24 LTS (Linux e Windows no CI; versão 20 [encerrou o suporte](https://nodejs.org/en/about/previous-releases)).
- Chave da OpenAI API apenas se quiser habilitar respostas generativas (uso da API é cobrado separadamente da assinatura ChatGPT)
- VS Code (opcional)

## Configuração

### 1. Modo local sem chave (padrão)

Você pode iniciar a aplicação sem configurar chave de IA. Nesse modo, o assistente responde a um conjunto limitado de orientações determinísticas e deixa claro que não é uma IA generativa. Não há cobrança de API.

No diretório `backend`, crie o arquivo local `.env` a partir de `.env.example`, **somente se ainda não existir**. Para o modo local, confira estes valores:

```dotenv
CODAX_ENV=development
OPENAI_API_KEY=
CODAX_ACCESS_TOKEN=
```

Assim, a API aceita o chat sem autenticação apenas no loopback. Sem configuração explícita, o servidor assume produção e bloqueia acesso não autenticado; não altere esse comportamento para expor a interface na rede. Se já usa um `.env`, preserve as demais configurações e remova valores de exemplo antigos da chave.

### 2. Habilitar respostas generativas (opcional)

Se quiser usar a OpenAI, edite seu arquivo `backend/.env` localmente e configure uma chave válida (o valor abaixo é apenas ilustrativo):

```dotenv
OPENAI_API_KEY=sua_chave_real
OPENAI_MODEL=gpt-5.4-mini
```

Nunca publique o arquivo `.env` nem compartilhe a chave. O arquivo está listado no `.gitignore`.

### 3. Iniciar a API

No PowerShell, dentro de `backend`:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8765
```

No Linux, os comandos equivalentes dentro de `backend` são:

```bash
test -e .env || cp .env.example .env
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8765
```

Teste `http://127.0.0.1:8765/api/health`. No modo local inicial, espere `"status": "ok"` e `"ai_configured": false`; este indicador verifica a configuração, não a validade de uma chave nem a disponibilidade do provedor. Em outro terminal, confirme a resposta de chat local (PowerShell):

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:8765/api/chat -Method Post -ContentType 'application/json' -Body '{"message":"Ajude-me com Python"}'
```

O campo `mode` deve ser `local`.

### 4. Iniciar a interface

Em outro terminal, na pasta `frontend`:

```powershell
npm ci
npm run dev
```

O `npm ci` usa as versões de `frontend/package-lock.json`, assim como a CI. Ao atualizar dependências, rode `npm install` na pasta `frontend` e versione o lockfile junto com a mudança.

Abra o endereço local informado pelo Vite, normalmente `http://127.0.0.1:5173`.

## GitHub: leitura de projetos públicos

A aba **GitHub** do frontend lista até **100 repositórios públicos** da conta configurada em `CODAX_GITHUB_OWNER` (padrão: `juniordev830`) e permite abrir uma prévia em texto do README, limitada a 8 KB. Não existe paginação nesta primeira versão.

- `GET /api/github/repos`: lista de repositórios públicos do usuário configurado.
- `GET /api/github/repos/{repo_name}`: resumo e prévia do README público.
- Consultas são feitas do **backend** exclusivamente para `https://api.github.com`, sem enviar senhas ou tokens do GitHub pelo navegador.
- **Nenhuma rota de escrita** é criada: sem commits, exclusões, ações em issues ou pull requests; acesso a repositórios privados ainda não existe.
- O controle de autenticação do Codax também protege essas rotas no acesso remoto. As consultas GitHub compartilham o limite local de 20 requisições por IP/minuto; limites de API pública do próprio GitHub continuam aplicáveis.
- Não habilite uso remoto público sem configurar `CODAX_ACCESS_TOKEN`, HTTPS e as origens permitidas. Este recurso **não cria hospedagem**.

O Codax ainda **não interpreta automaticamente código**, não baixa projetos completos e não pode executar comandos. O modo GitHub é exclusivamente um leitor de metadados e README públicos.

## Perfis de integração para múltiplos projetos

Os projetos públicos podem incluir o arquivo opcional `.codax/project.json` na branch padrão. O Codax usa esse arquivo **apenas para exibir** o tipo de projeto, caminhos principais, comandos de teste e focos de revisão na aba GitHub. Ele **não executa comandos, scripts nem instruções do arquivo**.

Formato (até 4 KB, UTF-8):

```json
{
  "schema_version": 1,
  "project_kind": "API Python",
  "entry_points": ["src/main.py"],
  "test_commands": ["python -m pytest -q"],
  "review_focus": ["Validação de entrada", "Tratamento de erros"]
}
```

Memória de conversa, navegação no GitHub, revisão heurística e análise opcional com IA continuam **centralizadas no Codax** e funcionam para os repositórios públicos compatíveis. Um perfil não instala inteligência artificial em outro projeto nem concede permissões. A leitura de código requer seleção explícita e o uso de IA externa requer consentimento específico por arquivo.

## Revisão de código selecionado

Na aba **Revisão de código**, escolha um repositório público, depois um arquivo de código e pressione **Revisar arquivo selecionado**. A leitura do arquivo só acontece após esse comando explícito. Durante uma revisão pendente, a seleção fica bloqueada para não exibir uma resposta atrasada sob outro arquivo nem misturar a prévia com uma autorização posterior. Ao concluir ou falhar, a seleção volta a ficar disponível; mudar o arquivo limpa a prévia anterior. Cancelar uma escolha de repositório durante a listagem descarta seu resultado pendente e não mantém o indicador de carregamento preso.

- `GET /api/github/repos/{repo_name}/files`: enumera arquivos de código elegíveis na primeira árvore da branch padrão (até 200 nomes visíveis), sem arquivos ocultos ou caminhos com nomes típicos de credenciais.
- `GET /api/github/repos/{repo_name}/source?path=...`: lê um único arquivo regular UTF-8 de até **32 KiB** após confirmar que o repositório pertence à conta configurada e é público.
- Aceita extensões de código conhecidas, não executa scripts, não modifica repositórios, não lê arquivos privados nem usa token GitHub.
- A revisão detecta **pistas simples** como `eval()`, execução dinâmica, `shell=True`, `os.system()`, HTML dinâmico, `TODO`, `FIXME` e exceções genéricas. As sugestões **não comprovam vulnerabilidades** e a ausência de achados não garante segurança.
- Na **revisão local**, o código permanece no backend apenas durante a requisição e na visualização atual do navegador; **não é enviado a um modelo externo nem gravado na memória do chat**. A revisão opcional com IA, descrita abaixo, tem comportamento diferente. Revogar acesso remoto exige encerrar a sessão correspondente no navegador.
- A listagem pode recusar repositórios gigantes ou árvores incompletas. Não existem compilação, análise de múltiplos arquivos, correções automáticas ou pull requests criadas pela aplicação.
- Mesmo em arquivos públicos, não cole segredos ou dados pessoais no chat. Confira o repositório antes de publicar código.

## Análise aprofundada opcional com IA

Depois de executar a **revisão local**, o usuário pode marcar uma confirmação explícita e clicar em **Solicitar análise com IA**. Essa ação faz **uma requisição separada**. O consentimento não é permanente; o botão não executa automaticamente após selecionar um arquivo.

- `POST /api/github/repos/{repo_name}/ai-review` recebe apenas o caminho, o SHA do arquivo visualizado e `confirmed_external_processing=true`. O backend **não confia no código enviado pelo navegador**: busca o arquivo público novamente, compara seu SHA e recusa alterações entre a prévia e o envio.
- A chamada exige `OPENAI_API_KEY` configurada **somente no backend**. Sem essa chave, o servidor devolve 503 e a revisão local gratuita continua disponível.
- Apenas arquivos públicos UTF-8 com até **12.000 caracteres** podem ser enviados. Nomes típicos de credenciais e alguns padrões de segredos no conteúdo são bloqueados; esse filtro é heurístico e **não garante detectar todas as informações sensíveis**. Leia o arquivo antes de confirmar.
- Após a confirmação, o **conteúdo completo do único arquivo escolhido** é enviado à API externa da OpenAI, sob a conta de API configurada, para identificar possíveis problemas, explicar o código e sugerir correções **textuais**. **Pode haver custos cobrados separadamente da assinatura do ChatGPT.**
- O arquivo é tratado como entrada não confiável nas instruções do modelo. A resposta é exibida como texto e pode conter erros; não há verificação automática do comportamento do programa nem execução de testes.
- O Codax **não executa código, não escreve arquivos, não faz commits e não cria pull requests** por meio deste recurso. Não envia histórico de chat nem tokens ao provedor de análise.
- A chamada é limitada pela proteção de acesso e pelo limitador atual do backend, que opera por processo. Antes de uma implantação pública, adicione quotas de gasto por usuário no provedor ou servidor e rate limiting compartilhado na borda.

## Revisão de múltiplos arquivos e propostas de diff

Na aba **Revisão múltipla** do Codax, selecione um repositório público e até **3 arquivos** de código. A revisão local busca os arquivos escolhidos, valida os SHAs, mostra o conteúdo e apresenta observações heurísticas, sem qualquer chave ou cobrança de API.

- `POST /api/github/repos/{repo_name}/review-batch`: recebe `files` com `path` e `expected_sha` de 1 a 3 arquivos e devolve suas prévias e observações. O limite conjunto é de **18.000 caracteres**, sem uso de IA externa.
- Somente depois de examinar os conteúdos, o usuário pode marcar o consentimento para o envio de até **12.000 caracteres no total** à OpenAI, e clicar em **Gerar proposta de diff**. O uso da API gera cobrança separada da assinatura do ChatGPT e depende de `OPENAI_API_KEY` no backend.
- `POST /api/github/repos/{repo_name}/diff-proposal`: exige `files`, `confirmed_external_processing=true` e `preview_only=true`. Recarrega cada arquivo do GitHub público, compara os SHAs e bloqueia o envio se algum deles mudou, está vazio ou contém padrões de prováveis credenciais.
- O modelo é instruído a devolver **no máximo duas propostas pequenas**, apenas para caminhos exatos já selecionados. O backend valida a resposta e calcula os diffs unificados com `difflib`; arquivos novos ou alterações excessivas são recusados.
- **Não existe endpoint de aplicação das propostas**, nem execução de comandos, commits, alteração de branches ou criação automática de PRs. A visualização do código e do diff é texto não executável; os resultados precisam ser revisados e testados manualmente.
- Os filtros de segredos e a análise com IA são imperfeitos: podem não identificar dados sensíveis, erros de segurança ou alterações incorretas. Não envie conteúdo confidencial e, em uma implantação remota, configure cotas de gastos e limites de acesso adequados.

## Memória de conversa

- Respostas HTTP bem-sucedidas ainda precisam conter texto não vazio e um modo reconhecido (`local` ou `openai`). Uma resposta malformada gera aviso, sem renderizar, falar ou incluir o conteúdo inválido no histórico/contexto; a conversa continua disponível.

- Cada nova mensagem enviada pelo frontend inclui uma janela de **até 12 mensagens anteriores** e **12.000 caracteres**, validada também pelo backend. A mensagem atual tem limite de 4.000 caracteres.
- A integração generativa opcional recebe esse contexto como mensagens de usuário/assistente. O **modo local sem API continua baseado em regras**: ele não gera respostas contextuais.
- O histórico aparece durante a sessão. Marcar **Salvar conversa neste navegador** grava até 40 mensagens no armazenamento local do navegador. Essa opção vem **desativada por padrão** e não sincroniza entre dispositivos.
- Desmarcar a memória interrompe novos salvamentos na conversa atual, mesmo se o navegador bloquear a remoção. Quando a preferência é gravada com sucesso, outras abas já abertas da mesma origem também interrompem seus salvamentos (sem ocultar as conversas que já exibem). Se apagar o histórico ou salvar a preferência falhar, a interface avisa em vez de confirmar uma exclusão não realizada; confira a preferência ao reabrir e use a limpeza de dados do site se necessário.
- **Limpar conversa** apaga o histórico exibido e o rascunho da aba atual, cancela ditado/resposta pendentes e desativa o salvamento no navegador para impedir que outras abas recuperem o histórico excluído por novos salvamentos. Outras abas mantêm as mensagens já visíveis; marque novamente a opção de salvar para iniciar uma nova memória. Se o navegador impedir a exclusão ou revogação da preferência, a interface avisa. Desativar o salvamento sem limpar mantém as mensagens visíveis até limpar ou recarregar a página.
- Respostas faladas começam desativadas em cada abertura; ative-as explicitamente no botão de voz. Desativar interrompe a fala e impede que uma resposta ainda pendente seja lida enquanto a opção estiver desligada. A síntese depende do navegador e pode usar serviços externos; não ative para conteúdo confidencial.
- O microfone preenche o rascunho para revisão, sem enviar automaticamente ao Codax. Cancelar o ditado, limpar a conversa, digitar, enviar ou mudar de módulo descarta resultados atrasados. O reconhecimento de voz depende do navegador, que pode processar áudio em um serviço externo; não use o microfone para conteúdo confidencial.
- **Cancelar resposta** interrompe a espera no navegador. Limpar a conversa também descarta qualquer resposta pendente. O servidor ou provedor externo pode já ter recebido a solicitação; o cancelamento não garante que o processamento ou uma eventual cobrança sejam interrompidos.
- **Baixar conversa** cria um arquivo de texto com as mensagens atualmente exibidas, diretamente no navegador e sem solicitar salvamento do histórico. O arquivo pode conter informações pessoais; guarde-o com cuidado. Não há sincronização entre dispositivos.
- O backend **não persiste conversas**; o contexto é enviado pelo próprio navegador a cada chamada. Histórico salvo pode ser lido por quem tiver acesso ao mesmo perfil do navegador.
- **Não envie senhas, tokens, credenciais ou outros segredos pelo chat.** Se a integração com a OpenAI estiver ativa, o contexto incluído na requisição é enviado à API externa. Chat, consulta de documentação e revisões de código solicitam `store=false` para evitar armazenamento da resposta para recuperação posterior; isso não garante retenção zero pelo provedor. Consulte as [condições de tratamento de dados da API](https://developers.openai.com/api/docs/guides/your-data#v1responses).

## Testes automatizados

Na pasta `backend`:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

Os testes verificam o endpoint de saúde, o modo local sem chave, a rejeição de mensagens em branco e uma resposta simulada da IA, sem consumir créditos da API.

O GitHub Actions executa todos os testes do backend em Python 3.10 e 3.12, resolve e audita separadamente as dependências realmente instaladas em ambas as versões, verifica consistência com `pip check` e preserva os testes do frontend no Linux e Windows com Node.js 24. No Linux, a interface compilada também passa por um teste de navegador Chromium. Para testar a memória no frontend:

```powershell
cd frontend
npm test
npm run build
```

Teste de navegador com Chromium (instala o navegador de teste localmente, não exige chaves ou contas):

```bash
cd frontend
npm ci
npm run build
npx playwright-core install chromium
npm run test:browser
```

O teste percorre 320, 390, 768 e 1366 pixels, confirma chat sem chave, listagem cancelada, seleção estável na revisão local e recuperação de erros HTTP; impede conexões externas com respostas HTTP fictícias. Não comprova o funcionamento do provedor real ou do GitHub. Em Linux, pode-se usar um Chromium previamente instalado definindo `CHROMIUM_PATH`.

Para testar o backend sem consumir créditos de IA:

```powershell
cd backend
python -m pytest -q
```


## Arquitetura

```mermaid
flowchart TD
    subgraph UI["Navegador (React)"]
        APP["App.jsx • chat e navegação"]
        REV["CodeReviewPanel / MultiReviewPanel<br/>seleção estável durante revisão"]
        HIST["chatHistory.mjs • armazenamento opcional"]
        DRAFT["Voz opcional • fala opt-in e ditado em rascunho"]
        DRAFT -->|"revisão e envio explícito"| APP
        APP -->|"seleção explícita"| REV
        APP -->|"histórico local com consentimento revogável por origem"| HIST
    end
    subgraph API["Backend (FastAPI, app/main.py)"]
        ACCESS["Controle de acesso e limites"]
        SESSION["sessions.py • autenticação"]
        RULES["Chat local"]
        GUIDE["documentacao.py • consulta de trechos"]
        REPO["github_readonly.py / code_inspection.py"]
        AI["ai_code_review.py / multi_file_review.py"]
        ACCESS --> SESSION
        ACCESS --> RULES
        ACCESS --> GUIDE
        ACCESS --> REPO
        ACCESS --> AI
        AI -->|"revalida arquivos públicos"| REPO
    end
    APP -->|"HTTP local ou HTTPS"| ACCESS
    REV -->|"seleções e consentimento"| ACCESS
    SESSION -->|"digest, prazo e revogação"| DB[("SQLite privado")]
    REPO -->|"somente leitura pública"| GH["GitHub API"]
    RULES -.->|"chave configurada"| OPENAI["OpenAI Responses API"]
    GUIDE -.->|"IA solicitada e consentida"| OPENAI
    AI -.->|"consentimento e chave"| OPENAI
    MCP["mcp_demo/server.py • stdio independente"] -->|"recursos públicos fixos"| HELP["Guia de ajuda"]
    classDef app fill:#dbeafe,stroke:#1d4ed8,color:#172554;
    classDef local fill:#dcfce7,stroke:#166534,color:#14532d;
    classDef external fill:#fef3c7,stroke:#92400e,color:#451a03;
    class APP,REV,HIST,DRAFT app;
    class ACCESS,SESSION,RULES,GUIDE,REPO,AI,DB,MCP,HELP local;
    class GH,OPENAI external;
```

O [documento de arquitetura](docs/ARQUITETURA.md) detalha os módulos. O piloto MCP roda separadamente, e nenhuma das integrações tem permissão para alterar repositórios.

- `frontend/`: interface React/Vite, recursos de voz e memória opcional do navegador.
- `frontend/src/chatHistory.mjs`: limite, serialização e limpeza de contexto.
- `frontend/tests/`: testes de memória e dos clientes de API executados por `npm test`.
- `frontend/src/githubApi.mjs`: cliente para navegação pública em projetos.
- `backend/app/github_readonly.py`: chamadas públicas de leitura GitHub, com validação de nomes e respostas.
- `backend/app/code_inspection.py`: listagem e revisão heurística de arquivos selecionados com limites estritos.
- `backend/app/ai_code_review.py`: revisão opcional de um arquivo pela OpenAI, somente com consentimento e sem ações de escrita.
- `backend/app/multi_file_review.py`: revisão local de até três arquivos e conversão de propostas de IA em diffs validados.
- `frontend/src/MultiReviewPanel.jsx` e `frontend/src/multiReviewApi.mjs`: seleção explícita, consentimento e apresentação de diffs sem aplicação.
- `frontend/src/CodeReviewPanel.jsx`: interface de revisão explícita e visualização segura de texto.
- `frontend/src/codeReviewApi.mjs`: chamadas de revisão a partir do navegador.
- `backend/app/main.py`: API FastAPI, validação de mensagens e integração com a OpenAI.
- `backend/tests/`: testes automatizados de contrato da API.
- `.github/workflows/backend-tests.yml`: testes do backend em Python 3.10/3.12 e auditoria da resolução de dependências 3.10.
- `.github/workflows/ci.yml`: auditoria e testes do backend 3.12 e build/testes do frontend Linux e Windows.

## Próximas etapas

1. Evoluir o histórico local para sincronização segura entre dispositivos, caso seja necessário, com identidade própria e política de retenção.
2. Implementar configuração de API por interface sem expor segredos.
3. Criar análise de código em arquivos explicitamente selecionados.
4. Planejar ações locais somente com aprovação explícita, logs e limites de segurança.
5. Validar o fluxo de diffs em ambiente real, adicionar cotas de uso por identidade e, numa etapa separada, estudar aplicação em branches com revisão humana e rollback; acesso privado requer autenticação e permissões específicas.

## Acesso por celular/tablet

Configure `VITE_API_URL` no frontend com a URL HTTPS do backend e `CORS_ORIGINS` no backend com a origem exata do frontend. Configure `CODAX_ACCESS_TOKEN` com um segredo aleatório de pelo menos 32 caracteres; informe-o no campo de autorização da interface. A sessão dura uma hora e usa cookie HttpOnly; o segredo não é salvo no armazenamento do navegador. Prefira frontend e API no mesmo site para compatibilidade dos cookies SameSite. Acesso remoto sem token é bloqueado. O limite é de 20 requisições POST por IP/minuto por processo; não confie em cabeçalhos de proxy não verificados. Não publique HTTP sem TLS. O suporte à configuração remota não cria hospedagem automaticamente.

## Verificação antes de contribuir

O [guia de validação](docs/GUIA_DE_VALIDACAO.md) descreve o estado do código, as verificações reproduzíveis e os riscos a observar ao revisar novas alterações.

### Sessões do navegador

Em produção, a emissão de sessões exige HTTPS. Configure o proxy reverso para terminar TLS e transmitir o esquema original somente por proxies confiáveis; o backend precisa reconhecer a conexão como HTTPS. Para testes locais via HTTP, use `CODAX_ENV=development` e acesso direto pelo loopback. Não exponha o ambiente de desenvolvimento à rede. O cliente deve usar HTTPS desde o início, pois rejeitar a requisição no servidor não protege credenciais já enviadas por HTTP.

A sessão fica ativa por até uma hora. **Encerrar sessão** invalida aquele acesso no servidor. A configuração `CODAX_SESSIONS_DB` permite indicar um arquivo SQLite em diretório privado e persistente. O caminho padrão é `~/.codax/sessions.sqlite3`. Sessões emitidas pelo formato antigo precisam de novo login após a atualização.

## Código e roteiro de estudo

Como testar o contrato do assistente local mantendo a integração externa substituível? O [guia de engenharia reversa](docs/ENGENHARIA_REVERSA.md) reúne o mapa dos módulos e uma pergunta técnica baseada no projeto.

Mantido por [João Junior](https://github.com/juniordev830).

### Revisão assistida do guia

Em um checkout com Claude Code habilitado, `/revisar-guia` prepara um
parecer de leitura sobre os contratos da consulta HTTP e do MCP. O fluxo
é opcional e não roda testes nem altera arquivos. Veja o
[escopo e a alternativa manual](docs/specs/003-revisao-guia-claude.md).
