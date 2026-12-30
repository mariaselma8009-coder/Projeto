# NuvemBot — painel no Render e bot na Discloud

Este repositório contém duas partes separadas: o site/painel React + Express hospedado no Render e um bot Discord simples Node.js que pode ser hospedado na Discloud Free. **Configure o pacote da Discloud apenas para o bot (`TYPE=bot`, `RAM=100`)**. O plano Free da Discloud não hospeda sites.

## O que está pronto

- Login do painel via Discord OAuth2, com escopo somente `identify` e autorização limitada ao `OWNER_DISCORD_ID`.
- A sessão é assinada, HttpOnly e válida por 12 horas. State e PKCE S256 protegem o retorno OAuth; somente o servidor troca o código OAuth.
- `DISCLOUD_API_TOKEN` fica escondido no backend para consultar e gerenciar a conta; não é usado como senha de login nem enviado ao navegador.
- Bot predefinido `/ping`, limitado a Node.js. Não aceita ZIPs/código arbitrário ou outras linguagens.
- Blueprint Docker do Render Free em `render.yaml` e variáveis sem valores em `.env.example`.

## Hospedar o site/painel no Render Free

1. Extraia o ZIP do site e coloque o conteúdo em um repositório Git (por exemplo, usando o GitHub pelo celular); o Render Blueprint importa um repositório, não executa o ZIP diretamente.
2. No Render, escolha **New → Blueprint**, conecte o repositório e confirme a criação do serviço `nuvembot-panel` pelo arquivo `render.yaml`. O Render exibirá a URL do serviço, por exemplo `https://SEU-SERVICO.onrender.com`.
3. No [Discord Developer Portal](https://discord.com/developers/applications), crie/abra a aplicação OAuth do painel. Em **OAuth2 → Redirects**, cadastre a URL completa `https://SEU-SERVICO.onrender.com/api/auth/discord/callback`. Ela deve ser idêntica a `DISCORD_REDIRECT_URI` no Render, incluindo caminho e protocolo.
4. No painel do Render, preencha `DISCORD_CLIENT_ID` e `DISCORD_CLIENT_SECRET` com as credenciais OAuth da aplicação, `DISCORD_REDIRECT_URI` com o callback acima e `OWNER_DISCORD_ID` com o ID numérico da sua conta Discord. Para copiar seu ID, habilite o Modo Desenvolvedor no Discord e use **Copiar ID de usuário** no seu perfil.
5. Configure também `DISCLOUD_API_TOKEN` e `DISCORD_BOT_TOKEN` no Render. O token da API Discloud é pessoal e permite ações na sua conta; deixe-o somente no ambiente seguro do serviço. `DISCORD_BOT_TOKEN` é a credencial do bot e é diferente do segredo OAuth `DISCORD_CLIENT_SECRET`.
6. O login pede apenas a permissão de identificação Discord; não instala o bot nem pede acesso a servidores. Contas diferentes de `OWNER_DISCORD_ID` são recusadas. Depois de atualizar variáveis, aguarde o Render reiniciar o serviço e abra `/bots` para entrar.

O arquivo `.env.example` lista os nomes sem valores. Não publique um `.env` com credenciais; para o serviço externo, cadastre os valores no painel seguro do Render. Se preferir criar um Web Service manualmente, selecione Docker e o plano Free e defina `/api/health` como health check.

### Limites do Render Free

Serviços gratuitos podem entrar em suspensão após 15 minutos sem tráfego e levar cerca de um minuto para voltar quando acessados. O sistema de arquivos do serviço é efêmero: arquivos locais podem desaparecer ao suspender, reiniciar ou implantar; o plano Free não oferece disco persistente. A sessão do NuvemBot é assinada e não depende de disco. A suspensão também significa que não há promessa de disponibilidade contínua do painel.

Documentação oficial: [Render Free](https://render.com/docs/free), [Blueprint Specification](https://render.com/docs/blueprint-spec) e [Docker](https://render.com/docs/docker). Para o fluxo de autenticação, veja [OAuth2 do Discord](https://docs.discord.com/developers/topics/oauth2) e [Get Current User](https://docs.discord.com/developers/resources/user).

## Hospedar o bot na Discloud Free

1. Envie somente o ZIP independente do bot para a Discloud. Ele contém `discloud.config`, `index.js`, `package.json` e um marcador do NuvemBot; não contém o site nem tokens.
2. O arquivo `discloud.config` já usa `TYPE=bot`, `RAM=100`, `MAIN=index.js` e `START=npm start`. Se o nome `NuvemBot-FreeBot` já estiver ocupado, altere apenas o campo `NAME` para um nome disponível.
3. Configure `DISCORD_BOT_TOKEN` no campo de variável de ambiente da aplicação na Discloud. Não coloque o token diretamente no ZIP.
4. O plano Free permite um bot de 100 MB e zero sites. O painel hospedado no Render permanece separado.

Se a integração do painel for usada para criar o bot, ela usa um nome gerenciado associado à conta Discloud do proprietário e poderá criar uma aplicação separada do pacote manual. Escolha apenas um dos dois fluxos para evitar ocupar a única vaga Free com duas aplicações.

## Desenvolvimento e verificações

- `pnpm dev`: servidor de desenvolvimento (porta padrão 3000).
- `pnpm check`: verificação TypeScript.
- `pnpm test`: testes automatizados locais; não chamam contas reais.
- `pnpm build` e `pnpm start`: compilar e iniciar o servidor.
- `GET /api/health`: health check público, sem dados privados.
- Callback OAuth: `/api/auth/discord/callback`; configure a mesma URL no Discord Developer Portal e em `DISCORD_REDIRECT_URI`.

Não publicamos o site nem enviamos o bot à Discloud durante a preparação destes arquivos. Consulte `requirements.md` para os limites do produto e `architecture.md` para o desenho técnico.
