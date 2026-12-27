import type { Painel } from "../usarPainel";
import { TermosAdocao } from "../TermosAdocao";
import { useState } from "react";
import { ChevronDown, CheckCircle2 } from "lucide-react";
import "./etapas-aprovacao.css";
import { requisicaoAutorizada } from "@/infraestrutura/autenticacao";

import { ClipboardCheck, Check, ListChecks } from "lucide-react";
import { formatarData } from "@/dominio/formatacao";
import { appStatus } from "@/interface/catalogo";
import { topicos } from "@/dominio/formularioAdocao";
import { codigoFormulario } from "@/dominio/codigoFormulario";

import {
  CabecalhoDialogo,
  Seletor,
  CampoTexto,
  Informacao,
} from "@/interface/componentes";

export function Avaliacao(painel: Painel) {
  const [salvandoFotos, salvar] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [expandido, expandir] = useState(false);
  const [etapa, escolher] = useState("");
  const { data, modal, buscarAnimal } = painel;
  if (!modal) return null;
  if (modal.type === "screening") {
    const a =
        data.applications.find((x) => x.id === modal.item.id) || modal.item,
      p = buscarAnimal(a.petId);
    const conjunta=(a.animaisVinculados?.length??0)>1;
    const nomes=(a.animaisVinculados??[a.petId]).map(id=>buscarAnimal(id)).filter(Boolean).map(x=>x!.name+" · "+x!.code).join(", ");
    const motivoFotos = !painel.podeGerenciar("triagens")
      ? "Peça à coordenação acesso a Triagens."
      : !a.codigo
        ? "Número ausente ou repetido. Confira a coluna A de TRIAGENS e atualize o painel."
        : a.nomeDivergente
          ? `O nome do ${a.codigo} difere entre Forms e TRIAGENS. Confira o número e o nome nas duas abas e atualize o painel.`
          : "";
    const bloqueado = painel.somenteLeitura && !!motivoFotos;
    async function avaliarTriagem(...args: Parameters<Painel["avaliarTriagem"]>) {
      const [fd, ficha, acao] = args;
      if (!painel.somenteLeitura || !["triagem","ajustes","reformulada","aprovada"].includes(acao))
        return painel.avaliarTriagem(...args);
      if (bloqueado) return painel.avisar(motivoFotos);
      if (gravando || salvandoFotos) return;
      setGravando(true);
      try {
        const r = await requisicaoAutorizada("/api/triagens/analise", {
          method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({codigo:ficha.codigo, versao:painel.versaoPlanilha, acao:etapa && acao==="triagem"?"etapa":acao,
            etapa:acao==="triagem" && etapa?etapa:undefined, anterior:ficha.etapaAprovacao ?? ficha.status,
            animal:ficha.petId || fd.get("petId") || "",
            nota:fd.get("notes")??"", criterios:Object.fromEntries(["home","safety","care","fit"].map(k=>[k,fd.has("check_"+k)]))})
        });
        if (!r.ok) throw Error((await r.json()).erro || "Não foi possível salvar a análise.");
        if (acao!=="aprovada") painel.abrirJanela(null);
        escolher("");
        expandir(acao==="aprovada");
        await painel.recarregar().then(()=>painel.avisar("Análise salva no histórico da triagem."),
          ()=>painel.avisar("Análise salva. Atualize o painel para consultar o histórico."));
      } catch(e) { painel.avisar(e instanceof Error ? e.message : "Confira o histórico antes de tentar novamente."); }
      finally { setGravando(false); }
    }
    const aprovada = a.status==="aprovada";
    const opcoes = aprovada ? ["Aguardando retirada","Aguardando taxa","Termo assinado","Adoção concluída","Desistiu"] : ["Desistiu"];
    const statusExtras = painel.somenteLeitura && painel.podeGerenciar("triagens") && !a.arquivadaPainel && (
      <div className="etapas-aprovacao" inert={gravando || salvandoFotos}>
        <button type="button" className="outline-btn" aria-expanded={expandido}
          onClick={()=>{expandir(!expandido);escolher("");}}>Mais status <ChevronDown size={16}/></button>
        {expandido && <section>
          <strong>{aprovada?"Em que etapa está a adoção?":"Antes da aprovação"}</strong>
          {!aprovada && <small>Após aprovar, você poderá registrar taxa, termo e retirada.</small>}
          <div>{opcoes.map(op=><button key={op} type="button" className="outline-btn"
            aria-pressed={etapa===op || (!etapa && a.etapaAprovacao===op)}
            disabled={op===a.etapaAprovacao || (op==="Adoção concluída" && !painel.podeGerenciar("adocoes"))}
            onClick={()=>escolher(op)}>{op}</button>)}</div>
          {aprovada && !painel.podeGerenciar("adocoes") && <small>Para concluir, é preciso ter acesso a Adoções.</small>}
          {etapa && <footer>
            <small>{etapa==="Desistiu"?"A candidatura será encerrada como desistência.":etapa==="Adoção concluída"?
              "Confira o animal e a data antes de confirmar a adoção.":"O status será salvo em TRIAGENS na planilha e no histórico do painel."}</small>
            <button type="button" className="primary-btn" onClick={e=>{
              if (bloqueado) return painel.avisar(motivoFotos);
              if (etapa==="Adoção concluída") {
                window.dispatchEvent(new CustomEvent("concluir-triagem",{detail:a.id}));
                return;
              }
              avaliarTriagem(e.currentTarget.form?new FormData(e.currentTarget.form):new FormData(),a,"triagem");
            }}>{etapa==="Adoção concluída"?"Conferir adoção":etapa==="Desistiu"?"Confirmar desistência":"Salvar status"}</button>
          </footer>}
        </section>}
      </div>
    );
    async function registrarFotos(recebidas:boolean) {
      if (!painel.somenteLeitura || bloqueado || salvandoFotos || recebidas===!!a.checklist.fotosTelas) return;
      salvar(true);
      try {
        const r = await requisicaoAutorizada("/api/triagens/fotos-telas", {
          method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({codigo:a.codigo, recebidas, versao:painel.versaoPlanilha})
        });
        if (!r.ok) throw Error((await r.json()).erro || "Não foi possível registrar as fotos.");
        await painel.recarregar();
        painel.avisar("Confirmação das fotos atualizada.");
      } catch(e) { painel.avisar(e instanceof Error ? e.message : "Confira a confirmação das fotos."); }
      finally { salvar(false); }
    }
    const historico = data.triageEvents.filter((item) => item.applicationId === a.id)
      .sort((primeiro, segundo) => segundo.instante.localeCompare(primeiro.instante));
    const recebimentoLegado = Boolean(a.respostas) && !historico.some((evento) => !evento.statusAnterior && evento.statusNovo === "nova");
    return (
      <>
        <CabecalhoDialogo
          icon={ClipboardCheck}
          title="Triagem de adoção"
          subtitle={`${a.name} deseja adotar ${nomes || a.animalDesejado || "animal a definir"}`}
        />
        <div className="modal-form">
          <div className="candidate-summary"><Informacao label="Código do formulário" value={codigoFormulario(a)} />{a.quemTriou && <Informacao label="Quem triou" value={a.quemTriou} />}<Informacao label={conjunta?"Adoção conjunta":"Animal escolhido"} value={nomes || "A definir"} /><Informacao label="Taxa de adoção" value={conjunta?"Conferir com a coordenação":p?.adocaoEspecial ? "Dispensada · adoção especial" : "R$ 180,00 se aprovada"} /></div>
          {a.codigo && a.status==="adotada" && painel.podeGerenciar("adocoes") && <TermosAdocao codigo={a.codigo}/>}
          {a.respostas?.documento && <div className="candidate-summary"><Informacao label="Documento informado no formulário anterior" value={String(a.respostas.documento)} /></div>}
          {a.respostas && topicos.map((topico) => <section className="historico-triagem" key={topico.titulo} aria-label={topico.titulo}><h3>{topico.titulo}</h3><div className="candidate-summary">{topico.campos.map(([chave, rotulo]) => <Informacao key={chave} label={rotulo} value={Array.isArray(a.respostas?.[chave]) ? (a.respostas[chave] as string[]).join("; ") || "Não informado" : String(a.respostas?.[chave] || "Não informado")} />)}</div></section>)}
          {!a.respostas && <h3 className="form-subtitle">Dados da candidatura</h3>}
          {!a.respostas &&
          <div className="candidate-summary">

            <Informacao label="Recebida em" value={formatarData(a.createdAt)} />
            <Informacao label="E-mail" value={a.email} />
            <Informacao label="Cidade" value={a.cidade || "Não informado"} />
            <Informacao
              label="Já tem gato?"
              value={a.temGato || "Não informado"}
            />
            <Informacao label="Telefone" value={a.phone} />
            <Informacao label="Moradia" value={a.home} />
            <Informacao
              label="Proteção"
              value={
                a.screens === undefined
                  ? "Não informado"
                  : a.screens
                    ? "Informou que possui"
                    : "Ainda não possui"
              }
            />
            <Informacao label="Experiência" value={a.experience} />
            <Informacao label="Motivação" value={a.motivation} />
          </div>}
          <section className="historico-triagem" aria-label="Histórico da triagem">
            <h3>Histórico da triagem</h3>
            {historico.length || recebimentoLegado ? <div className="timeline">{historico.map((evento) => <div className="timeline-item" key={evento.id}>
              <span className="timeline-dot" />
              <div><div className="timeline-head"><strong>{evento.statusAnterior && evento.statusAnterior!==evento.statusNovo ? `${appStatus[evento.statusAnterior as keyof typeof appStatus]} → ` : ""}{appStatus[evento.statusNovo]}</strong><small>{new Date(evento.instante).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</small></div>
                <p>{evento.observacao || "Sem observação adicional."}</p>
                <small>{evento.autor === "formulario" || (!evento.statusAnterior && evento.observacao.toLowerCase().includes("formulário")) ? "Recebido pelo formulário de adoção" : `Registrado por ${data.volunteers.find((v) => v.id === evento.autor)?.name ?? "Membro da equipe"}`}</small>
              </div>
            </div>)}{recebimentoLegado && <div className="timeline-item"><span className="timeline-dot" /><div><div className="timeline-head"><strong>Nova</strong><small>{formatarData(a.createdAt)}</small></div><p>Candidatura recebida pelo formulário anterior.</p><small>Recebido pelo formulário de adoção</small></div></div>}</div> : <p>Esta triagem ainda não possui alterações registradas no histórico.</p>}
          </section>
          {aprovada && <><div className="aprovacao-destaque"><CheckCircle2 size={20}/> Triagem aprovada {a.etapaAprovacao && " · "+a.etapaAprovacao}</div>{statusExtras}</>}
          {["rejeitada", "adotada", "arquivada"].includes(a.status) && <p className="triagem-encerrada" role="status">{a.etapaAprovacao==="Desistiu"?"Desistiu":appStatus[a.status]} · avaliação disponível somente para consulta.</p>}
          {!["aprovada", "rejeitada", "adotada", "arquivada"].includes(a.status) && <form className="screening-form"
            id="screen-form"
            onSubmit={(e) => {
              e.preventDefault();
              avaliarTriagem(new FormData(e.currentTarget), a, "triagem");
            }}
          >
            {!a.petId && <div className="form-grid"><Seletor name="petId" label="Animal para esta triagem" options={["", ...data.pets.filter((pet) => pet.status === "disponivel" && (!a.respostas?.especie || pet.species === a.respostas.especie)).map((pet) => pet.id)]} labels={["Ainda não definido", ...data.pets.filter((pet) => pet.status === "disponivel" && (!a.respostas?.especie || pet.species === a.respostas.especie)).map((pet) => `${pet.name} · ${pet.code}`)]} wide /></div>}
            <div className="checklist-cabecalho">
              <h4 className="form-subtitle">Checklist de avaliação</h4>
              <button type="button" className="outline-btn" disabled={salvandoFotos} onClick={({ currentTarget }) => {
                const criterios = currentTarget.form?.querySelectorAll<HTMLInputElement>(".check-list input[type=checkbox]:enabled");
                criterios?.forEach((criterio) => { criterio.checked = true; });
                void registrarFotos(true);
              }}><ListChecks size={17} /> Marcar todos</button>
            </div>
            <div className="check-list">
              {[
                ["home", "Moradia adequada à espécie e ao animal"],
                ["safety", "Segurança do ambiente e telas de proteção"],
                ["fotosTelas", "Enviou fotos das telas de proteção"],
                ["care", "Condições de cuidado e rotina"],
                ["fit", "Compatibilidade e compromisso com a adoção"],
              ].map(([key, label]) => (
                <label key={key}>
                  <input
                    name={`check_${key}`}
                    type="checkbox"
                    {...(key==="fotosTelas" && painel.somenteLeitura ? {
                      checked: !!a.checklist.fotosTelas, disabled: bloqueado || salvandoFotos,
                      onChange: (e: React.ChangeEvent<HTMLInputElement>)=>void registrarFotos(e.target.checked)
                    } : {defaultChecked:a.checklist?.[key]})}
                  />
                  <span>{label}{key==="fotosTelas" && painel.somenteLeitura &&
                    (bloqueado || salvandoFotos) && <small style={{display:"block",color:bloqueado?"#885013":undefined}}>{motivoFotos || "Salvando…"}</small>}</span>
                </label>
              ))}
            </div>
            {painel.somenteLeitura && a.notes && <Informacao label="Observações da planilha" value={a.notes} />}
            <CampoTexto
              name="notes"
              label="Observações da triagem"
              defaultValue={painel.somenteLeitura ? "" : a.notes}
            />
            {statusExtras}
            <div className="modal-footer screening-actions" inert={gravando || salvandoFotos || !!etapa}>
              <button
                type="button"
                className="outline-btn"
                onClick={() => {
                  const fd = new FormData(
                    document.querySelector<HTMLFormElement>("#screen-form")!,
                  );
                  avaliarTriagem(fd, a, "rejeitada");
                }}
              >
                Não aprovar
              </button>
              <button
                type="button"
                className="soft-btn"
                onClick={() => {
                  const fd = new FormData(
                    document.querySelector<HTMLFormElement>("#screen-form")!,
                  );
                  avaliarTriagem(fd, a, "ajustes");
                }}
              >
                Pedir ajustes
              </button>
              {a.status === "ajustes" && (
                <button
                  type="button"
                  className="soft-btn"
                  onClick={() => {
                    const fd = new FormData(
                      document.querySelector<HTMLFormElement>("#screen-form")!,
                    );
                    avaliarTriagem(fd, a, "reformulada");
                  }}
                >
                  Marcar reformulada
                </button>
              )}
              <button type="submit" className="outline-btn">
                {gravando ? "Salvando…" : "Salvar análise"}
              </button>
              <button
                type="button"
                className="primary-btn"
                disabled={a.status === "adotada"}
                onClick={() => {
                  const fd = new FormData(
                    document.querySelector<HTMLFormElement>("#screen-form")!,
                  );
                  avaliarTriagem(fd, a, "aprovada");
                }}
              >
                <Check size={16} /> Aprovar
              </button>
            </div>
          </form>}
        </div>
      </>
    );
  }
  return null;
}
