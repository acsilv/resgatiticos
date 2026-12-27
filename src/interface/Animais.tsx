import { useState } from "react";
import { FiltrosPagina } from "./FiltrosPagina";
import { desconhecido, faixaDoAnimal } from "@/dominio/catalogoAnimal";
import type { Painel } from "./usarPainel";
import { ArrowRight, Cat, Dog, Home } from "lucide-react";
import { FotoAnimal, CabecalhoPagina, ListaVazia } from "@/interface/componentes";
import { petStatus, statusColor } from "@/interface/catalogo";

import { PaginacaoLista, paginarLista } from "./PaginacaoLista";

export function Animais(painel: Painel) {
  const { abrirJanela } = painel;
  const [ocultos,mostrar]=useState(false);
  const quantidade=painel.data.pets.filter(p=>p.cardOculto).length;
  const removidos=ocultos && painel.escritaAnimais && quantidade>0;
  const animalList=painel.animalList.filter(p=>!!p.cardOculto===removidos);
  const paginacao = paginarLista(animalList, painel);

  return <>
    <CabecalhoPagina
      title="Nossos animais"
      description="Cada história tem um código, um lar temporário e um caminho até a adoção."
      action={(painel.somenteLeitura ? painel.escritaAnimais : painel.podeGerenciar("animais")) ? "Cadastrar animal" : undefined}
      onAction={(painel.somenteLeitura ? painel.escritaAnimais : painel.podeGerenciar("animais")) ? () => abrirJanela({ type: "pet" }) : undefined}
    />
    {painel.escritaAnimais && quantidade>0 && <button className="outline-btn" aria-pressed={removidos}
      onClick={()=>mostrar(!removidos)}>{removidos?"Voltar aos animais":"Cards removidos ("+quantidade+")"}</button>}
    <FiltrosPagina
      painel={painel}
      statuses={["todos", "disponivel", "reservado", "indisponivel", "adotado"]}
      labels={["Todos", "Disponíveis", "Reservados", "Indisponíveis", "Adotados"]}
      count={`${animalList.length} ${animalList.length === 1 ? "animal" : "animais"}`}
    />
    {animalList.length ? <>
      <div className="pet-grid pet-grid-compacta">
        {paginacao.visiveis.map((p) => {
          const faixa = faixaDoAnimal(p);
          return <article className="pet-card pet-card-compacta" key={p.id}>
          <button className="pet-photo" onClick={() => abrirJanela({ type: "petDetail", item: p })} aria-label={`Ver perfil de ${p.name}`}><FotoAnimal pet={p} /></button>
          <div className="pet-info">
            <div className="pet-title"><div><h3 title={p.name} style={{overflowWrap:"anywhere",whiteSpace:"normal"}}>{p.name}</h3><small>{p.code}</small></div><span className="pet-type" aria-label={p.species}>{p.species === "Gato" ? <Cat size={18} /> : <Dog size={18} />}</span></div>
            <div className="animal-etiquetas">
              <span className={`badge ${statusColor[p.status]}`}>{petStatus[p.status]}</span>
              {faixa !== desconhecido && <span className="badge animal-faixa">{faixa}</span>}
            </div>
            {painel.filtros.atuais.extras.ordemEntrada && <small>{p.entrada?"Entrada em "+p.entrada.split("-").reverse().join("/"):"Entrada não informada"}</small>}
            {p.species==="Gato" && (p.fiv || p.felv) && <div className="resultados-felinos">
              {p.fiv && <span data-resultado={p.fiv}>FIV {p.fiv.toLowerCase()}</span>}
              {p.felv && <span data-resultado={p.felv}>FeLV {p.felv.toLowerCase()}</span>}
            </div>}
            <div className="pet-footer"><span><Home size={14} />{p.foster || "Lar não informado"}</span><button onClick={() => abrirJanela({ type: "petDetail", item: p })}>Detalhes <ArrowRight size={15} /></button></div>
          </div>
        </article>;})}
      </div>
      <PaginacaoLista nome="animais" total={animalList.length} {...paginacao} />
    </> : <ListaVazia text="Nenhum animal encontrado." />}
  </>;
}
