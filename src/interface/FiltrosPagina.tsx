import type { Painel } from "./usarPainel";
import { opcoesDaPagina } from "./filtros";
import { X, SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";

export function FiltrosPagina({
  painel,
  statuses = [],
  labels = [],
  count,
}: {
  painel: Painel;
  statuses?: string[];
  labels?: string[];
  count: string;
}) {
  const { atuais, atualizar, extra, limpar } = painel.filtros;
  const [filtrosMoveis, mostrarFiltrosMoveis] = useState(false);
  const [maisFiltros, mostrarMaisFiltros] = useState(false);
  const idFiltros = useId();
  const idAdicionais = useId();
  const campos = painel.somenteLeitura && painel.page === "volunteers" ? [] : opcoesDaPagina(painel.page, painel.data);
  const equipe = painel.page === "volunteers";
  const caso = painel.casoEmFoco;
  const nomeCaso = caso?.registroPosAdocao?.animal ?? (caso && painel.buscarAnimal(caso.petId)?.name);
  const formulario = caso?.registroPosAdocao?.formulario || (caso && painel.buscarCandidatura(caso.applicationId)?.codigo);
  const filtrosAtivos = [
    atuais.especie !== "todos" && {
      texto: atuais.especie === "sem_especie" ? "Espécie não informada" : atuais.especie,
      remover: () => atualizar({ especie: "todos" }),
    },
    atuais.status !== "todos" && {
      texto: labels[statuses.indexOf(atuais.status)],
      remover: () => atualizar({ status: "todos" }),
    },
    atuais.mes && {
      texto: new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${atuais.mes}-01T00:00:00Z`)),
      remover: () => atualizar({ mes: "" }),
    },
    atuais.caso && {
      texto: nomeCaso ? `Caso: ${nomeCaso}${formulario ? ` · ${formulario}` : ""}` : "Caso selecionado",
      remover: () => atualizar({ caso: "" }),
    },
    ...campos
      .filter((c) => atuais.extras[c.chave])
      .map((c) => ({
        texto: c.rotulo + " · " + atuais.extras[c.chave],
        remover: () => extra(c.chave, ""),
      })),
  ].filter((x) => !!x);
  const ativos = atuais.busca ? [{ texto: atuais.busca, remover: () => atualizar({ busca: "" }) }, ...filtrosAtivos] : filtrosAtivos;
  const temFiltros = !equipe || statuses.length > 0 || campos.length > 0;
  const adicionais = campos.filter((c) => c.chave !== "espera" && c.chave !== "ordemEntrada").map((c) => (
    <label key={c.chave}>
      {c.rotulo}
      <select
        value={atuais.extras[c.chave] ?? ""}
        onChange={(e) => extra(c.chave, e.target.value)}
      >
        <option value="">Todos</option>
        {c.valores.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  ));
  return (
    <section className={`filtros-pagina filtros-compactos${filtrosMoveis ? " filtros-expandidos" : ""}`} aria-label="Filtros da página">
      <div className="filtros-linha filtros-principais">
        <label className="filtros-busca">
          Buscar
          <input
            type="search"
            placeholder={
              equipe
                ? "Nome do voluntário"
                : painel.page === "animals"
                  ? "Nome ou ID do animal"
                  : "Animal, ID ou adotante"
            }
            value={atuais.busca}
            onChange={(e) => atualizar({ busca: e.target.value })}
          />
        </label>
        {temFiltros && <button className="filtros-botao-movel" type="button" aria-controls={idFiltros} aria-expanded={filtrosMoveis} onClick={() => mostrarFiltrosMoveis(!filtrosMoveis)}>
          <SlidersHorizontal size={16} /> Filtros{filtrosAtivos.length ? ` (${filtrosAtivos.length})` : ""}
        </button>}
        <div id={idFiltros} className="filtros-controles">
        {!equipe && (
          <label>
            Espécie
            <select
              value={atuais.especie}
              onChange={(e) => atualizar({ especie: e.target.value })}
            >
              <option value="todos">Todas</option>
              <option>Gato</option>
              <option>Cachorro</option>
              {painel.somenteLeitura && ["adoptions", "followups"].includes(painel.page) && <option value="sem_especie">Espécie não informada</option>}
            </select>
          </label>
        )}
        {statuses.length > 0 && (
          <label>
            {painel.page === "animals" ? "Disponibilidade" : "Status"}
            <select
              value={atuais.status}
              onChange={(e) => atualizar({ status: e.target.value })}
            >
              {statuses.map((v, i) => (
                <option key={v} value={v}>
                  {labels[i]}
                </option>
              ))}
            </select>
          </label>
        )}
        {painel.page === "animals" && <label>
          Ordenar por
          <select value={atuais.extras.ordemEntrada ?? ""} onChange={e=>extra("ordemEntrada",e.target.value)}>
            <option value="">Ordem padrão</option>
            <option>Mais tempo no abrigo</option>
            <option>Menos tempo no abrigo</option>
          </select>
        </label>}
        {painel.page === "animals" && <label>
          Espera para adoção
          <select value={atuais.extras.espera ?? ""} onChange={(e) => extra("espera", e.target.value)}>
            <option value="">Todos</option>
            <option value="Mais de 30 dias">Mais de 30 dias</option>
          </select>
        </label>}
        {equipe && adicionais}
        {!equipe && adicionais.length > 0 && <>
          <button className="filtros-mais" type="button" aria-controls={idAdicionais} aria-expanded={maisFiltros} onClick={() => mostrarMaisFiltros(!maisFiltros)}>
            <SlidersHorizontal size={15} /> Mais filtros
          </button>
          <div id={idAdicionais} className={`filtros-linha filtros-adicionais${maisFiltros ? " filtros-adicionais-abertos" : ""}`}>{adicionais}</div>
        </>}
        </div>
      </div>
      <div className="filtros-rodape">
        <span role="status">{count}</span>
        {ativos.map((a, i) => (
          <button
            key={i}
            type="button"
            aria-label={"Remover filtro " + a.texto}
            onClick={a.remover}
          >
            {a.texto}
            <X size={12} />
          </button>
        ))}
        {ativos.length > 0 && <button type="button" onClick={limpar}>Limpar filtros</button>}
      </div>
    </section>
  );
}
