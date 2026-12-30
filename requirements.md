# Requisitos do produto — NuvemBot

## Objetivo
Manter uma primeira versão navegável, em português brasileiro, para uma plataforma de hospedagem de bots e sites, com vitrine comercial, planos editáveis, painel do proprietário e área de API/documentação. A operação real desta etapa fica limitada à gestão de um único bot Discord Node.js predefinido do proprietário pela API Discloud.

## Escopo solicitado
- Explicar hospedagem de bots e sites e apresentar os caminhos de uso.
- Exibir planos com conteúdo fácil de substituir; preços ainda não foram definidos pelo negócio.
- Manter rotas para vitrine, painel, documentação de API e áreas de bots/sites.
- Apresentar o teste grátis de até 100 MB como proposta comercial, não como serviço ativo.
- Hospedar o bot na Discloud Free, exclusivamente como `TYPE=bot`, `RAM=100`, com comando slash `/ping`; gerar pacote fixo separado para esse bot.
- Hospedar o site/painel separadamente, preparado para implantação gratuita no Render usando o servidor Node/Express existente. A Discloud não será usada para hospedar o site.
- Substituir o login Manus/senha por Discord OAuth2 (`identify` apenas), permitindo acesso administrativo somente ao ID configurado em `OWNER_DISCORD_ID`. O formulário não pede token da Discloud nem senha da conta Discord.
- Implementar Authorization Code com `state` e PKCE S256, trocar o código exclusivamente no backend e validar o ID por `/users/@me`. Proteger a sessão por cookie assinado HttpOnly de 12 horas; rotacionar `DISCORD_CLIENT_SECRET` ou `OWNER_DISCORD_ID` invalida as sessões anteriores.
- Configurar `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI` e `OWNER_DISCORD_ID` sem valores no `.env.example` e no Blueprint do Render. O redirect URI deve coincidir com a URL cadastrada no Developer Portal.
- Integrar a área de bots à conta Discloud do proprietário pela API oficial no backend.
- Restringir os controles de integração ao proprietário autenticado pelo Discord. `DISCLOUD_API_TOKEN`, `DISCORD_BOT_TOKEN` e `DISCORD_CLIENT_SECRET` não podem aparecer no navegador, logs, repositório ou ZIPs. O token Discloud permanece somente no servidor e o token do bot é encaminhado à variável de ambiente correspondente na Discloud.
- Não oferecer upload nem execução de ZIPs fornecidos por usuários, código arbitrário, runtimes de outras linguagens, hospedagem geral de sites com arquivos ou gestão de aplicações externas não criadas para esse bot.
- Não apagar aplicações pela integração. Em caso de apps com nome de identificação duplicado, falhar sem agir em uma app ambígua.
- Priorizar experiência responsiva em desktop e celular e manter navegação em português.

## Transparência e limites
- “NuvemBot”, planos, preços, métricas, serviços e respostas demonstrativas continuam sendo conteúdo provisório onde não houver integração real.
- A Discloud Free permite um bot com 100 MB e zero sites. O auto-restart exige Platinum ou superior. Não configurar o pacote do bot como site nem prometer uptime ou recuperação automática.
- O site/painel deve ser implantado separadamente no Render; a conta externa precisa receber os quatro valores OAuth Discord e os dois tokens da integração pelo painel seguro do provedor. O ZIP contém somente nomes de variáveis e instruções, nunca seus valores.
- O bot só pode ser declarado online após publicação na Discloud e confirmação de estado real pela API. O deploy do site NuvemBot permanece separado e não é executado automaticamente.
- O teste de 100 MB continua sendo uma oferta proposta; o NuvemBot não provisiona instâncias genéricas, não persiste uploads de clientes e não publica sites enviados.
- Áreas de bots/sites e exemplos da API devem distinguir o fluxo Discloud realmente integrado do contrato ilustrativo e das áreas ainda demonstrativas.
- Não declarar volume de clientes, pagamentos, proteção ou recursos de infraestrutura não comprovados.

## Critérios de aceitação
- Vitrine com proposta de valor, CTA para teste grátis, recursos, planos e perguntas frequentes.
- Rotas independentes para planos, painel, documentação de API e visão de bots/sites.
- Área do bot com estado real da conta Discloud e ações identificadas, protegidas e com feedback; deploy exige ação explícita do proprietário.
- Código gerado para o bot contém somente o template fixo Node.js, `TYPE=bot`, `RAM=100`, sem credenciais ou arquivos do site.
- A tela oferece “Entrar com Discord”; somente a identidade cujo ID corresponde a `OWNER_DISCORD_ID` recebe sessão. Rotas de leitura/controle da Discloud rejeitam chamadas sem sessão válida.
- Cobertura automatizada para configuração OAuth, state/PKCE, validação de issuer, autorização do owner, cookie/sessão, logout, proteção dos endpoints e geração do pacote do bot, sem chamar contas reais.
- ZIP do site pronto para Render e ZIP independente do bot prontos para download, sem `.git`, `node_modules`, arquivos `.env` com valores ou segredos.
- Avisos claros sobre o que é integração ativa, o que é demonstração e quais limitações dependem dos planos dos provedores.
- Boa legibilidade, acessibilidade básica e layout responsivo.
