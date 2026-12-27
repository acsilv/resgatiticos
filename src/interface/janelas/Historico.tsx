import type { Painel } from "../usarPainel";

import { Plus, Edit3, CalendarDays } from "lucide-react";
import { dataRelativa, formatarData } from "@/dominio/formatacao";
import { nomeDoControle, prazoDoAcompanhamento } from "@/dominio/notificacoes";

import { ListaVazia, CabecalhoDialogo } from "@/interface/componentes";

export function Historico(painel: Painel) {
  const { data, modal, abrirJanela, buscarAnimal, buscarVoluntario } = painel;
  if (!modal) return null;
  if (modal.type === "history") {
    const a = modal.item,
      items = data.followups
        .filter((f) => f.adoptionId === a.id)
        .sort((x, y) => y.date.localeCompare(x.date));
    return (
      <>
        <CabecalhoDialogo
          icon={CalendarDays}
          title={`Histórico de ${a.registroPosAdocao?.animal ?? buscarAnimal(a.petId)?.name ?? "adoção"}`}
          subtitle={a.adoptedAt ? `Adoção concluída em ${formatarData(a.adoptedAt)}` : "Data da adoção não informada"}
        />
        <div className="modal-form">
          <div className="timeline">
            {items.length ? (
              items.map((f) => (
                <div className="timeline-item timeline-acompanhamento" key={f.id}>
                  <span className="timeline-dot" />
                  <div>
                    <div className="timeline-head">
                      <strong>
                        {a.controlesPlanilha && f.marcoMeses ? nomeDoControle(a, f.marcoMeses) : `${formatarData(f.date)} · Contato: ${f.contact}`}
                      </strong>
                      {!painel.somenteLeitura && painel.podeGerenciar("acompanhamentos") && <button
                        onClick={() =>
                          abrirJanela({ type: "followup", item: f })
                        }
                      >
                        <Edit3 size={15} /> Editar
                      </button>}
                    </div>
                    <p><strong>Como está o animal:</strong> {f.wellbeing}</p>
                    <small><strong>Problemas:</strong> {f.issues || "Nenhum"}</small>
                    <small><strong>Responsável pelo contato:</strong> {buscarVoluntario(f.volunteerId)?.name ?? f.responsavelContato ?? (painel.somenteLeitura ? "Não informado" : "Responsável anterior")}</small>
                    {f.notes && <small><strong>Observações:</strong> {f.notes}</small>}
                  </div>
                </div>
              ))
            ) : (
              <ListaVazia text="Ainda não há contatos registrados." />
            )}
          </div>
          {!painel.somenteLeitura && painel.podeGerenciar("acompanhamentos") && prazoDoAcompanhamento(a, items) && prazoDoAcompanhamento(a, items) <= dataRelativa() && <div className="modal-footer">
            <button
              className="primary-btn"
              onClick={() =>
                abrirJanela({ type: "followup", adoptionId: a.id })
              }
            >
              <Plus size={16} /> Novo contato
            </button>
          </div>}
        </div>
      </>
    );
  }
  return null;
}
