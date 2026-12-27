import { useState } from "react";
import { Link2 } from "lucide-react";
import type { Painel } from "../usarPainel";
import type { Animal, Candidatura } from "@/dominio/modelos";
import { normalizar } from "@/dominio/catalogoAnimal";
import { aceitaInteresse } from "@/dominio/interesse";
import { requisicaoAutorizada } from "@/infraestrutura/autenticacao";
import { formatarData } from "@/dominio/formatacao";
import "./interesse.css";

export function InteresseAnimal({painel,animal}:{painel:Painel;animal:Animal}) {
  const [busca,buscar]=useState("");
  const [aberto,abrir]=useState(false);
  const [escolha,selecionar]=useState<{a:Candidatura;versao?:string;remover:boolean}>();
  const [ocupado,ocupar]=useState(false);
  const [aviso,avisar]=useState("");
  const {data,versaoPlanilha}=painel;
  const vinculados=data.applications.filter(a=>a.animaisVinculados?.includes(animal.id));
  const termo=normalizar(busca);
  const usados=new Set(data.adoptions.map(d=>d.applicationId));
  const opcoes=aberto && termo ? data.applications.filter(a=>!usados.has(a.id) &&
    !a.animaisVinculados?.includes(animal.id) && aceitaInteresse(a,animal) &&
    (normalizar(a.name).includes(termo) || normalizar(a.codigo!).includes(termo)))
    .sort((a,b)=>b.createdAt.localeCompare(a.createdAt)) : [];
  function conferir(a:Candidatura,remover=false) {
    avisar("");
    selecionar({a,versao:versaoPlanilha,remover});
  }
  async function salvar() {
    if (!escolha || ocupado) return;
    const {a,versao,remover}=escolha;
    if (!versao || versao!==versaoPlanilha) return avisar("A planilha mudou. Abra a ficha novamente.");
    ocupar(true);
    avisar("");
    try {
      const resposta=await requisicaoAutorizada("/api/triagens/interesse",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({animal:animal.id,codigo:a.codigo,versao,remover})
      });
      const resultado=await resposta.json();
      if (!resposta.ok || !resultado.salvo) throw new Error(resultado.erro || "Confira o vínculo e tente novamente.");
      selecionar(undefined);
      buscar("");
      abrir(false);
      avisar(remover?"Vínculo removido. O pedido original foi mantido.":"Interesse vinculado à triagem.");
      await painel.recarregar().catch(()=>avisar("Salvo. Atualize o painel para ver os dados."));
    } catch(e) { avisar(e instanceof Error ? e.message : "Confira o vínculo antes de repetir."); }
    finally { ocupar(false); }
  }
  const a=escolha?.a;
  return <section className="interesse-animal">
    <strong>Vincular formulário de adoção</strong>
    {a && escolha ? <>
      <div className="interesse-ficha">
        <strong>{a.name} · {a.codigo}</strong>
        <span>{formatarData(a.createdAt)} · {a.cidade || a.phone}</span>
        <span>Pedido original · {a.animalDesejado || "Não informado"}</span>
        {a.animaisVinculados?.length && <span>Já vinculados · {a.animaisVinculados.map(id=>painel.buscarAnimal(id)?.name).join(", ")}</span>}
        <strong>{escolha.remover?"Desvincular de":"Vincular a"} {animal.name} · {animal.code}?</strong>
      </div>
      <small>Essa ação só altera o interesse no painel. A reserva e a adoção continuam como estão.</small>
      <div className="interesse-acoes">
        <button className="primary-btn" disabled={ocupado} onClick={salvar}>{ocupado?"Salvando…":escolha.remover?"Confirmar remoção":"Confirmar vínculo"}</button>
        <button className="outline-btn" disabled={ocupado} onClick={()=>{selecionar(undefined);avisar("");}}>Cancelar</button>
      </div>
    </> : <>
      {vinculados.map(v=><div className="interesse-acoes" key={v.id}>
        <span>{v.name} · {v.codigo}</span>
        <button className="outline-btn" disabled={ocupado} onClick={()=>conferir(v,true)}>Desvincular</button>
      </div>)}
      <button className="outline-btn" disabled={ocupado} onClick={()=>{abrir(!aberto);avisar("");buscar("");}}>
        <Link2 size={16}/>{aberto?"Fechar busca":"Buscar ficha do adotante"}
      </button>
      {aberto && <>
        <label className="field">Nome do adotante ou número do formulário
          <input autoFocus type="search" value={busca} onChange={e=>buscar(e.target.value)} placeholder="Nome ou código do Forms"/>
        </label>
        <small>Para adoção conjunta, escolha o mesmo formulário na ficha de cada animal.</small>
        {termo && !opcoes.length && <span>Nenhum formulário disponível para essa busca.</span>}
        {opcoes.slice(0,6).map(v=><button key={v.id} className="interesse-ficha" onClick={()=>conferir(v)}>
          <strong>{v.name} · {v.codigo}</strong>
          {v.animaisVinculados?.length && <span>Já vinculados · {v.animaisVinculados.map(id=>painel.buscarAnimal(id)?.name).join(", ")}</span>}
          <span>{formatarData(v.createdAt)} · {v.animalDesejado || "Animal a definir"}</span>
        </button>)}
        {opcoes.length>6 && <small>Mostrando 6 de {opcoes.length}. Refine a busca pelo código.</small>}
      </>}
    </>}
    {aviso && <span role="status">{aviso}</span>}
  </section>;
}
