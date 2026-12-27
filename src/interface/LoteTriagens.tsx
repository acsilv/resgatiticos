import { EscolhaAdotante } from "./EscolhaAdotante";
import { useEffect, useState, useRef } from "react";
import { enviarTermo, prepararTermo } from "@/infraestrutura/termoAdocao";
import type { Painel } from "./usarPainel";
import type { Candidatura } from "@/dominio/modelos";
import { aberta, chaveAnimal } from "@/dominio/triagemLote";
import { normalizar } from "@/dominio/catalogoAnimal";
import { diaBrasilia } from "@/dominio/auditoria";
import { requisicaoAutorizada } from "@/infraestrutura/autenticacao";
import {
  Archive,
  ArchiveRestore,
  CheckCheck,
  ChevronDown,
  CircleHelp,
  FileUp,
  HeartHandshake,
  Info,
  ListChecks,
  X,
} from "lucide-react";
import { CabecalhoDialogo, Dialogo } from "./componentes";
import "./lote-triagens.css";

type Acao = "arquivar" | "restaurar" | "adotar";
type Opcoes = {
  animais?: string[];
  data?: string;
  isencao?: string;
  nota?: string;
  pago?: string;
  arquivo?: File;
};

type Candidato = { codigo: string; name: string; fotosTelas: boolean; animaisVinculados?:string[] };
export function useLote(p: Painel, pagina: Candidatura[], emAdocoes = false) {
  const podeAdotar = p.podeGerenciar("adocoes");
  const [lista, listar] = useState<{
    versaoPlanilha: string;
    candidatos: Candidato[];
  }>();
  const [aviso, informar] = useState("");
  const [carregando, carregar] = useState(false);
  const candidatos =
    lista?.versaoPlanilha === p.versaoPlanilha ? lista?.candidatos : undefined;
  async function consultar() {
    carregar(true);
    informar("");
    selecionar([]);
    try {
      const r = await requisicaoAutorizada("/api/adocoes/candidatos");
      if (!r.ok) throw Error();
      const resultado = await r.json();
      if (resultado.versaoPlanilha !== p.versaoPlanilha)
        return informar("A planilha mudou. Atualize o painel.");
      listar({
        ...resultado,
        candidatos: resultado.candidatos.filter(({ name }: Candidato) => {
          const nome = normalizar(name ?? "").replace(/\s+/g, " ");
          return /\p{L}/u.test(nome) && !/^(?:nao (?:preenchid[oa]|informad[oa])|sem nome|n\/?a|#.*|null|undefined)[.!]?$/.test(nome);
        }),
      });
    } catch {
      informar("Não foi possível carregar os formulários. Tente novamente.");
    } finally {
      carregar(false);
    }
  }
  const ativo =
    (emAdocoes ? podeAdotar : p.podeGerenciar("triagens")) &&
    p.somenteLeitura &&
    !!p.versaoPlanilha;
  const arquivo = p.filter === "arquivada";
  const [ajuda, mostrarAjuda] = useState(false);
  const [ids, selecionar] = useState<string[]>([]);
  const [acao, abrir] = useState<Acao>();
  const [dados, editar] = useState<Record<string, Opcoes>>({});
  const [ocupado, aguardar] = useState(false);
  const [erro, avisar] = useState("");
  const [validado, validar] = useState(false);
  const [versao, fixar] = useState("");
  const [confirmado, confirmar] = useState(false);
  const termos=useRef(new Map<string,{arquivo:File;pago:string;id:string}>());
  const elegivel = (a: Candidatura) =>
    !!(a.codigo || a.chaveFila) && arquivo === (!!a.arquivadaPainel || a.status==="arquivada");
  const elegiveis = emAdocoes ? [] : p.appList.filter(elegivel);
  const abertas = elegiveis.filter(aberta);
  const conjunto = elegiveis.map((a) => a.id).join(",");
  useEffect(() => {
    if (!acao) selecionar([]);
  }, [conjunto]);
  const marcados = new Set(ids);
  const itens = emAdocoes
    ? (candidatos ?? [])
        .filter((a) => marcados.has(a.codigo))
        .map((a) => ({ ...a, id: a.codigo }))
    : elegiveis.filter((a) => marcados.has(a.id));
  const atuais = pagina.filter(elegivel);
  const todos = atuais.length > 0 && atuais.every((a) => marcados.has(a.id));
  const alterar = (lista: Candidatura[], marcar: boolean) => {
    const novos = new Set(itens.map((a) => a.id));
    for (const a of lista) marcar ? novos.add(a.id) : novos.delete(a.id);
    selecionar([...novos]);
  };
  const fechar = () => {
    if (!ocupado) {
      termos.current.clear();
      abrir(undefined);
      avisar("");
      editar({});
      validar(false);
      confirmar(false);
    }
  };
  const iniciar = (a: Acao) => {
    fixar(p.versaoPlanilha ?? "");
    abrir(a);
  };
  const opcoes = p.data.pets.filter((a) =>
    ["disponivel", "reservado"].includes(a.status),
  );
  const rotulo = (a: (typeof opcoes)[number]) => a.name + " · " + a.code;
  useEffect(()=>{
    if (!ativo || emAdocoes || !podeAdotar) return;
    const concluir = (evento:Event)=>{
      const ficha=elegiveis.find(a=>a.id===(evento as CustomEvent).detail);
      if (!ficha || ficha.status!=="aprovada" || arquivo || !ficha.codigo || ficha.nomeDivergente)
        return p.avisar("Confira a triagem e atualize a lista.");
      selecionar([ficha.id]);
      editar({});
      validar(false);
      confirmar(false);
      avisar("");
      p.abrirJanela(null);
      iniciar("adotar");
    };
    window.addEventListener("concluir-triagem",concluir);
    return ()=>window.removeEventListener("concluir-triagem",concluir);
  });
  const adotar = acao === "adotar";
  const unica = itens.length === 1;
  const quantidade = unica
    ? "1 triagem selecionada"
    : itens.length + " triagens selecionadas";
  const verbo = arquivo ? "Desarquivar" : "Arquivar";
  const titulo = adotar
    ? unica
      ? "Concluir adoção"
      : "Concluir adoções"
    : verbo + (unica ? " triagem" : " triagens");
  const IconeArquivo = arquivo ? ArchiveRestore : Archive;
  const foraDaAdocao = elegiveis.some(a=>marcados.has(a.id) && (!a.codigo || (!aberta(a) && a.status!=="aprovada")));
  const divergencia = elegiveis.some(a=>marcados.has(a.id) && a.nomeDivergente);
  const bloqueioAdocao = podeAdotar && !arquivo && (itens.length > 25 || divergencia || foraDaAdocao);
  function animaisDe(a:(typeof itens)[number]) {
    const vinculos=a.animaisVinculados ?? ("petId" in a && a.petId?[a.petId]:[]);
    return dados[a.id]?.animais ?? (vinculos.length?vinculos.map(id=>{
      const pet=opcoes.find(pet=>pet.id===id);
      return pet?rotulo(pet):"";
    }):[""]);
  }
  const selecionados = itens.map((a) => {
    const v = dados[a.id] ?? {};
    const animais=adotar?animaisDe(a).map(nome=>opcoes.find(pet=>rotulo(pet)===nome)?.id ?? ""):[];
    return {
      codigo: a.codigo ?? ("chaveFila" in a ? a.chaveFila : undefined),
      animal: animais[0],
      adicionais: animais.length>1?animais.slice(1):undefined,
      data: v.data,
      isencao: v.isencao,
      nota: v.nota,
    };
  });
  async function enviar(simular: boolean) {
    if (ocupado || !itens.length || !acao || (!simular && !confirmado)) return;
    if (versao !== p.versaoPlanilha || itens.length !== ids.length)
      return avisar("A lista mudou. Feche e refaça a seleção.");
    if (adotar && selecionados.some((i) => !i.animal || !i.data || i.adicionais?.includes("")))
      return avisar(
        "Selecione um animal da lista e a data para cada formulário.",
      );
    if (adotar) {
      if(itens.some(a=>!dados[a.id]?.pago || !dados[a.id]?.arquivo))
        return avisar("Informe se a taxa foi paga e anexe o termo de cada formulário.");
      const animais=selecionados.flatMap(i=>[i.animal,...(i.adicionais??[])]);
      if(animais.length>25) return avisar("Selecione até 25 animais por vez.");
      if(new Set(animais).size!==animais.length) return avisar("Selecione cada animal apenas uma vez.");
    }
    if (adotar && !simular && !validado) return;
    aguardar(true);
    avisar("");
    try {
      if(adotar) for(const [i,a] of itens.entries()) {
        const v=dados[a.id], anterior=termos.current.get(a.id);
        if(simular) {
          await prepararTermo(v.arquivo!);
          Object.assign(selecionados[i],{pago:v.pago});
          continue;
        }
        const id=anterior && anterior.arquivo===v.arquivo && anterior.pago===v.pago ? anterior.id :
          await enviarTermo(v.arquivo!,a.codigo!,v.pago!);
        termos.current.set(a.id,{arquivo:v.arquivo!,pago:v.pago!,id});
        Object.assign(selecionados[i],{termo:id,pago:v.pago});
      }
      const r = await requisicaoAutorizada("/api/triagens/lote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: simular ? "validar" : acao,
          versao,
          itens: selecionados,
        }),
      });
      const resposta = await r.json();
      if (!r.ok) throw Error(resposta.erro || "Não foi possível concluir.");
      if (simular) {
        validar(true);
        return;
      }
      termos.current.clear();
      abrir(undefined);
      selecionar([]);
      listar(undefined);
      editar({});
      validar(false);
      confirmar(false);
      p.avisar("Registros atualizados: " + resposta.total);
      await p
        .recarregar()
        .catch(() => p.avisar("Operação concluída. Atualize a lista."));
    } catch (e) {
      avisar(
        e instanceof Error ? e.message : "Atualize antes de tentar novamente.",
      );
    } finally {
      aguardar(false);
    }
  }
  const nomes = new Map<string, number>();
  if (adotar)
    for (const a of p.data.pets) {
      const k = chaveAnimal(a.name);
      nomes.set(k, (nomes.get(k) ?? 0) + 1);
    }
  return {
    cabecalho: ativo && (
      <th className="lote-marca">
        {(emAdocoes || arquivo) && <input
          type="checkbox"
          aria-label="Selecionar página"
          disabled={!atuais.length}
          checked={todos}
          onChange={() => alterar(atuais, !todos)}
        />}
      </th>
    ),
    linha: (a: Candidatura) =>
      ativo && (
        <td className="lote-marca">
          <input
            type="checkbox"
            aria-label={"Selecionar " + (a.codigo ?? a.name)}
            disabled={!elegivel(a)}
            checked={marcados.has(a.id)}
            onChange={(e) => alterar([a], e.target.checked)}
          />
        </td>
      ),
    barra: ativo && (
      <section
        className="lote-triagens"
        aria-label={emAdocoes ? "Vincular adotante" : "Seleção de triagens"}
      >
        {emAdocoes ? (
          <div className="seletor-adocao">
            {!candidatos ? (
              <button
                className="primary-btn"
                disabled={carregando}
                onClick={consultar}
              >
                <HeartHandshake size={17} />
                {carregando ? "Buscando formulários…" : "Concluir adoção"}
              </button>
            ) : (
              <EscolhaAdotante candidatos={candidatos} ids={ids} selecionar={selecionar}
                cancelar={()=>{listar(undefined);selecionar([]);}}
                continuar={()=>iniciar("adotar")}/>

            )}
            {aviso && <span role="alert">{aviso}</span>}
          </div>
        ) : (
          <>
            <div className="lote-barra">
              <div className="lote-contagem">
                <strong aria-live="polite">
                  <span>{itens.length}</span>
                  {unica ? "selecionada" : "selecionadas"}
                </strong>
                {!!itens.length && (
                  <button className="lote-link" onClick={() => selecionar([])}>
                    <X size={14} />
                    Limpar
                  </button>
                )}
              </div>
              <button
                className="lote-link lote-ajuda"
                aria-label="Como funciona"
                aria-expanded={ajuda}
                aria-controls="regras-triagens"
                onClick={() => mostrarAjuda(!ajuda)}
              >
                <CircleHelp size={16} />
                Como funciona
                <ChevronDown size={14} />
              </button>
              <div
                className="lote-escolhas"
                role="group"
                aria-label="Selecionar triagens"
              >
                {(emAdocoes || arquivo) && <button
                  disabled={!atuais.length}
                  onClick={() => alterar(atuais, !todos)}
                >
                  <ListChecks size={16} />
                  {todos ? "Desmarcar página" : "Selecionar página"}
                </button>}
                {(emAdocoes || arquivo) && <button
                  disabled={!elegiveis.length}
                  onClick={() => selecionar(elegiveis.map((a) => a.id))}
                >
                  Selecionar todas <span>{elegiveis.length}</span>
                </button>}
                {(emAdocoes || arquivo) && abertas.length > 0 && abertas.length < elegiveis.length && (
                  <button onClick={() => selecionar(abertas.map((a) => a.id))}>
                    Só abertas <span>{abertas.length}</span>
                  </button>
                )}
              </div>
              {!!itens.length && (
                <div className="lote-acoes">
                  <button
                    className="outline-btn"
                    onClick={() => iniciar(arquivo ? "restaurar" : "arquivar")}
                  >
                    <IconeArquivo size={16} />
                    {verbo}
                  </button>
                  {podeAdotar && !arquivo && (
                    <button
                      className="primary-btn"
                      disabled={bloqueioAdocao}
                      onClick={() => iniciar("adotar")}
                    >
                      <HeartHandshake size={17} />
                      Concluir adoção
                    </button>
                  )}
                </div>
              )}
            </div>
            {bloqueioAdocao && (
              <div className="lote-aviso" role="status">
                <Info size={16} />
                <div>
                  {foraDaAdocao && (
                    <div>Para concluir adoções, selecione triagens abertas ou aprovadas com número único.</div>
                  )}
                  {bloqueioAdocao && divergencia && <div>Confira os nomes divergentes no Forms e em TRIAGENS antes de concluir a adoção.</div>}
                  {bloqueioAdocao && itens.length > 25 && (
                    <div>
                      Para concluir adoções, selecione até 25 triagens por vez.
                    </div>
                  )}
                </div>
              </div>
            )}
            <div id="regras-triagens" hidden={!ajuda}>
              <p>
                <CheckCheck size={17} />
                <span>
                  <b>Seleção.</b> {emAdocoes || arquivo ? "“Selecionar todas” inclui todas as páginas do filtro atual." : "Marque individualmente as triagens que deseja arquivar."}
                </span>
              </p>
              <p>
                <IconeArquivo size={17} />
                <span>
                  <b>{verbo}.</b>{" "}
                  {arquivo
                    ? "A triagem volta à lista com seu status atual."
                    : "Qualquer triagem pode ser arquivada. Para recuperá-la, use o filtro Arquivadas."}
                </span>
              </p>
              {podeAdotar && !arquivo && (
                <p>
                  <HeartHandshake size={17} />
                  <span>
                    <b>Adoção.</b> Selecione até 25 triagens abertas ou
                    aprovadas e escolha um ou mais animais por formulário.
                  </span>
                </p>
              )}
            </div>
          </>
        )}
        {acao && (
          <Dialogo className="dialogo-lote" titulo={titulo} onClose={fechar}>
            <CabecalhoDialogo
              title={titulo}
              subtitle={quantidade}
              icon={adotar ? HeartHandshake : IconeArquivo}
            />
            <div className="modal-form lote-detalhes">
              {!adotar && (
                <>
                  <p className="lote-explicacao">
                    {arquivo
                      ? (unica
                          ? "Esta triagem voltará"
                          : "Estas triagens voltarão") + " à lista com o status atual."
                      : (unica
                          ? "Esta triagem sairá"
                          : "Estas triagens sairão") +
                        " da lista principal. Para desfazer, use o filtro "}
                    <strong>{!arquivo && "Arquivadas."}</strong>
                  </p>
                  <ul
                    className="lote-resumo"
                    aria-label="Triagens selecionadas"
                    tabIndex={itens.length > 3 ? 0 : undefined}
                  >
                    {itens.map((a) => (
                      <li key={a.id}>
                        <span aria-hidden="true">
                          {a.name.trim().slice(0, 1).toUpperCase()}
                        </span>
                        <strong>{a.name}</strong>
                        <small>{a.codigo || "Sem número único"}</small>
                      </li>
                    ))}
                  </ul>
                  <div className="lote-nota">
                    <Info size={16} />
                    Esta ação altera apenas a fila do painel. A planilha permanece intacta.
                  </div>
                </>
              )}
              {adotar && (
                <>
                  <p className="lote-explicacao">
                    A triagem será finalizada e sua linha ficará oculta na aba TRIAGENS.
                    Cada animal será marcado como adotado e terá uma linha própria em PÓS-ADOÇÃO.
                    A data e a isenção valem para todos os animais do formulário.
                  </p>
                  <datalist id="animais-lote">
                    {opcoes
                      .filter((a) => nomes.get(chaveAnimal(a.name)) === 1)
                      .map((a) => (
                        <option key={a.id} value={rotulo(a)} />
                      ))}
                  </datalist>
                  <small>
                    Pesquise por nome ou código e escolha uma opção. Nomes
                    repetidos ficam fora da lista para evitar vínculos
                    incorretos.
                  </small>
                  {itens.map((a) => {
                    const v = dados[a.id] ?? {};
                    const animais=animaisDe(a);
                    const atualizar = (patch: Opcoes) => {
                      editar({ ...dados, [a.id]: { ...v, ...patch } });
                      validar(false);
                      confirmar(false);
                      avisar("");
                    };
                    return (
                      <fieldset key={a.id} disabled={ocupado}>
                        <legend>
                          {a.codigo} · {a.name}
                        </legend>
                        <small>Fotos das telas de proteção · {("checklist" in a ? a.checklist.fotosTelas : a.fotosTelas)
                          ? "Recebimento confirmado" : "Recebimento não confirmado"}</small>
                        {animais.map((nome,i)=><label className="field" key={i}>
                          Animal {i+1}
                          <input
                            placeholder="Nome ou código"
                            list="animais-lote"
                            value={nome}
                            onChange={(e) =>
                              atualizar({ animais: animais.map((n,j)=>j===i?e.target.value:n) })
                            }
                          />
                          {animais.length>1 && <button type="button" className="outline-btn" onClick={()=>atualizar({animais:animais.filter((_,j)=>i!==j)})}>Remover da seleção</button>}
                        </label>)}
                        <button type="button" className="soft-btn" disabled={animais.length>=25} onClick={()=>atualizar({animais:[...animais,""]})}>+ Adicionar outro animal</button>
                        <label className="field">
                          Data da adoção
                          <input
                            type="date"
                            max={diaBrasilia()}
                            value={v.data ?? ""}
                            onChange={(e) =>
                              atualizar({ data: e.target.value })
                            }
                          />
                        </label>
                        <label className="field">
                          Taxa paga?
                          <select value={v.pago ?? ""} onChange={e=>atualizar({pago:e.target.value})}>
                            <option value="">Selecione</option><option>Sim</option><option>Não</option>
                          </select>
                        </label>
                        <div className="field">
                          <strong>Termo de adoção obrigatório</strong>
                          <input hidden style={{display:"none"}} id={"termo-"+a.id} type="file"
                            accept="application/pdf,image/jpeg,image/png,image/webp"
                            onChange={e=>{const arquivo=e.target.files?.[0]; if(arquivo) atualizar({arquivo});}}/>
                          <button type="button" className="outline-btn"
                            style={{justifySelf:"start",width:"fit-content",background:"#f7f5ff",color:"#615382",borderColor:"#e5dff6"}}
                            onClick={()=>document.getElementById("termo-"+a.id)?.click()}>
                            <FileUp size={16}/>{v.arquivo?"Trocar arquivo":"Anexar PDF ou foto"}
                          </button>
                          {v.arquivo && <small role="status" style={{overflowWrap:"anywhere"}}>{v.arquivo.name}</small>}
                          <small>Fotos serão convertidas em PDF. Até 4 MB após a conversão. O envio ocorre ao confirmar a adoção.</small>
                        </div>
                        <label className="field">
                          Isenção da taxa
                          <select
                            value={v.isencao ?? ""}
                            onChange={(e) =>
                              atualizar({ isencao: e.target.value })
                            }
                          >
                            <option value="">Sem informação</option>
                            <option>Sim</option>
                            <option>Não</option>
                          </select>
                        </label>
                        <label className="field">
                          Observação na triagem (opcional)
                          <textarea
                            maxLength={500}
                            value={v.nota ?? ""}
                            onChange={(e) =>
                              atualizar({ nota: e.target.value })
                            }
                          />
                        </label>
                      </fieldset>
                    );
                  })}
                </>
              )}
              {erro && <p role="alert">{erro}</p>}
              {(!adotar || validado) && (
                <label className="lote-confirmar">
                  <input
                    type="checkbox"
                    disabled={ocupado}
                    checked={confirmado}
                    onChange={(e) => confirmar(e.target.checked)}
                  />
                  {adotar ? "Conferi os formulários e os animais selecionados ("+selecionados.reduce((n,s)=>n+1+(s.adicionais?.length??0),0)+")." : unica
                    ? "Conferi a triagem selecionada."
                    : "Conferi as " + itens.length + " triagens selecionadas."}
                </label>
              )}
            </div>
            <div className="modal-footer">
              <button
                className="outline-btn"
                disabled={ocupado}
                onClick={fechar}
              >
                Cancelar
              </button>
              <button
                className="primary-btn"
                disabled={
                  ocupado ||
                  itens.length === 0 ||
                  ((!adotar || validado) && !confirmado)
                }
                onClick={() => enviar(adotar && !validado)}
              >
                {!adotar && <IconeArquivo size={16} />}
                {ocupado
                  ? "Aguarde…"
                  : adotar
                    ? !validado
                      ? "Validar na planilha"
                      : titulo
                    : verbo + (unica ? "" : " (" + itens.length + ")")}
              </button>
            </div>
          </Dialogo>
        )}
      </section>
    ),
  };
}
