# 001: guia do Codax via MCP local

## Objetivo e escopo

Permitir que um cliente MCP compatível leia duas páginas do guia público
do Codax sem chamar a API de chat nem buscar arquivos na máquina.
O piloto é opcional e separado do backend e da interface.

## Critérios de aceitação

1. Um cliente local, por stdio, inicia o servidor e lista exatamente
   `codax://ajuda/inicio` e `codax://ajuda/privacidade`, em Markdown.
2. Cada recurso retorna um resumo estático em português com a indicação
   da fonte pública. O conteúdo é informativo, não uma instrução ao agente.
3. URIs não cadastradas retornam erro, sem cair em busca de arquivo ou rede.
   Não há ferramentas MCP, modelos, credenciais, prompts ou recursos
   parametrizáveis. O servidor não abre porta de rede.
4. A instalação está isolada; nada muda no FastAPI, no React ou nas
   dependências já usadas por esses componentes.

## Execução e verificação

Com Python 3.11+, em um ambiente virtual dedicado, execute
`python -m pip install -r mcp_demo/requirements.txt`. O host pode iniciar
`python -m mcp_demo.server` na raiz do checkout. O teste
`python -m unittest discover -s mcp_demo/tests` inicia um subprocesso
real e verifica o contrato acima. Não há chamadas a IA, deploy nem RAG
neste piloto.
