# Operação e qualidade — J.A.R.V.I.S. Dev

## Escopo existente

Assistente local com backend FastAPI e frontend React, modo sem chave e integração opcional com a OpenAI API.

## Código e testes

`backend/app/main.py`, `backend/app/security.py`, `backend/app/github_readonly.py`, `frontend/` e `backend/tests/`.

## Reprodução local

Instalar requisitos de `backend/requirements.txt`, executar testes em `backend/tests/`; consultar scripts de `frontend/package.json` antes de buildar a interface. Use a configuração de desenvolvimento local descrita no [README](../README.md#configuração): copie a configuração de exemplo para um novo `.env` sem sobrescrever arquivos existentes, mantenha a chave de IA vazia e limite a aplicação ao loopback.

O teste `test_local_configuration.py` verifica a configuração de exemplo e valores de chave vazios/ilustrativos nos endpoints de saúde, capacidades, chat, documentação e revisões de código. `test_openai_transport.py` valida a serialização da opção `store=false` em solicitações simuladas, sem chaves reais ou chamadas ao provedor. Consulte o [ciclo de vida do Node.js](https://nodejs.org/en/about/previous-releases) para manter o ambiente de build suportado.

A CI valida Python 3.10 e 3.12; as dependências resolvidas diferem por versão e são auditadas sem reinstalá-las durante a auditoria. As versões mínimas de FastAPI e Uvicorn para Python 3.10 são preservadas nos marcadores do arquivo de requisitos. A atualização das dependências deve manter ambos os conjuntos instaláveis e sem vulnerabilidades conhecidas; a existência de testes verdes em uma versão não prova segurança da outra.

Ao alterar funcionalidade, registrar no PR os comandos executados e os resultados; não tratar verificações não executadas como aprovadas.

## Cenários a incluir na regressão

Testar ausência de chave, falha de rede, entrada vazia, contexto excessivo, execução de instrução maliciosa no prompt e arquivos de código fornecidos por usuário.

O smoke test do frontend (`npm run test:browser`, após `npm ci` e `npm run build`) simula falhas de `localStorage.removeItem` e de gravação da preferência, verifica avisos, interrupção de novos salvamentos, limpeza da conversa atual e ausência de restauração após opt-out persistido. Também verificar que respostas HTTP 200 malformadas (texto ausente, objeto, texto vazio ou modo desconhecido) produzem aviso e permitem uma nova tentativa, sem falar ou renderizar o conteúdo inválido. Ele usa Chromium em quatro larguras e respostas HTTP fictícias; não comprova armazenamento em todos os navegadores nem integração com provedores externos.

Na revisão de código, o mesmo smoke test atrasa artificialmente uma listagem, limpa o repositório escolhido e confirma que a interface libera o carregamento sem reaproveitar o resultado abandonado. Atrasa também a leitura de um arquivo público fictício, verificando que as seleções ficam bloqueadas até a conclusão, a troca do arquivo limpa a prévia e o consentimento, e uma falha HTTP libera os controles para nova tentativa. Não envia código a um provedor externo.

## Riscos e evolução

Evitar registrar chaves e histórico sensível. Verificar isolamento do acesso GitHub e nunca confundir revisão estática com execução de código confiável.

### Checklist de entrega

- [ ] Novo comportamento ligado a caso de uso real.
- [ ] Testes e exemplo documentados, quando aplicável.
- [ ] Nenhum segredo ou dado de cliente adicionado.
- [ ] Código revisado em branch, sem merge automático.

O smoke test também usa um reconhecedor de voz fictício para conferir rascunho sem envio, cancelamento e descarte de resultado atrasado após limpar ou digitar. Não captura áudio, não aciona serviço real de fala e não valida microfone físico.
