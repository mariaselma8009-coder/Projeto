import { useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ArrowUpRight, Cloud, Menu, X } from "lucide-react";

type Props = { children: ReactNode; active?: string; compact?: boolean };

const links = [
  { href: "/", label: "Início" },
  { href: "/planos", label: "Planos" },
  { href: "/documentacao", label: "API & docs" },
  { href: "/painel", label: "Painel" },
];

export function Brand({ small = false }: { small?: boolean }) {
  return (
    <Link href="/" className={`brand ${small ? "brand-small" : ""}`} aria-label="NuvemBot — página inicial">
      <span className="brand-mark"><Cloud size={19} strokeWidth={2.15} /></span>
      <span>nuvem<span className="brand-muted">bot</span><i>.</i></span>
    </Link>
  );
}

export default function MarketingLayout({ children, active, compact = false }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [location] = useLocation();
  return (
    <div className="site-shell">
      <div className="demo-ribbon"><span className="ribbon-dot" /> PROTÓTIPO <span className="ribbon-separator">/</span> Vitrine e sites são demonstrativos; a área de bots conecta somente um bot Node.js à conta Discloud do proprietário.</div>
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <nav className={`main-nav ${menuOpen ? "is-open" : ""}`} aria-label="Navegação principal">
            {links.map((item) => {
              const selected = active ? active === item.href : location === item.href;
              return <Link key={item.href} href={item.href} className={`nav-link ${selected ? "nav-active" : ""}`} onClick={() => setMenuOpen(false)}>{item.label}</Link>;
            })}
            <Link href="/planos#teste" className="mobile-cta" onClick={() => setMenuOpen(false)}>Começar grátis <ArrowUpRight size={15} /></Link>
          </nav>
          <div className="header-actions">
            <Link href="/painel" className="login-link">Acessar painel</Link>
            <Link href="/planos#teste" className="button button-primary button-small">Começar grátis <ArrowUpRight size={15} /></Link>
          </div>
          <button className="menu-toggle" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
      </header>
      <main className={compact ? "page-main page-main-compact" : "page-main"}>{children}</main>
      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand"><Brand small /><p>Infraestrutura simples para ideias que merecem sair do papel.</p></div>
          <div className="footer-links"><div><span className="footer-label">EXPLORE</span><Link href="/planos">Planos</Link><Link href="/painel">Painel demo</Link></div><div><span className="footer-label">DESENVOLVEDORES</span><Link href="/documentacao">Documentação API</Link><Link href="/bots">Hospedagem de bots</Link><Link href="/sites">Hospedagem de sites</Link></div></div>
          <div className="footer-bottom"><span>© 2026 NuvemBot · Marca e conteúdo provisórios</span><span>Feito para começar pequeno e crescer com calma.</span></div>
        </div>
      </footer>
    </div>
  );
}
