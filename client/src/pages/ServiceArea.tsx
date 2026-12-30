import { useState } from "react";
import { Activity, ArrowRight, ArrowUpRight, Bot, Code2, Globe2, HardDrive, Info, Layers3, LoaderCircle, Play, RefreshCw, ShieldCheck, Square } from "lucide-react";
import { toast } from "sonner";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import MarketingLayout from "../components/MarketingLayout";
import AdminLoginPanel from "../components/AdminLoginPanel";

type Props = { type: "bot" | "site" };
const nav = [{ href: "/painel", label: "Visão geral" }, { href: "/bots", label: "Meus bots" }, { href: "/sites", label: "Meus sites" }, { href: "/documentacao", label: "API & docs" }];

export default function ServiceArea({ type }: Props) {
  return type === "bot" ? <BotServiceArea /> : <SiteServiceArea />;
}

function WorkspaceSidebar({ active }: { active: string }) {
  return <aside className="console-sidebar"><div className="console-workspace"><span className="workspace-avatar">N</span><div><strong>Meu espaço</strong><small>CONTA DO PROPRIETÁRIO</small></div></div><span className="console-section-label">WORKSPACE</span><nav className="console-nav">{nav.map(({ href, label }) => <Link key={href} href={href} className={`console-nav-link ${href === active ? "console-nav-active" : ""}`}>{href === "/bots" ? <Bot size={17} /> : href === "/sites" ? <Globe2 size={17} /> : href === "/documentacao" ? <Code2 size={17} /> : <Layers3 size={17} />}{label}</Link>)}</nav><div className="console-side-bottom"><div className="side-help"><ShieldCheck size={16} /><span>Controles protegidos</span></div></div></aside>;
}

