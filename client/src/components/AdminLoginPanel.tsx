import { MessageCircle, ShieldCheck } from "lucide-react";

type AdminLoginPanelProps = {
  title?: string;
  description?: string;
};

const authMessages: Record<string, string> = {
  setup_required: "O login Discord ainda não foi configurado no servidor. Confira as quatro variáveis OAuth no Render.",
  owner_required: "Esta conta Discord não está autorizada como proprietária do NuvemBot.",
  denied: "A autorização do Discord foi cancelada. Você pode tentar novamente.",
  failed: "Não foi possível validar a conta Discord. Tente novamente mais tarde.",
};

export default function AdminLoginPanel({
  title = "Acesso do administrador",
  description = "Entre com a conta Discord autorizada para acessar os controles protegidos.",
}: AdminLoginPanelProps) {
  const authStatus = new URLSearchParams(window.location.search).get("discord_auth") ?? "";
  const message = authMessages[authStatus];

  return (
    <section className="console-panel admin-login-panel" aria-labelledby="admin-login-title">
      <div className="admin-login-copy">
        <span className="section-kicker"><ShieldCheck size={14} /> ACESSO RESTRITO</span>
        <h2 id="admin-login-title">{title}</h2>
        <p>{description}</p>
        <p>A autorização solicita apenas a identificação básica do Discord. O acesso é liberado somente se o ID corresponder a `OWNER_DISCORD_ID`.</p>
      </div>
      {message && <p className="bot-error-panel" role="alert">{message}</p>}
      <a className="button button-primary button-small" href="/api/auth/discord">
        <MessageCircle size={16} />
        Entrar com Discord
      </a>
    </section>
  );
}
