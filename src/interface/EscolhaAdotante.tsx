import { useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Search, UserRoundCheck, X } from "lucide-react";
import { chaveAnimal } from "@/dominio/triagemLote";
import "./escolha-adotante.css";

type Pessoa = { codigo: string; name: string };

export function EscolhaAdotante({ candidatos, ids, selecionar, cancelar, continuar }: {
  candidatos: Pessoa[];
  ids: string[];
  selecionar: (ids: string[]) => void;
  cancelar: () => void;
  continuar: () => void;
}) {
  const [busca, buscar] = useState("");
  const [pagina, ir] = useState(0);
  const termo = chaveAnimal(busca);
  const resultados = candidatos.filter(a =>
    chaveAnimal(a.codigo).includes(termo) || chaveAnimal(a.name).includes(termo)
  ).sort((a,b)=>b.codigo.localeCompare(a.codigo,"pt-BR",{numeric:true}));
  const escolhidos = candidatos.filter(a=>ids.includes(a.codigo));
  const remover = (codigo:string) => selecionar(ids.filter(id=>id!==codigo));
  const porPagina = 5;
  const paginas = Math.ceil(resultados.length / porPagina);
  return <>
    <header className="ad-titulo">
      <UserRoundCheck size={22}/>
      <div><h3>Selecione os adotantes</h3>
        <p>Escolha um ou mais formulários. Na próxima etapa, você pode incluir até 25 animais no total.</p>
      </div>
    </header>
    <div className="ad-colunas">
      <div>
        <label className="ad-busca">
          <Search size={18}/>
          <input autoFocus type="search" placeholder="Nome ou número do formulário"
            aria-label="Nome ou número do formulário" value={busca}
            onChange={e=>{buscar(e.target.value);ir(0);}}/>
        </label>
        <div className="ad-lista">
          {resultados.slice(pagina*porPagina,(pagina+1)*porPagina).map(a=>{
            const marcado = ids.includes(a.codigo);
            return <label key={a.codigo}>
              <input type="checkbox" checked={marcado} disabled={!marcado && ids.length>=25}
                onChange={()=>marcado ? remover(a.codigo) : selecionar([...ids,a.codigo])}/>
              <strong>{a.name}</strong><small>{a.codigo}</small>
            </label>;
          })}
          {!resultados.length && <p>Nenhum formulário disponível. Confira o nome, o número ou o status da triagem.</p>}
        </div>
        <div className="ad-paginas">
          <span aria-live="polite">{resultados.length} {resultados.length===1?"formulário":"formulários"}</span>
          {paginas>1 && <>
            <button aria-label="Página anterior" disabled={!pagina} onClick={()=>ir(pagina-1)}><ChevronLeft size={16}/></button>
            {pagina+1} de {paginas}
            <button aria-label="Próxima página" disabled={pagina+1>=paginas} onClick={()=>ir(pagina+1)}><ChevronRight size={16}/></button>
          </>}
        </div>
      </div>
      <section className="ad-resumo">
        <header><strong>Formulários selecionados</strong><b aria-live="polite">{ids.length} de 25</b></header>
        {!ids.length ? <p>Marque um formulário na lista para ver o adotante aqui.</p> :
          <div className="ad-marcados">{escolhidos.map(a=>
            <div key={a.codigo}><span>{a.name}<small>{a.codigo}</small></span>
              <button aria-label={"Remover "+a.codigo} onClick={()=>remover(a.codigo)}><X size={16}/></button>
            </div>)}</div>}
        {ids.length===25 && <small>Limite atingido. Remova um formulário para escolher outro.</small>}
        <div className="lote-acoes">
          <button className="outline-btn" onClick={cancelar}>Cancelar</button>
          <button className="primary-btn" disabled={!escolhidos.length} onClick={continuar}>
            {ids.length>1?"Escolher animais":"Escolher animal"} <ArrowRight size={16}/>
          </button>
        </div>
      </section>
    </div>
  </>;
}