function BotServiceArea() {
  const auth = useAuth();
  const utils = trpc.useUtils();
  const overview = trpc.discloud.overview.useQuery(undefined, { enabled: auth.isAuthenticated, retry: false, refetchInterval: 30_000 });
  const deploy = trpc.discloud.deploy.useMutation({
    onSuccess: async result => {
      toast.success(result.online ? "Bot enviado e confirmado online na Discloud." : "Deploy recebido pela Discloud; o estado será atualizado em instantes.");
      await utils.discloud.overview.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const start = trpc.discloud.start.useMutation({ onSuccess: async () => { toast.success("Solicitação de início enviada."); await utils.discloud.overview.invalidate(); }, onError: error => toast.error(error.message) });
  const stop = trpc.discloud.stop.useMutation({ onSuccess: async () => { toast.success("Solicitação de parada enviada."); await utils.discloud.overview.invalidate(); }, onError: error => toast.error(error.message) });
  const restart = trpc.discloud.restart.useMutation({ onSuccess: async () => { toast.success("Solicitação de reinício enviada."); await utils.discloud.overview.invalidate(); }, onError: error => toast.error(error.message) });
  const [refreshing, setRefreshing] = useState(false);
  const busy = deploy.isPending || start.isPending || stop.isPending || restart.isPending;
  const data = overview.data;
  const managedBot = data?.bot?.managed ? data.bot : null;
  const forbidden = overview.error?.data?.code === "FORBIDDEN";

  const launchDeployment = () => {
    const action = managedBot ? "Isso atualizará o código do bot NuvemBot e reiniciará a aplicação existente." : "Isso criará uma nova aplicação de bot na sua conta Discloud, usando 100 MB de RAM.";
    if (window.confirm(`${action}\n\nO bot será um template Node.js simples com /ping. Continuar?`)) deploy.mutate(undefined);
  };
  const refresh = async () => {
    setRefreshing(true);
    try { await overview.refetch(); } finally { setRefreshing(false); }
  };
  const perform = (action: "start" | "stop" | "restart") => {
    if (action === "start") start.mutate(undefined);
    if (action === "stop") stop.mutate(undefined);
    if (action === "restart") restart.mutate(undefined);
  };

  return <MarketingLayout active="/painel" compact>
    <div className="console-wrap container-wide">
      <WorkspaceSidebar active="/bots" />
      <section className="console-main">
        <div className="console-breadcrumb"><Link href="/painel">Workspace</Link><span>/</span><strong>Meus bots</strong><span className="console-breadcrumb-status"><i /> DISCLOUD</span></div>
        <div className="console-welcome"><div><span className="section-kicker">BOT NODE.JS · PROPRIETÁRIO</span><h1>Seu bot, <span className="heading-muted">sob controle.</span></h1><p>Gerencie um bot Discord simples hospedado na sua conta Discloud.</p></div>{auth.isAuthenticated && <button className="button button-small" onClick={refresh} disabled={refreshing || overview.isFetching}>{refreshing || overview.isFetching ? <LoaderCircle size={15} className="spin" /> : <RefreshCw size={15} />} Atualizar estado</button>}</div>

        <div className="demo-notice"><Info size={17} /><div><strong>Integração restrita à conta do proprietário.</strong><span>O NuvemBot só gera este bot Node.js predefinido com /ping. Não aceita ZIPs enviados, código arbitrário, outras linguagens nem apps de terceiros.</span></div></div>

        {auth.loading ? <div className="console-panel bot-login-panel"><LoaderCircle size={18} className="spin" /><span>Verificando sua sessão segura…</span></div> : !auth.isAuthenticated ? <AdminLoginPanel title="Acesse o painel do bot" description="Entre com sua conta Discord autorizada. O acesso é limitado ao ID configurado como proprietário." /> : forbidden ? <div className="console-panel bot-login-panel"><ShieldCheck size={20} /><div><strong>Esta área é exclusiva do administrador.</strong><p>A sessão atual não tem permissão para acessar a integração.</p></div></div> : overview.isLoading ? <div className="console-panel bot-login-panel"><LoaderCircle size={18} className="spin" /><span>Consultando a API Discloud…</span></div> : overview.error ? <div className="console-panel bot-login-panel bot-error-panel"><Info size={18} /><div><strong>Não foi possível consultar a Discloud.</strong><p>{overview.error.message}</p><button className="bot-action" onClick={refresh}>Tentar novamente</button></div></div> : !data?.configured ? <div className="console-panel bot-login-panel"><div className="service-summary-icon summary-bot"><Bot size={21} /></div><div><span className="section-kicker">CONFIGURAÇÃO PENDENTE</span><h2>Conecte a API da Discloud</h2><p>Configure as credenciais protegidas como variáveis de ambiente no servidor. Não as cole em campos do site ou no chat.</p></div></div> : <>
          <div className="console-metrics bot-metrics">
            <article className="metric-card"><div className="metric-top"><span>CONTA DISCLOUD</span><ShieldCheck size={17} /></div><div className="metric-number metric-setup">{data.account?.username ?? "Conectada"}</div><div className="metric-bottom">Plano: {data.account?.plan ?? "informação indisponível"}</div></article>
            <article className="metric-card"><div className="metric-top"><span>RAM DA CONTA</span><HardDrive size={17} /></div><div className="metric-number">{data.account?.ramUsedMb ?? "—"}<span> MB usados</span></div><div className="metric-bottom">Limite informado: {data.account?.totalRamMb ?? "—"} MB</div></article>
            <article className="metric-card"><div className="metric-top"><span>ESTADO DO BOT</span><Activity size={17} /></div><div className="metric-number metric-setup">{!data.bot ? "Não criado" : !data.bot.managed ? "Revisão necessária" : data.bot.online === true ? "Online" : data.bot.online === false ? "Offline" : "Verificando"}</div><div className="metric-bottom"><span className={`metric-dot ${managedBot?.online ? "dot-green" : "dot-yellow"}`} />{managedBot?.online ? "Estado informado pela Discloud" : "Sem confirmação de execução"}</div></article>
          </div>

          {data.bot && !data.bot.managed ? <div className="console-panel bot-warning-panel"><Info size={18} /><div><strong>Existe um app com o identificador reservado, mas ele não foi criado pelo NuvemBot.</strong><p>Nenhuma ação foi executada. Renomeie ou revise a aplicação diretamente na Discloud antes de tentar novamente.</p></div></div> : <article className="console-panel bot-control-panel">
            <div className="panel-heading"><div><span className="section-kicker">APLICATIVO DISCLOUD</span><h2>{managedBot?.name ?? "Bot Discord NuvemBot"}</h2></div>{managedBot ? <span className={`project-status ${managedBot.online ? "bot-status-online" : managedBot.online === false ? "bot-status-offline" : "status-preview"}`}><i />{managedBot.online === true ? "ONLINE" : managedBot.online === false ? "OFFLINE" : "ESTADO PENDENTE"}</span> : <span className="project-status status-preview"><i />NÃO CRIADO</span>}</div>
            <div className="bot-detail-list">
              {managedBot && <div className="detail-stat"><span>ID do aplicativo</span><strong>{managedBot.id}</strong></div>}
              <div className="detail-stat"><span>Runtime</span><strong>Node.js · 100 MB</strong></div>
              <div className="detail-stat"><span>Comando incluído</span><strong>/ping</strong></div>
              {managedBot?.memory && <div className="detail-stat"><span>Memória atual</span><strong>{managedBot.memory}</strong></div>}
              {managedBot?.cpu && <div className="detail-stat"><span>CPU atual</span><strong>{managedBot.cpu}</strong></div>}
            </div>
            <div className="bot-controls">
              {!managedBot ? <button className="button button-primary button-small" onClick={launchDeployment} disabled={busy || !data.botTokenConfigured}>{deploy.isPending ? <LoaderCircle size={15} className="spin" /> : <Bot size={15} />} Criar bot na Discloud</button> : <>
                <button className="bot-action bot-action-primary" onClick={() => perform("start")} disabled={busy || managedBot.online === true}><Play size={14} /> Iniciar</button>
                <button className="bot-action bot-action-danger" onClick={() => perform("stop")} disabled={busy || managedBot.online === false}><Square size={14} /> Parar</button>
                <button className="bot-action" onClick={() => perform("restart")} disabled={busy}><RefreshCw size={14} /> Reiniciar</button>
                <button className="button button-small" onClick={launchDeployment} disabled={busy || !data.botTokenConfigured}>{deploy.isPending ? <LoaderCircle size={14} className="spin" /> : <RefreshCw size={14} />} Atualizar bot</button>
              </>}
            </div>
            {!data.botTokenConfigured && <p className="detail-caption">Para criar ou atualizar o bot, falta o token Discord na configuração protegida do servidor. Nenhuma credencial é solicitada nesta tela.</p>}
          </article>}

          <div className="console-panel bot-plan-note"><Info size={16} /><div><strong>Limites do provedor</strong><p>O plano Free da Discloud informa 1 bot e 100 MB. O auto-restart exige Platinum ou superior; por isso esta integração não o ativa nem promete disponibilidade contínua. O bot precisa estar convidado ao servidor Discord com os escopos `bot` e `applications.commands`; comandos globais podem levar algum tempo para aparecer.</p></div></div>
        </>}

        <div className="console-footer-note"><ShieldCheck size={15} /><span>Tokens ficam no backend e no ambiente do bot Discloud; não são mostrados no painel.</span><Link href="/documentacao">Ver API <ArrowUpRight size={13} /></Link></div>
      </section>
    </div>
  </MarketingLayout>;
}

function SiteServiceArea() {
  return <MarketingLayout compact>
    <div className="console-wrap container-wide"><WorkspaceSidebar active="/sites" />
      <section className="console-main"><div className="console-breadcrumb"><Link href="/painel">Workspace</Link><span>/</span><strong>Meus sites</strong><span className="console-breadcrumb-status"><i /> DEMONSTRAÇÃO</span></div><div className="console-welcome"><div><span className="section-kicker">ÁREA DE SERVIÇO</span><h1>Seus sites <span className="heading-muted">em um só lugar.</span></h1><p>Uma visão simples para acompanhar projetos web.</p></div></div>
        <div className="demo-notice"><Info size={17} /><div><strong>Hospedagem de sites ainda demonstrativa.</strong><span>A integração atual cobre apenas um bot Discord Node.js pela Discloud. Uploads de sites e arquivos de projeto não estão conectados.</span></div></div>
        <article className="service-summary-card"><div className="service-summary-icon summary-site"><Globe2 size={23} /></div><div className="service-summary-copy"><span className="section-kicker">EXEMPLO DE PROJETO</span><h2>meu-primeiro-site</h2><p>Site estático · Ambiente de demonstração</p></div><span className="project-status status-preview"><i /> Prévia</span></article>
        <div className="service-detail-grid"><article className="console-panel"><div className="panel-heading"><div><span className="section-kicker">RECURSOS DO PROJETO</span><h2>Visão rápida</h2></div><HardDrive size={17} className="panel-heading-icon" /></div><div className="detail-stat"><span>Espaço de arquivo de exemplo</span><strong>64 MB <small>/ 100 MB</small></strong></div><p className="detail-caption">Os números acima são fictícios e não representam armazenamento usado.</p></article><article className="console-panel"><div className="panel-heading"><div><span className="section-kicker">ESCOPO ATUAL</span><h2>O que está ativo</h2></div><ShieldCheck size={17} className="panel-heading-icon" /></div><ul className="activation-list"><li><span className="activation-number">01</span><span>Controle de um bot Node.js pela conta Discloud do proprietário</span></li><li><span className="activation-number">02</span><span>Hospedagem de sites com upload segue fora desta integração</span></li></ul></article></div>
        <div className="service-next"><div><span className="section-kicker">VOLTAR AO BOT</span><strong>Gerencie o bot Node.js pela Discloud.</strong></div><Link href="/bots" className="text-link">Ir para bots <ArrowRight size={15} /></Link></div>
        <div className="console-footer-note"><Info size={15} /><span>Não envie arquivos de sites: esta área continua sendo apenas uma demonstração.</span><Link href="/documentacao">Ver API <ArrowUpRight size={13} /></Link></div>
      </section>
    </div>
  </MarketingLayout>;
}
