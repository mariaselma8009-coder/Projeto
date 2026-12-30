# Referências oficiais — integração Discloud

Consulta realizada em 30/12/2026. Estes fatos orientam a integração de um único bot Node.js; não implicam que o NuvemBot seja afiliado à Discloud.

## API REST

- Base URL `https://api.discloud.app/v2` e autenticação pelo cabeçalho `api-token`: https://docs.discloud.com/en/api-and-sdks/api-overview
- `GET /user` responde com `{status, message, user}`; os dados documentados incluem `userID`, `username`, `plan`, `ramUsedMb`, `totalRamMb` e `apps`: https://docs.discloud.com/en/api-and-sdks/api-overview/user
- Aplicações: upload ZIP por `POST /upload` com multipart field `file`; resposta `app` inclui `id`, `type` (0 bot, 1 site), nome, RAM e linguagem. `GET /app/{appID}` (com `appID=all` para listar) retorna `apps` como objeto ou array; `online` é boolean. Status retorna `apps` como objeto ou array com `cpu` e `memory`; controle via `PUT /app/{appID}/{start|stop|restart}`; commit de atualização por `PUT /app/{appID}/commit`: https://docs.discloud.com/en/api-and-sdks/api-overview/applications
- Variáveis de ambiente de app: `GET /env/app/{appID}` responde como `{status:"ok", data:{vars:{...}}}`; `PUT /env/app/{appID}` recebe `{"vars":{...}}` e substitui o conjunto inteiro. Portanto, preservar as variáveis atuais antes de atualizar: https://docs.discloud.com/en/api-and-sdks/api-overview/environment-variable
- O token pessoal é associado à conta e não deve ser compartilhado nem exposto em código público: https://docs.discloud.com/en/api-and-sdks/api-overview/authentication

## Pacote e recursos

- `discloud.config` fica na raiz. Para bot, `TYPE=bot`, `MAIN`, `RAM`, `VERSION` e `START` são válidos; `VERSION=latest` é aceito. `AUTORESTART=true` está disponível apenas a partir do plano Platinum: https://docs.discloud.com/en/configurations/discloud.config
- Preparação JavaScript: excluir `node_modules`, `.git`, caches e outros artefatos desnecessários: https://docs.discloud.com/en/development-environment/supported-languages/javascript
- A página oficial de planos consultada lista, no Free, 1 bot, 100 MB e 0 sites; Platinum lista 2 GB e até 4 sites: https://discloud.com/plans
- A documentação oficial exige plano Platinum ou superior para todas as apps `TYPE=site`, um subdomínio registrado, listener em `0.0.0.0:8080` e recomenda ao menos 512 MB para app web: https://docs.discloud.com/en/getting-started/websites-and-apis

## Decisão de implementação no NuvemBot

Gerar no backend um ZIP estático pré-definido com `discloud.config`, `package.json` e `index.js` para um bot `/ping`. Não receber ZIP de usuário, não executar código arbitrário nem dar acesso ao token Discloud no navegador. O bot usa `DISCORD_BOT_TOKEN` como variável da aplicação Discloud. Ações administrativas são limitadas ao dono autenticado do projeto.

## Hospedagem externa do site — Render

Consulta oficial realizada em 30/12/2026.

- O Render oferece Web Services gratuitos para aplicações Node.js e avisa que não são indicados para produção sem ressalvas. O serviço Free entra em sleep após 15 minutos sem tráfego, pode levar cerca de um minuto para reativar e perde qualquer conteúdo local em sleep, reinício ou novo deploy; Free não permite disco persistente: https://render.com/docs/free
- Um Blueprint pode declarar Web Service Docker com plano `free`, `healthCheckPath` e variáveis de ambiente; `sync: false` pede o valor secreto na criação inicial do serviço, e novos segredos em serviços já existentes devem ser cadastrados manualmente: https://render.com/docs/blueprint-spec
- O Render suporta construir uma imagem a partir do Dockerfile do repositório, incluindo apps Node/Express: https://render.com/docs/docker
- Para NuvemBot, a sessão de login é stateless e não usa arquivos locais; isso evita depender de persistência no filesystem gratuito. A disponibilidade contínua não é prometida por causa do sleep/restart do plano Free.

## Discord OAuth2 — login do painel

Consulta realizada em 30/12/2026; fontes oficiais do Discord:

- O fluxo Authorization Code permite trocar código por token no backend; redirect URI deve ser cadastrado e corresponder ao enviado; `state` deve ser verificado para prevenir CSRF; Discord retorna `iss=https://discord.com`; PKCE com `S256` é suportado: https://docs.discord.com/developers/topics/oauth2
- Para identificar a conta, solicitar somente o escopo `identify` e consultar `GET https://discord.com/api/v10/users/@me`; a resposta inclui o ID Snowflake da conta, que pode ser comparado no servidor à allowlist `OWNER_DISCORD_ID`: https://docs.discord.com/developers/resources/user
