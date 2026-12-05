# 002: respostas com fontes do guia público

## Objetivo e critérios

1. `POST /api/documentacao/consultar` recebe uma pergunta curta e busca
   até dois trechos de um catálogo fixo em português. A busca ignora
   maiúsculas e acentos e não lê URLs, GitHub, arquivos ou acervos do
   usuário. Os resultados incluem fontes públicas fixadas por commit.
2. Sem evidência, responder que o guia não cobre a pergunta, sem tentar
   adivinhar nem chamar um modelo. O modo padrão junta os trechos
   selecionados e funciona sem chave, com resultado determinístico.
3. No modo de IA, a confirmação explícita de processamento externo é
   obrigatória. Usar apenas o provedor existente, sem ferramentas e
   com prompt, tempo e saída limitados. Não enviar histórico, arquivos,
   tokens do aplicativo ou documentação que não foi selecionada. A rota
   só envia a pergunta e os trechos selecionados. Se o provedor falhar,
   entregar os trechos locais identificando esse modo.
4. A rota herda autenticação e limites da API. A fonte exibida é escolhida
   pelo servidor e registrada separadamente do texto da IA. A validação
   da integração de RAG usa um gerador simulado, sem custo nem chave real.

## Verificação

Em `backend/`, `python -m pytest -q` inclui os testes do endpoint, com
fonte e sem fonte, autorização, falhas e limites. O modo IA é opcional e
não foi verificado contra uma conta real neste piloto. Não muda o chat,
o MCP ou a interface gráfica.
