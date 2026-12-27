import { FiltrosPagina } from "./FiltrosPagina";
import type { Painel } from "./usarPainel";
import { Plus } from "lucide-react";
import { dataRelativa, formatarData } from "@/dominio/formatacao";
import { marcosAcompanhamento, nomeDoControle, prazoDoAcompanhamento } from "@/dominio/notificacoes";
import { PaginacaoLista, paginarLista } from "./PaginacaoLista";

import {
  FotoAnimal,
  CabecalhoPagina,
  ListaVazia,
} from "@/interface/componentes";
export function Acompanhamentos(painel: Painel) {
  const {
    abrirJanela,
    buscarAnimal,
    buscarCandidatura,
    followupList,
    ultimoAcompanhamento,
  } = painel;
  const registrosPorAdocao = new Map<string, typeof painel.data.followups>();
  for (const registro of painel.data.followups) {
    const registros = registrosPorAdocao.get(registro.adoptionId) ?? [];
    registros.push(registro);
    registrosPorAdocao.set(registro.adoptionId, registros);
  }
  const prazos = new Map(followupList.map((item) => [item.id, prazoDoAcompanhamento(item, registrosPorAdocao.get(item.id) ?? [])]));
  const limite = dataRelativa(14);
  const ordenadas = [...followupList].reverse().sort((a, b) => {
    const prazoA = prazos.get(a.id);
    const prazoB = prazos.get(b.id);
    const urgenteA = Boolean(prazoA && prazoA <= limite);
    const urgenteB = Boolean(prazoB && prazoB <= limite);
    return Number(urgenteB) - Number(urgenteA) ||
      (prazoA && prazoB ? prazoA.localeCompare(prazoB) : Number(Boolean(prazoB)) - Number(Boolean(prazoA))) ||
      b.adoptedAt.localeCompare(a.adoptedAt);
  });
  const paginacao = paginarLista(ordenadas, painel);
  return (
    <>
      <CabecalhoPagina
        title="Pós-adoção"
        description={painel.somenteLeitura ? "Consulte os contatos e prazos aqui. Para editar, atualize a aba PÓS-ADOÇÃO da planilha e clique em Atualizar dados da planilha." : "Contatos programados para 15 dias, 2, 3 e 6 meses após a adoção."}
        action={!painel.somenteLeitura && followupList.some((a) => {
          const prazo = prazos.get(a.id);
          return prazo && prazo <= dataRelativa();
        }) ? "Novo acompanhamento" : undefined}
        onAction={() => abrirJanela({ type: "followup" })}
      />
      <FiltrosPagina
        painel={painel}
        statuses={["todos", "em_dia", "precisa_acompanhar", ...(painel.somenteLeitura ? ["sem_data"] : [])]}
        labels={["Todos", "Em dia", "Precisa acompanhar", ...(painel.somenteLeitura ? ["Sem data pendente"] : [])]}
        count={`${followupList.length} acompanhamentos`}
      />
      <div className="follow-grid">
        {paginacao.visiveis.map((a) => {
          const last = ultimoAcompanhamento(a.id);
          const marcos = marcosAcompanhamento(a, registrosPorAdocao.get(a.id) ?? []);
          const proximo = prazos.get(a.id);
          const due = Boolean(proximo && proximo <= dataRelativa(14));
          const semData = Boolean(a.controlesPlanilha && !proximo);
          const status = semData ? "Sem data pendente" : !proximo ? "Concluído" : due ? "Acompanhar" : "Em dia";
          return (
            <article className="panel follow-card" key={a.id}>
              <div className="follow-top">
                <div className="follow-pet">
                  <FotoAnimal pet={buscarAnimal(a.petId)} />
                  <div>
                    <h3>{a.registroPosAdocao?.animal ?? buscarAnimal(a.petId)?.name}</h3>
                    <small>
                      {a.registroPosAdocao?.formulario || buscarAnimal(a.petId)?.code || "Pós-adoção"} · {a.adoptedAt ? `adotado em ${formatarData(a.adoptedAt)}` : "data da adoção não informada"}
                    </small>
                  </div>
                </div>
                <span className={`badge ${semData ? "blue" : due ? "amber" : "mint"}`}>{status}</span>
              </div>
              <div className="follow-body">
                <div>
                  <span>Família adotante</span>
                  <strong>{a.registroPosAdocao?.tutor || buscarCandidatura(a.applicationId)?.name || "Não informada"}</strong>
                </div>
                <div>
                  <span>{a.controlesPlanilha ? "Contato realizado" : "Último contato"}</span>
                  <strong>{a.controlesPlanilha ? last ? "Registrado" : "Sem registro" : formatarData(last?.date)}</strong>
                </div>
                <div>
                  <span>Próximo contato</span>
                  <strong>
                    {proximo ? formatarData(proximo) : semData ? "Sem data agendada" : "Quatro etapas concluídas"}
                  </strong>
                </div>
              </div>
              {marcos.length > 0 && <div className="follow-milestones">{marcos.map((marco) => <span key={marco.meses} className={marco.registro ? "done" : ""}>{nomeDoControle(a, marco.meses)}{marco.data && (!marco.registro || a.controlesPlanilha) ? ` · ${formatarData(marco.data)}` : ""}{marco.registro && " · registrado"}</span>)}</div>}
              {last?.wellbeing && <p className="follow-note">“{last.wellbeing}”</p>}
              <div className="follow-actions">
                <button
                  className="outline-btn"
                  onClick={() => abrirJanela({ type: "history", item: a })}
                >
                  Ver histórico
                </button>
                {!painel.somenteLeitura && proximo && proximo <= dataRelativa() && <button
                  className="primary-btn small-btn"
                  onClick={() =>
                    abrirJanela({ type: "followup", adoptionId: a.id })
                  }
                >
                  <Plus size={15} /> Registrar contato
                </button>}
              </div>
            </article>
          );
        })}
      </div>
      {followupList.length === 0 && (
        <ListaVazia text="Nenhum acompanhamento encontrado para estes filtros." />
      )}
      <PaginacaoLista nome="acompanhamentos" total={ordenadas.length} {...paginacao} />
    </>
  );
}
