import { useState } from "react";
import { Check, ChevronDown, Columns3, Link2, RotateCcw } from "lucide-react";
import type { EditorDeVinculos as EstadoEditor, VinculoColuna } from "@/dominio/vinculosPlanilha";
import { requisitar } from "@/infraestrutura/gestao";
import { CabecalhoDialogo, Dialogo } from "./componentes";

type Campo = EstadoEditor["campos"][number];
type Coluna = EstadoEditor["abas"][string][number];

function colunaEmUso(campo: Campo, colunas: Coluna[]) {
  const numero = campo.salvo?.coluna ?? campo.padrao;
  const atual = colunas.find(item => item.coluna === numero);
  return { letra: atual?.letra, titulo: campo.salvo?.cabecalho ?? atual?.titulo ?? `Coluna ${numero}` };
}

export function FonteDoVinculo({ campo, colunas }: { campo: Campo; colunas: Coluna[] }) {
  const { letra, titulo } = colunaEmUso(campo, colunas);
  return <>{campo.aba.trim()} <span aria-hidden="true">·</span> {letra && `${letra} · `}{titulo}</>;
}

export function EditorDeVinculos({ campo, colunas, revisao, fechar, salvarVinculo, recarregar }: {
  campo: Campo;
  colunas: Coluna[];
  revisao: number;
  fechar: () => void;
  salvarVinculo: (vinculo: VinculoColuna | undefined, revisao: number) => void;
  recarregar: () => void;
}) {
  const [novaColuna, definirNovaColuna] = useState(0);
  const [erro, definirErro] = useState("");
  const [salvando, definirSalvando] = useState(false);
  const previa = colunas.find(item => item.coluna === novaColuna);
  const atual = colunaEmUso(campo, colunas);

  async function salvar(restaurar: boolean) {
    if (salvando || (!restaurar && !previa?.exemplos.length)) return;
    definirSalvando(true);
    definirErro("");
    const vinculo = restaurar || !previa ? undefined : { coluna: previa.coluna, cabecalho: previa.titulo };
    try {
      const resposta = await requisitar("/api/vinculos-planilha", "PUT", {
        id: campo.id, coluna: vinculo?.coluna ?? null, cabecalho: vinculo?.cabecalho ?? "", revisao,
      });
      const salvo = await resposta.json() as { revisao: number };
      salvarVinculo(vinculo, salvo.revisao);
    } catch (falha) {
      definirErro(falha instanceof Error ? falha.message : "Não foi possível salvar o vínculo.");
    } finally {
      definirSalvando(false);
    }
  }

  return <Dialogo className="origem-dialogo" titulo="Editar vínculo" onClose={salvando ? () => undefined : fechar}>
    <CabecalhoDialogo icon={Link2} title="Editar vínculo" subtitle={campo.nome} />
    <div className="origem-edicao">
      <section className="origem-fonte-atual" aria-labelledby="origem-coluna-atual">
        <span className="origem-coluna-letra" aria-label={atual.letra ? `Coluna ${atual.letra}` : undefined}>{atual.letra ?? <Columns3 size={19} aria-hidden="true" />}</span>
        <div><h3 id="origem-coluna-atual">{campo.valido ? "Coluna atual" : "Coluna salva"}</h3>
          <strong>{atual.titulo}</strong><span>Aba da planilha · {campo.aba.trim()}</span>
        </div>
        <span className={`origem-estado ${!campo.valido ? "origem-revisar" : campo.salvo ? "origem-personalizado" : ""}`}>
          {!campo.valido ? "Revisar" : campo.salvo ? "Personalizado" : "Padrão"}
        </span>
      </section>
      {!campo.valido && <p role="status">O cabeçalho mudou. Selecione a coluna correta ou restaure o padrão.</p>}
      {erro && <div className="origem-erro" role="alert"><p>{erro}</p><button type="button" className="outline-btn" onClick={recarregar}>Recarregar configuração</button></div>}
      <label className="origem-coluna">Nova coluna
        <span className="origem-coluna-controle">
          <Columns3 className="origem-coluna-icone" size={17} aria-hidden="true" />
          <select value={novaColuna} disabled={salvando} onChange={evento => { definirNovaColuna(Number(evento.target.value)); definirErro(""); }}>
            <option value={0}>Selecione uma coluna da mesma aba</option>
            {colunas.filter(item => item.coluna !== campo.padrao).map(item => <option key={item.coluna} value={item.coluna}>{item.letra} · {item.titulo}</option>)}
          </select>
          <ChevronDown className="origem-coluna-seta" size={17} aria-hidden="true" />
        </span>
      </label>
      {previa && <section className="origem-previa" aria-labelledby="origem-previa-titulo"><h3 id="origem-previa-titulo">Prévia da coluna {previa.letra}</h3>
        {previa.exemplos.length ? <ul>{previa.exemplos.map((valor, i) => <li key={i}>{valor}</li>)}</ul> : <p>Nenhum valor encontrado na coluna.</p>}
      </section>}
    </div>
    <div className="origem-dialogo-acoes">
      {campo.salvo && <button type="button" className="outline-btn origem-restaurar" onClick={() => void salvar(true)} disabled={salvando}><RotateCcw size={16} /> Restaurar padrão</button>}
      <div className="origem-acoes-principais">
        <button type="button" className="outline-btn" onClick={fechar} disabled={salvando}>Cancelar</button>
        <button type="button" className="primary-btn" onClick={() => void salvar(false)} disabled={salvando || !previa?.exemplos.length || (campo.valido && campo.salvo?.coluna === novaColuna)}><Check size={17} aria-hidden="true" />{salvando ? "Salvando…" : "Salvar vínculo"}</button>
      </div>
    </div>
  </Dialogo>;
}
