import { useEffect, useState } from "react";
import { CalendarCheck, ChevronRight, ClipboardCheck, HeartHandshake, House, LayoutDashboard, PawPrint, PencilLine } from "lucide-react";
import type { GrupoDeOrigem } from "../../nuvem/origem-dos-dados";
import type { EditorDeVinculos as EstadoEditor, VinculoColuna } from "@/dominio/vinculosPlanilha";
import { requisitar } from "@/infraestrutura/gestao";
import { CabecalhoPagina } from "./componentes";
import { EditorDeVinculos, FonteDoVinculo } from "./EditorDeVinculos";
import "./origem-dos-dados.css";

const icones = {
  lares: House,
  animais: PawPrint,
  triagem: ClipboardCheck,
  adocoes: HeartHandshake,
  "pos-adocao": CalendarCheck,
  "visao-geral": LayoutDashboard,
};

export function OrigemDosDados() {
  const [grupos, definirGrupos] = useState<GrupoDeOrigem[]>([]);
  const [estado, definirEstado] = useState<EstadoEditor | null>(null);
  const [grupo, definirGrupo] = useState("lares");
  const [editando, definirEditando] = useState("");
  const [mensagem, definirMensagem] = useState("");
  const [erroGuia, definirErroGuia] = useState("");
  const [erroCampos, definirErroCampos] = useState("");
  const [tentativa, definirTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    requisitar("/api/origem-dos-dados")
      .then(resposta => resposta.json() as Promise<GrupoDeOrigem[]>)
      .then(dados => { if (ativo) definirGrupos(dados); })
      .catch(falha => { if (ativo) definirErroGuia(falha.message); });
    requisitar("/api/vinculos-planilha")
      .then(resposta => resposta.json() as Promise<EstadoEditor>)
      .then(dados => { if (ativo) definirEstado(dados); })
      .catch(falha => { if (ativo) definirErroCampos(falha.message); });
    return () => { ativo = false; };
  }, [tentativa]);

  const atual = grupos.find(item => item.id === grupo);
  const campos = estado?.campos.filter(campo => campo.grupo === grupo) ?? [];
  const selecionado = campos.find(campo => campo.id === editando);
  const IconeAtual = icones[grupo as keyof typeof icones] ?? LayoutDashboard;

  function recarregar() {
    definirEditando("");
    definirEstado(null);
    definirErroGuia("");
    definirErroCampos("");
    definirTentativa(valor => valor + 1);
  }

  function salvarVinculo(vinculo: VinculoColuna | undefined, revisao: number) {
    definirEstado(anterior => anterior && ({ ...anterior, revisao, campos: anterior.campos.map(campo =>
      campo.id === editando ? { ...campo, salvo: vinculo, valido: true } : campo,
    ) }));
    definirEditando("");
    definirMensagem(vinculo ? "Vínculo salvo. Use Atualizar dados da planilha para ver a mudança no painel." : "Coluna padrão restaurada.");
  }

  return <>
    <CabecalhoPagina title="Origem dos dados" description="Escolha uma área para consultar ou editar as colunas usadas pelo dashboard." />
    {erroGuia && <div className="panel origem-status" role="alert"><p>{erroGuia}</p>
      <button type="button" className="outline-btn" onClick={recarregar}>Tentar novamente</button>
    </div>}
    {!erroGuia && !atual && <p className="panel origem-status" role="status">Carregando a origem dos dados…</p>}
    {atual && <div className="panel excel-config origem-seletor">
      <nav className="excel-abas" aria-label="Áreas do dashboard">
        <div className="excel-grupo">
          {grupos.map(item => {
            const Icone = icones[item.id as keyof typeof icones] ?? LayoutDashboard;
            const escolhido = item.id === grupo;
            return <button type="button" key={item.id} aria-pressed={escolhido} aria-controls="origem-painel" onClick={() => definirGrupo(item.id)}>
              <Icone size={18} aria-hidden="true" /><span>{item.titulo}</span>
              {escolhido && <ChevronRight size={16} aria-hidden="true" />}
            </button>;
          })}
        </div>
      </nav>
      <label className="excel-abas-movel">Área do dashboard
        <select value={grupo} onChange={evento => definirGrupo(evento.target.value)}>
          {grupos.map(item => <option key={item.id} value={item.id}>{item.titulo}</option>)}
        </select>
      </label>
      <section id="origem-painel" className="origem-painel" aria-labelledby="origem-titulo">
        <header className="excel-aba-cabecalho">
          <IconeAtual size={22} aria-hidden="true" />
          <div><h2 id="origem-titulo">{atual.titulo}</h2>
            {campos.length > 0 && <p>{campos.length} {campos.length === 1 ? "vínculo editável" : "vínculos editáveis"}</p>}
          </div>
        </header>
        <div className="origem-conteudo">
          {mensagem && <p className="origem-confirmacao" role="status">{mensagem}</p>}
          {erroCampos && <div className="origem-erro" role="alert"><p>{erroCampos}</p><button type="button" className="outline-btn" onClick={recarregar}>Tentar novamente</button></div>}
          {!estado && !erroCampos && <p role="status">Carregando os vínculos em uso…</p>}
          {campos.length > 0 && <ul className="origem-vinculos" aria-label="Vínculos em uso">
            {campos.map(campo => <li className="origem-vinculo" key={campo.id}>
              <div><strong>{campo.nome}</strong><span><FonteDoVinculo campo={campo} colunas={estado?.abas[campo.aba] ?? []} /></span></div>
              <span className={`origem-estado ${!campo.valido ? "origem-revisar" : campo.salvo ? "origem-personalizado" : ""}`}>
                {!campo.valido ? "Revisar" : campo.salvo ? "Personalizado" : "Padrão"}
              </span>
              <button type="button" className="outline-btn" aria-label={`Editar vínculo de ${campo.nome}`} onClick={() => { definirMensagem(""); definirEditando(campo.id); }}>
                <PencilLine size={15} aria-hidden="true" /> Editar
              </button>
            </li>)}
          </ul>}
          <details className="origem-regras" key={grupo} open={estado && !campos.length ? true : undefined}>
            <summary>Regras de preenchimento</summary>
            <dl className="origem-campos">
              {atual.campos.map(({ campo, fontes, regra }) => <div key={campo} className="origem-linha">
                <dt>{campo}</dt>
                <dd className="origem-fontes">{fontes.length ? fontes.map(fonte => <span key={fonte}>{fonte}</span>) : <span className="origem-sem-coluna">Sem coluna na planilha</span>}</dd>
                <dd>{regra}</dd>
              </div>)}
            </dl>
          </details>
        </div>
      </section>
    </div>}
    {estado && selecionado && <EditorDeVinculos key={selecionado.id} campo={selecionado} colunas={estado.abas[selecionado.aba] ?? []}
      revisao={estado.revisao} fechar={() => definirEditando("")} salvarVinculo={salvarVinculo} recarregar={recarregar} />}
  </>;
}
