import { ArrowDownRight, ArrowRight, ArrowUpRight, Bot, Check, ChevronDown, Code2, Cpu, Globe2, HardDrive, Layers3, LockKeyhole, Rocket, Server, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import MarketingLayout from "../components/MarketingLayout";

const faqs = [
  { q: "O que cabe no teste grátis?", a: "A oferta proposta é de até 100 MB para começar com um bot ou um site. Os limites e a disponibilidade final precisam ser confirmados antes do lançamento comercial." },
  { q: "Posso hospedar um bot e um site ao mesmo tempo?", a: "Os planos pagos serão definidos pela equipe. Nesta demonstração, as telas mostram o fluxo planejado, mas não criam nem executam ambientes reais." },
  { q: "A API já está disponível?", a: "A página de documentação apresenta um contrato inicial ilustrativo. As rotas, autenticação e chaves de produção ainda precisam ser implementadas." },
  { q: "O site enviado já fica no ar?", a: "Ainda não. Upload, deploy, DNS, execução isolada de bots e monitoramento precisam ser conectados antes de oferecer hospedagem operacional." },
];

const features = [
  { icon: Bot, title: "Bots sem complicação", text: "Uma base pronta para organizar seus bots, acompanhar cada projeto e crescer no seu ritmo.", tag: "Bots" },
  { icon: Globe2, title: "Sites em um só lugar", text: "De landing pages a pequenos projetos: uma experiência pensada para publicar com menos atrito.", tag: "Sites" },
  { icon: Code2, title: "API para integrar", text: "Uma área de documentação clara para conectar suas ferramentas quando a API estiver ativa.", tag: "API" },
];

export default function Home() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  return (
    <MarketingLayout active="/">
      <section className="hero container-wide">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-spark"><Sparkles size={13} /></span> Hospedagem que acompanha suas ideias</div>
          <h1>Seu próximo bot merece <span className="text-gradient">um lugar na nuvem.</span></h1>
          <p className="hero-lead">Hospede bots e sites com uma experiência simples, painel direto ao ponto e uma API pensada para quem constrói.</p>
          <div className="hero-ctas"><Link className="button button-primary" href="/planos#teste">Conhecer o teste grátis <ArrowUpRight size={17} /></Link><Link className="button button-outline" href="/documentacao"><Code2 size={16} /> Explorar a API</Link></div>
          <div className="hero-proof"><span className="proof-check"><Check size={13} /></span><span>Comece com até <strong>100 MB grátis</strong></span><span className="proof-divider" /><span>Para um bot ou site</span></div>
        </div>
        <div className="hero-visual-wrap">
          <div className="hero-glow" />
          <div className="hero-visual-card"><img src="/manus-storage/public/async-images/hFhbsi3mziVArRsZiPGDsz/image-1.webp" alt="Ilustração abstrata de módulos de servidor conectados por uma rede verde em nuvem" />
            <div className="visual-shade" />
            <div className="visual-label"><span className="mini-status" /> AMBIENTE DE APRESENTAÇÃO</div>
            <div className="visual-caption"><span>Uma base para seus próximos projetos</span><span className="visual-caption-icon"><ArrowDownRight size={17} /></span></div>
          </div>
          <div className="floating-card floating-top"><span className="floating-icon"><Zap size={15} /></span><div><small>COMECE LEVE</small><strong>100 MB para testar</strong></div></div>
          <div className="floating-card floating-bottom"><span className="floating-icon floating-icon-alt"><Layers3 size={15} /></span><div><small>BOTS + SITES</small><strong>Uma central só</strong></div><ArrowUpRight size={15} className="floating-arrow" /></div>
          <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
        </div>
      </section>

      <div className="container-wide"><div className="value-strip"><span className="value-intro">O essencial para tirar um projeto do papel</span><div><Server size={16} /><span>Hospedagem de bots</span></div><div><Globe2 size={16} /><span>Hospedagem de sites</span></div><div><Code2 size={16} /><span>API & documentação</span></div></div></div>

      <section className="section container-wide" id="solucoes">
        <div className="section-heading"><div><span className="section-kicker">FEITO PARA QUEM FAZ</span><h2>Menos configuração.<br /><span className="heading-muted">Mais tempo criando.</span></h2></div><p>Uma ideia só precisa de um ponto de partida claro. O NuvemBot reúne as peças para você focar no que quer colocar no ar.</p></div>
        <div className="feature-grid">{features.map(({ icon: Icon, title, text, tag }) => <article className="feature-card" key={title}><div className="feature-top"><span className="feature-icon"><Icon size={19} /></span><span className="feature-tag">{tag}</span></div><h3>{title}</h3><p>{text}</p><Link href={tag === "API" ? "/documentacao" : tag === "Bots" ? "/bots" : "/sites"} className="text-link">Saiba mais <ArrowRight size={15} /></Link></article>)}</div>
      </section>

      <section className="trial-section container-wide" id="teste">
        <div className="trial-panel"><div className="trial-orb" /><div className="trial-copy"><span className="section-kicker section-kicker-dark">COMECE SEM CUSTO</span><h2>Seu primeiro projeto.<br />Seus primeiros <span>100 MB.</span></h2><p>Experimente a proposta do NuvemBot com espaço para um bot ou site. Sem compromisso para conhecer a experiência.</p><div className="trial-points"><span><Check size={14} /> Até 100 MB de espaço</span><span><Check size={14} /> Um projeto para começar</span><span><Check size={14} /> Bots ou sites</span></div><Link href="/painel" className="button button-dark">Ver painel de demonstração <ArrowUpRight size={16} /></Link></div><div className="trial-meter"><div className="meter-label"><span>ESPAÇO DE TESTE</span><span>100 MB</span></div><div className="meter-shell"><div className="meter-fill" /></div><div className="meter-ends"><span>0 MB</span><span>Limite proposto</span></div><div className="trial-note"><HardDrive size={15} /><span>A oferta de teste precisa ser ativada na infraestrutura final.</span></div></div></div>
      </section>

      <section className="section plans-preview container-wide"><div className="section-heading section-heading-tight"><div><span className="section-kicker">PLANOS SIMPLES</span><h2>Comece pequeno.<br /><span className="heading-muted">Cresça no seu tempo.</span></h2></div><Link href="/planos" className="text-link">Comparar planos <ArrowRight size={15} /></Link></div><div className="plan-preview-grid"><article className="mini-plan"><span className="plan-label">PARA EXPERIMENTAR</span><h3>Teste grátis</h3><div className="mini-price">R$ 0 <span>/ para começar</span></div><p>Até 100 MB para um projeto.</p><Link href="/planos#teste" className="mini-plan-link">Ver detalhes <ArrowRight size={14} /></Link></article><article className="mini-plan mini-plan-featured"><span className="plan-label">PARA SEUS BOTS</span><h3>Bot Start</h3><div className="mini-price">R$ 29<span>,90 / mês*</span></div><p>Mais espaço para colocar seus bots em ordem.</p><Link href="/planos" className="mini-plan-link">Conhecer plano <ArrowRight size={14} /></Link></article><article className="mini-plan"><span className="plan-label">PARA PUBLICAR</span><h3>Sites Pro</h3><div className="mini-price">R$ 49<span>,90 / mês*</span></div><p>Recursos para seus projetos web crescerem.</p><Link href="/planos" className="mini-plan-link">Conhecer plano <ArrowRight size={14} /></Link></article></div><p className="price-footnote">*Valores de exemplo para esta apresentação. Preços, limites e recursos comerciais não foram confirmados.</p></section>

      <section className="api-banner container-wide"><div className="api-banner-copy"><span className="section-kicker">PARA QUEM CONSTRÓI</span><h2>Uma API clara desde o primeiro endpoint.</h2><p>Explore o formato proposto para gerenciar seus projetos e conectar seu fluxo.</p><Link href="/documentacao" className="button button-outline">Abrir documentação <ArrowUpRight size={16} /></Link></div><div className="code-window"><div className="code-window-top"><div className="window-dots"><i /><i /><i /></div><span>requisição ilustrativa</span><span className="code-method">GET</span></div><pre><code><span className="code-purple">curl</span> https://api.nuvembot.com/v1/projects \<br />  -H <span className="code-green">"Authorization: Bearer SUA_CHAVE"</span></code></pre><div className="code-result"><span className="code-result-dot" /> Exemplo de contrato — não é uma rota ativa</div></div></section>

      <section className="section faq-section container-wide"><div className="faq-intro"><span className="section-kicker">SEM LETRAS MIÚDAS</span><h2>Bom saber<br /><span className="heading-muted">antes de começar.</span></h2><p>Estamos mostrando uma proposta de produto. Preferimos dizer com clareza o que já está pronto e o que ainda vem pela frente.</p></div><div className="faq-list">{faqs.map((faq, index) => <article className={`faq-item ${openFaq === index ? "faq-open" : ""}`} key={faq.q}><button onClick={() => setOpenFaq(openFaq === index ? null : index)} aria-expanded={openFaq === index}><span>{faq.q}</span><ChevronDown size={18} /></button>{openFaq === index && <p>{faq.a}</p>}</article>)}</div></section>

      <section className="bottom-cta container-wide"><div><span className="section-kicker">NUVEMBOT · PRÉVIA</span><h2>Conheça a experiência antes de lançar.</h2></div><Link href="/painel" className="button button-primary">Abrir painel demo <ArrowUpRight size={16} /></Link></section>
    </MarketingLayout>
  );
}
