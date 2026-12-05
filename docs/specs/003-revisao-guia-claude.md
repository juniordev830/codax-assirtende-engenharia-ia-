# 003: revisão assistida do guia

A revisão manual no Claude Code deve comparar os contratos do guia com a
implementação local da consulta e do MCP. Não executa modelos do Codax.

## Critérios

1. O mantenedor inicia `/revisar-guia` e recebe um parecer separado em um
   contexto de subagente. O comando não é acionado automaticamente.
2. O revisor tem ferramentas de leitura apenas. Não busca fontes externas,
   pede credenciais, executa comandos, delega novamente ou publica resultados.
3. Cada divergência cita uma especificação, uma implementação e, se
   existente, um teste. Diferencia cobertura esperada de testes executados.
4. A revisão não é necessária para executar a API ou as suítes do projeto.
   Sem Claude Code, os mesmos arquivos podem ser conferidos manualmente.

## Como usar

No Claude Code já configurado, abra a raiz do checkout e digite
`/revisar-guia`. Verifique se o resultado distingue a consulta HTTP
do catálogo MCP e indica os pontos que precisam de validação humana.

A configuração local foi checada quanto a estrutura, escopo e referências.
Não foi executada em uma sessão autenticada do Claude Code neste piloto.
