import { ClipboardCheck, HeartHandshake } from "lucide-react";
import { Adocoes } from "./Adocoes";

import { Triagens } from "./Triagens";
import type { Painel } from "./usarPainel";

const etapas = [
  { pagina: "applications", numero: 1, titulo: "Triagem", descricao: "Formulários e decisões", Icone: ClipboardCheck },
  { pagina: "adoptions", numero: 2, titulo: "Adoção", descricao: "Taxa e conclusão", Icone: HeartHandshake },

] as const;

export function JornadaAdocao(painel: Painel) {
  const quantidades: Record<string, number> = {
    applications: painel.data.applications.filter(a=>!a.arquivadaPainel && a.status !== "arquivada").length,
    adoptions: painel.totalAdocoes,
    followups: painel.completed.length,
  };
  return (
    <div className="jornada-adocao">
      <div className="jornada-intro">
        <span>PROCESSO DE ADOÇÃO</span>
      </div>
      <nav className="jornada-etapas" aria-label="Etapas do processo de adoção">
        {etapas.filter((etapa) => painel.allowedPages.includes(etapa.pagina)).map(({ pagina, numero, titulo, descricao, Icone }) => (
          <button
            key={pagina}
            type="button"
            className={`jornada-etapa ${painel.page === pagina ? "ativa" : ""}`}
            onClick={() => painel.navegar(pagina)}
            aria-current={painel.page === pagina ? "page" : undefined}
          >
            <span className="jornada-icone"><Icone size={19} /></span>
            <span className="jornada-etapa-texto"><strong><span className="jornada-numero">{numero}. </span>{titulo}</strong><small>{descricao}</small></span>
            <span className="jornada-contagem">{quantidades[pagina]}</span>
          </button>
        ))}
      </nav>
      <div className="jornada-conteudo">
        {painel.page === "applications" && <Triagens {...painel} />}
        {painel.page === "adoptions" && <Adocoes {...painel} />}

      </div>
    </div>
  );
}
