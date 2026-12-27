import { FiltrosPagina } from "./FiltrosPagina";
import type { Painel } from "./usarPainel";
import { ArrowRight, Check, Clock3, Edit3 } from "lucide-react";
import { formatarReais } from "@/dominio/formatacao";
import { formatarData } from "@/dominio/formatacao";
import {TermoAnterior} from "./TermoAnterior";
import {requisitar} from "@/infraestrutura/gestao";
import { useEffect,useState } from "react";
import { PaginacaoLista, paginarLista } from "./PaginacaoLista";

import {
  FotoAnimal,
  CabecalhoPagina,
  ListaVazia,
} from "@/interface/componentes";
import { statusColor } from "@/interface/catalogo";
import { useLote } from "./LoteTriagens";

export function Adocoes(painel: Painel) {
  const lote = useLote(painel, [], true);
  const [detalheAberto, abrirDetalhe] = useState<string | null>(null);
  const {
    abrirJanela,
    buscarAnimal,
    buscarCandidatura,
    buscarVoluntario,
    adoptionList,
    concluirAdocao,
  } = painel;
  const autorizado=painel.somenteLeitura && painel.podeGerenciar("adocoes");
  const [pagamentos,registrar]=useState<Record<string,string>>({});
  useEffect(()=>{
    if(!autorizado)return;
    let ativo=true;
    requisitar("/api/termos-adocao/concluidas").then(r=>r.json()).then(({termos})=>{
      if(ativo) registrar(Object.fromEntries(termos.map((t:{formulario:string;pago:string})=>[t.formulario,t.pago])));
    }).catch(()=>{if(ativo)painel.avisar("Não foi possível consultar os termos. Atualize a página.");});
    return ()=>{ativo=false};
  },[autorizado,painel.data]);
  const referencia = (item: (typeof adoptionList)[number]) => Math.max(
    Date.parse(item.adoptedAt) || 0,
    Date.parse(item.feeDate) || 0,
    Date.parse(buscarCandidatura(item.applicationId)?.createdAt ?? "") || 0,
  );
  const ordenadas = [...adoptionList].reverse().sort((a, b) =>
    Number(b.status === "taxa_pendente") - Number(a.status === "taxa_pendente") || referencia(b) - referencia(a),
  );
  const paginacao = paginarLista(ordenadas, painel);
  return (
    <>
      <CabecalhoPagina
        title="Adoções"
        description={painel.somenteLeitura ? "Adoções com data registrada no pós-adoção da planilha." : "Acompanhe a taxa e a conclusão de cada processo de adoção."}
      />
      {lote.barra}
      <FiltrosPagina
        painel={painel}
        statuses={["todos", "taxa_pendente", "concluida"]}
        labels={["Todos", "Em andamento", "Concluídas"]}
        count={`${adoptionList.length} processos`}
      />
      <div className="adoption-grid">
        {paginacao.visiveis.map((a) => {
          const codigo=a.registroPosAdocao?.formulario??"";
          const pago=autorizado && pagamentos[codigo];
          return (
          <article className="panel adoption-card" key={a.id}>
            <div className="adoption-top">
              <div className="adoption-pet">
                <FotoAnimal pet={buscarAnimal(a.petId)} />
                <div>
                  <small>{a.registroPosAdocao?.formulario || buscarAnimal(a.petId)?.code}</small>
                  <h3>{a.registroPosAdocao?.animal ?? buscarAnimal(a.petId)?.name}</h3>
                  <span>{a.registroPosAdocao?.tutor || buscarCandidatura(a.applicationId)?.name || "Família não informada"}</span>
                </div>
              </div>
              <span className={`badge ${statusColor[a.status]}`}>
                {a.status === "concluida" ? "Concluída" : "Em andamento"}
              </span>
            </div>
            <div className="adoption-steps">
              <span className={a.applicationId ? "done" : ""}>
                {a.applicationId ? <Check size={14} /> : <Clock3 size={14} />} {a.applicationId ? "Triagem" : "Triagem sem vínculo"}
              </span>
              <i />
              <span className={pago==="Sim" || a.feeStatus === "paga" || a.feeStatus === "dispensada" ? "done" : ""}>
                {pago==="Sim" || a.feeStatus === "paga" || a.feeStatus === "dispensada" ? (
                  <Check size={14} />
                ) : (
                  <Clock3 size={14} />
                )}{" "}
                {a.feeStatus === "dispensada" ? "Taxa dispensada" : "Taxa"}
              </span>
              <i />
              <span className={a.status === "concluida" ? "done" : ""}>
                {a.status === "concluida" ? (
                  <Check size={14} />
                ) : (
                  <Clock3 size={14} />
                )}{" "}
                Adoção
              </span>
            </div>
            <div className="adoption-details">
              <span>
                Taxa <strong>{painel.somenteLeitura && a.feeStatus !== "dispensada" ? "Não informada" : formatarReais(a.fee)}</strong>
              </span>
              <span>
                Pagamento{" "}
                <strong>{pago==="Sim"?"Pago":pago==="Não" && a.feeStatus!=="dispensada"?"Não pago":a.feeStatus === "dispensada" ? "Dispensado" : a.feeStatus === "paga" ? "Pago" : painel.somenteLeitura ? "Sem registro" : "Pendente"}</strong>
              </span>
              <span>
                {painel.somenteLeitura ? "Data da adoção " : "Responsável "}
                <strong>{painel.somenteLeitura ? formatarData(a.adoptedAt) : buscarVoluntario(a.volunteerId)?.name ?? "Responsável anterior"}</strong>
              </span>
            </div>
            <div className="adoption-actions" style={{flexWrap:"wrap"}}>
              {autorizado && a.status==="concluida" && (codigo ?
                <TermoAnterior key={codigo} codigo={codigo} animal={a.registroPosAdocao!.animal} adocao={a.id} data={a.adoptedAt}
                  existente={!!pago} salvo={v=>{registrar(prev=>({...prev,[codigo]:v}));painel.avisar("Termo salvo em "+codigo);}}/> :
                <small>Sem número de formulário para anexar o termo.</small>)}
              {!painel.somenteLeitura && a.feeStatus !== "dispensada" && <button
                className="outline-btn"
                onClick={() => abrirJanela({ type: "fee", item: a })}
              >
                <Edit3 size={15} /> {a.feeRecorded || a.feeDate ? "Editar taxa" : "Registrar taxa"}
              </button>}
              {a.status === "concluida" && painel.podeGerenciar("acompanhamentos") ? (
                <button
                  className="soft-btn"
                  onClick={() => painel.navegar("followups", { caso: a.id }, "Voltar às adoções")}
                >
                  Acompanhar <ArrowRight size={15} />
                </button>
              ) : a.status === "concluida" ? (
                <button className="soft-btn" type="button" aria-expanded={detalheAberto === a.id} onClick={() => abrirDetalhe(detalheAberto === a.id ? null : a.id)}>
                  Visualizar detalhes <ArrowRight size={15} />
                </button>
              ) : (
                <button
                  className="primary-btn small-btn"
                  onClick={() => concluirAdocao(a)}
                >
                  Concluir adoção <Check size={15} />
                </button>
              )}
            </div>
            {detalheAberto === a.id && <div className="adoption-expanded">
              <span>Adoção concluída em <strong>{formatarData(a.adoptedAt)}</strong></span>
              <span>Pagamento registrado em <strong>{formatarData(a.feeDate)}</strong></span>
              <span>Responsável pelo acompanhamento <strong>{painel.buscarVoluntario(a.followupVolunteerId ?? "")?.name ?? "A definir"}</strong></span>
            </div>}
          </article>);})}
      </div>
      {adoptionList.length === 0 && (
        <ListaVazia text="Nenhuma adoção encontrada." />
      )}
      <PaginacaoLista nome="adoções" total={ordenadas.length} {...paginacao} />
    </>
  );
}
