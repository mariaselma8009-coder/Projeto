# Arquitetura e design — NuvemBot

## Produto e limites
Site full-stack React/Express/tRPC adaptado do template `web-db-user`. A vitrine, planos e painéis gerais permanecem demonstrativos. A única operação real é a gestão de um bot Discord Node.js simples do proprietário pela API Discloud. O projeto não é um executor multi-tenant: não aceita nem executa ZIPs/código arbitrário, não hospeda sites enviados, não fornece banco por cliente, não cobra clientes e não deve alegar que a oferta de 100 MB já provisiona uma máquina. O site/painel é publicado separadamente na Render; a Discloud Free é usada somente para o bot.

## Estrutura e integração
- `client/src/App.tsx`: rotas estáveis para vitrine, planos, painel, documentação e áreas de bots/sites.
- `client/src/pages/ServiceArea.tsx`: `/bots` mostra controles da Discloud após autenticação Discord do proprietário; `/sites` continua demonstrativa.
- `client/src/components/AdminLoginPanel.tsx`: botão “Entrar com Discord”; nenhuma senha ou token é solicitada no painel.
- `client/src/_core/hooks/useAuth.ts`: consulta `auth.me`, revalida sessão e faz logout pelo backend.
- `server/_core/adminAuth.ts`: inicia OAuth Discord Authorization Code com state e PKCE S256; troca código no backend, verifica issuer e identidade via `/users/@me`, e permite somente `OWNER_DISCORD_ID`.
- `server/_core/context.ts` e `server/_core/trpc.ts`: carregam a sessão e mantêm a autorização administrativa no backend. Todas as procedures Discloud continuam sob `adminProcedure`.
- `server/_core/index.ts`: registra apenas `/api/auth/discord` e `/api/auth/discord/callback` para o fluxo OAuth Discord, além das rotas tRPC; não registra login Manus. Uma validação de origem protege mutações com cookie.
- O cookie `nuvembot_admin_session` é HttpOnly, tem validade de 12 horas e `SameSite=None; Secure` em HTTPS/proxy para compatibilidade com Preview; localhost HTTP usa configuração local. A chave de sessão deriva de `DISCORD_CLIENT_SECRET` e `OWNER_DISCORD_ID`; rotacionar qualquer um revoga as sessões. State/PKCE é mantido em cookie HttpOnly de curta duração. Não há sessão persistida em banco.
- `server/discloud.ts`: cliente REST da API Discloud com autenticação `api-token`, timeout e respostas sanitizadas. O navegador recebe metadados/status sanitizados, nunca credenciais ou variáveis de ambiente.
- `server/discloud-bot.ts`: gera um ZIP fixo independente somente do bot `/ping`, com `discloud.config` (`TYPE=bot`, `RAM=100`), `package.json` e `index.js`; usa `fflate` e não inclui credenciais nem arquivos do site.
- `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI`, `OWNER_DISCORD_ID`, `DISCLOUD_API_TOKEN` e `DISCORD_BOT_TOKEN` são variáveis do serviço web externo; nenhum segredo é enviado ao cliente, registrado ou incluído em ZIP. `DISCLOUD_API_TOKEN` permanece exclusivamente server-side e não é uma credencial de login. O token do bot é encaminhado somente à variável correspondente na aplicação Discloud.
- A aplicação Discloud é identificada pela conta do proprietário e por nome fixo baseado no `userID`. Se houver mais de um candidato, o backend falha sem escolher arbitrariamente. A integração não oferece exclusão de aplicações.
- `server/discloud.test.ts` e `server/_core/adminAuth.test.ts` cobrem lógica local com stubs/fixtures; testes não chamam ou modificam contas reais.

## Fluxo da área de bot
1. O visitante abre `/bots`; sem sessão, seleciona “Entrar com Discord”. O backend redireciona ao Discord pedindo somente `identify`, com state e PKCE.
2. No callback, o backend valida state/issuer, troca o código e consulta `/users/@me`. Só há sessão se o ID retornado for idêntico a `OWNER_DISCORD_ID`; demais contas são recusadas.
3. O backend assina cookie HttpOnly de 12 horas. `adminProcedure` libera consulta/controle apenas para essa sessão; o fluxo não usa login Manus nem pede o token da API Discloud ao navegador.
4. O backend consulta `/user`, encontra somente o bot NuvemBot associado, lê o estado e retorna informações sanitizadas.
5. O proprietário pode solicitar explicitamente a criação do bot. O backend envia o pacote fixo `TYPE=bot`, `RAM=100`, configura a variável Discord pela API Discloud e verifica o resultado.
6. Iniciar, parar e reiniciar atuam apenas no ID identificado como bot NuvemBot. Nenhuma ação de apagar, alterar outras apps ou executar comandos de terminal é exposta.
7. O bot registra o comando global `/ping` ao ficar pronto e não precisa de intents privilegiados. Convite ao servidor Discord e propagação dos comandos dependem da conta e configuração do proprietário.

