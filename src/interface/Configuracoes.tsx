import { Administracao } from "./Administracao";
import type { Painel } from "./usarPainel";
import { RotateCcw } from "lucide-react";
import { CabecalhoPagina } from "@/interface/componentes";
export function Configuracoes(painel: Painel) {
  const { restaurarExemplo, compartilhado } = painel;
  return (
    <>
      <CabecalhoPagina
        title="Configurações"
        description="Gerencie os acessos da equipe e consulte a auditoria."
      />
      {!compartilhado && <div className="settings-grid">
        <div className="panel settings-card">
          <div className="setting-icon peach">
            <RotateCcw size={22} />
          </div>
          <h3>Restaurar demonstração</h3>
          <p>
            Volta aos animais, candidaturas e acompanhamentos fictícios
            iniciais.
          </p>
          <button className="outline-btn" onClick={restaurarExemplo}>
            <RotateCcw size={16} /> Restaurar dados
          </button>
        </div>
      </div>}
      <Administracao painel={painel} />
      <p className="footnote">
        {compartilhado
          ? "Dados compartilhados com a equipe."
          : "Os dados desta versão ficam apenas neste navegador."}{" "}
        Não há cobrança nem comunicação real com candidatos.
      </p>
    </>
  );
}
