import type { Painel } from "./usarPainel";

const itensPorPagina = 12;

export function paginarLista<T>(itens: T[], painel: Pick<Painel, "paginaLista" | "definirPaginaLista">, seletorAoMudar = ".filtros-pagina") {
  const totalPaginas = Math.max(1, Math.ceil(itens.length / itensPorPagina));
  const paginaAtual = Math.min(painel.paginaLista, totalPaginas);
  const inicio = (paginaAtual - 1) * itensPorPagina;
  const mudarPagina = (proxima: number) => {
    painel.definirPaginaLista(proxima);
    document.querySelector(seletorAoMudar)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return { visiveis: itens.slice(inicio, inicio + itensPorPagina), paginaAtual, totalPaginas, inicio, mudarPagina };
}

export function PaginacaoLista({ nome, total, inicio, paginaAtual, totalPaginas, mudarPagina }: {
  nome: string;
  total: number;
  inicio: number;
  paginaAtual: number;
  totalPaginas: number;
  mudarPagina: (pagina: number) => void;
}) {
  if (totalPaginas <= 1) return null;
  return <nav className="paginacao-animais paginacao-lista" aria-label={`Páginas de ${nome}`}>
    <span>Exibindo {inicio + 1}–{Math.min(inicio + itensPorPagina, total)} de {total}</span>
    <div>
      <button type="button" disabled={paginaAtual === 1} onClick={() => mudarPagina(paginaAtual - 1)}>Anterior</button>
      <label>Página <select aria-label={`Ir para página de ${nome}`} value={paginaAtual} onChange={(evento) => mudarPagina(Number(evento.target.value))}>
        {Array.from({ length: totalPaginas }, (_, indice) => <option key={indice + 1} value={indice + 1}>{indice + 1}</option>)}
      </select> de {totalPaginas}</label>
      <button type="button" disabled={paginaAtual === totalPaginas} onClick={() => mudarPagina(paginaAtual + 1)}>Próxima</button>
    </div>
  </nav>;
}