## Hospedagem e configuração externa
- `Dockerfile` produz uma imagem do site/painel que escuta em `0.0.0.0:$PORT` (padrão 3000) e responde em `/api/health`.
- `render.yaml` declara um Web Service Docker no plano Free, com `/api/health` como health check e variáveis sensíveis sem valores preenchidos. `README.md` explica conexão do repositório/ZIP, configuração dos segredos e deploy manual.
- `.env.example` contém os nomes de `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI`, `OWNER_DISCORD_ID`, `DISCLOUD_API_TOKEN` e `DISCORD_BOT_TOKEN`, sem valores reais. O redirect URI do Render deve estar cadastrado exatamente igual no Discord Developer Portal.
- No serviço gratuito, nenhum armazenamento persistente local é necessário para o login: a sessão é assinada e não guarda dados no disco. A Discloud continua responsável somente pelo bot.

## Limites do provedor
- A documentação oficial consultada informa que o plano Free da Discloud oferece 1 bot, 100 MB e 0 sites; `TYPE=site` exige Platinum ou superior. O auto-restart também exige Platinum ou superior. O NuvemBot usa `TYPE=bot`, `RAM=100` e não promete recuperação automática.
- A conta Discloud deve ter espaço disponível e credenciais válidas. O NuvemBot não compra, atualiza ou modifica plano do usuário.
- A execução real só está comprovada quando a API Discloud retorna estado online após o deploy. O site/painel ainda não foi publicado; `publishing.auto_publish=false` continua ativo para o projeto Manus.

## Direção de design
Três estilos candidatos com probabilidades baixas consideradas: (0,06) console de infraestrutura escuro e técnico; (0,04) editorial claro com diagramas modulares; (0,03) brutalismo digital de alto contraste. Direção escolhida: **console de infraestrutura editorial** — uma interface precisa, escura e acolhedora, com acento menta/lima para ações e estados, contraste claro e linhas de grade discretas.

- **Movimento:** estética de terminal de operações contemporâneo, combinada com composição editorial ampla.
- **Princípios:** clareza antes do efeito; cada tela informa o que é demonstração; ações têm resposta visível; hierarquia que continua legível em celular.
- **Filosofia de cor:** azul-noite dá profundidade e confiança; verde-mint/lima identifica início rápido e estado saudável; superfícies azul-ardósia organizam informação sem ruído.
- **Paradigma de layout:** vitrine assimétrica de duas colunas com mockup da consola; seções em faixas e cards horizontais; painel com barra lateral compacta em desktop e navegação empilhada em celular.
- **Assinaturas visuais:** linha de status verde; pequenos rótulos mono com espaçamento técnico; ilustração original abstrata de infraestrutura em cartões escuros.
- **Interação:** navegação SPA, estados hover/focus discretos, copiar exemplos de código e alternar caminhos de documentação.
- **Animação:** transições curtas e suaves (160–220 ms); reduzir movimento para usuários com `prefers-reduced-motion`; nenhum movimento decorativo contínuo que distraia.
- **Tipografia:** Space Grotesk para títulos e interface; DM Mono para códigos, status e metadados; pilhas de sistema como fallback.
- **Essência de marca:** hospedagem simples para criadores de bots e sites que querem começar sem complicação; personalidade direta, cuidadosa e técnica.
- **Voz:** promessas concretas e explicação honesta do estágio do produto. Exemplos: “Seu próximo bot merece um lugar estável.” e “Comece pequeno. Cresça quando precisar.”
- **Wordmark:** NuvemBot em tipografia forte com símbolo simples de nuvem/terminal criado no código, sem texto gerado em imagem.
- **Cor proprietária:** mint luminoso `#92F7C5`, usado com parcimônia sobre o fundo `#08110F`.
