import { useState } from "react";
import { Archive, CalendarCheck, ChevronRight, ClipboardCheck, Download, FileSpreadsheet, HeartHandshake, House, ListChecks, PawPrint, Trophy, Users } from "lucide-react";
import { abasExcel, type SelecaoExcel } from "@/infraestrutura/planilha";
import { CabecalhoDialogo, Dialogo } from "./componentes";

type Props = {
  fechar: () => void;
  exportar: (selecao: SelecaoExcel) => Promise<boolean>;
};

const apresentacao = {
  Animais: { titulo: "Animais", Icone: PawPrint },
  Triagens: { titulo: "Triagens", Icone: ClipboardCheck },
  Adoções: { titulo: "Adoções", Icone: HeartHandshake },
  Acompanhamentos: { titulo: "Pós-adoção", Icone: CalendarCheck },
  Lares: { titulo: "Lares temporários", Icone: House },
  Equipe: { titulo: "Equipe", Icone: Users },
  "Histórico triagens": { titulo: "Histórico de triagens", Icone: Archive },
  Conquistas: { titulo: "Conquistas", Icone: Trophy },
  "Form - dados": { titulo: "Dados do adotante", Icone: FileSpreadsheet },
  "Form - adoção": { titulo: "Sobre a adoção", Icone: FileSpreadsheet },
  "Form - moradia": { titulo: "Rotina e moradia", Icone: FileSpreadsheet },
  "Form - família": { titulo: "Família e outros animais", Icone: FileSpreadsheet },
} as const;

const grupos = [
  { titulo: "Operação", nomes: ["Animais", "Lares", "Triagens", "Adoções", "Acompanhamentos"] },
  { titulo: "Equipe e histórico", nomes: ["Equipe", "Conquistas", "Histórico triagens"] },
  { titulo: "Respostas dos formulários", nomes: ["Form - dados", "Form - adoção", "Form - moradia", "Form - família"] },
] as const;

export function ExportacaoExcel({ fechar, exportar }: Props) {
  const [selecao, definirSelecao] = useState<SelecaoExcel>({});
  const [baixando, definirBaixando] = useState(false);
  const [abaAtiva, definirAbaAtiva] = useState<keyof typeof apresentacao>("Animais");
  const quantidadeAbas = Object.keys(selecao).length;
  const quantidadeColunas = Object.values(selecao).reduce((total, indices) => total + indices.length, 0);
  const colunas = abasExcel.find(({ nome }) => nome === abaAtiva)!.colunas;
  const escolhidas = selecao[abaAtiva] ?? [];
  const completa = escolhidas.length === colunas.length;
  const { titulo, Icone } = apresentacao[abaAtiva];

  function alterarColunas(atualizar: (atuais: number[]) => number[]) {
    definirSelecao((anterior) => {
      const colunas = atualizar(anterior[abaAtiva] ?? []);
      const nova = { ...anterior };
      if (colunas.length) nova[abaAtiva] = colunas;
      else delete nova[abaAtiva];
      return nova;
    });
  }

  async function baixar() {
    definirBaixando(true);
    try {
      if (await exportar(selecao)) fechar();
    } finally {
      definirBaixando(false);
    }
  }

  return (
    <Dialogo className="excel-dialogo" titulo="Personalizar Excel" onClose={baixando ? () => undefined : fechar}>
      <CabecalhoDialogo icon={FileSpreadsheet} title="Personalizar Excel" subtitle="Escolha o que incluir na planilha." />
      <div className="excel-config">
        <nav className="excel-abas" aria-label="Abas do Excel">
          {grupos.map((grupo) => <div className="excel-grupo" key={grupo.titulo}>
            <p>{grupo.titulo}</p>
            {grupo.nomes.map((nome) => {
              const { titulo, Icone } = apresentacao[nome];
              return <button type="button" key={nome} aria-pressed={nome === abaAtiva} aria-controls="excel-colunas"
                onClick={() => definirAbaAtiva(nome)}>
                <Icone size={17} aria-hidden="true" />
                <span>{titulo}</span>
                {selecao[nome]?.length ? <b aria-label={`${selecao[nome].length} colunas selecionadas`}>{selecao[nome].length}</b> : null}
                {nome === abaAtiva && <ChevronRight className="excel-seta" size={16} aria-hidden="true" />}
              </button>;
            })}
          </div>)}
        </nav>
        <label className="excel-abas-movel">
          Aba da planilha
          <select value={abaAtiva} onChange={(evento) => definirAbaAtiva(evento.target.value as keyof typeof apresentacao)}>
            {grupos.map((grupo) => <optgroup key={grupo.titulo} label={grupo.titulo}>
              {grupo.nomes.map((nome) => <option key={nome} value={nome}>{apresentacao[nome].titulo}{selecao[nome]?.length ? ` (${selecao[nome].length})` : ""}</option>)}
            </optgroup>)}
          </select>
        </label>
        <section className="excel-painel" id="excel-colunas" aria-labelledby="excel-aba-titulo">
          <header className="excel-aba-cabecalho">
            <Icone size={22} aria-hidden="true" />
            <div><h3 id="excel-aba-titulo">{titulo}</h3><p>{escolhidas.length} de {colunas.length} colunas selecionadas</p></div>
            <button type="button" className="outline-btn" disabled={baixando} onClick={() =>
              alterarColunas(() => completa ? [] : colunas.map((_, i) => i))
            }><ListChecks size={16} aria-hidden="true" /> {completa ? "Desmarcar aba" : "Selecionar aba"}</button>
          </header>
          <fieldset className="excel-campos" disabled={baixando} key={abaAtiva}>
            <legend className="sr-only">Colunas de {titulo}</legend>
            <div>{colunas.map((coluna, i) => (
              <label key={i}><input type="checkbox" checked={escolhidas.includes(i)} onChange={(evento) => {
                const marcado = evento.target.checked;
                alterarColunas((atuais) => marcado ? [...atuais, i] : atuais.filter((indice) => indice !== i));
              }} /> <span>{coluna}</span></label>
            ))}</div>
          </fieldset>
        </section>
      </div>
      <div className="excel-rodape">
        <div className="excel-resumo">
          <span role="status">{quantidadeAbas ? `${quantidadeAbas} ${quantidadeAbas === 1 ? "aba" : "abas"} · ${quantidadeColunas} ${quantidadeColunas === 1 ? "coluna" : "colunas"}` : "Nenhuma coluna selecionada"}</span>
          <div className="excel-acoes">
            <button type="button" disabled={baixando} onClick={() =>
              definirSelecao(Object.fromEntries(abasExcel.map(({ nome, colunas }) => [nome, colunas.map((_, i) => i)])))
            }>Selecionar tudo</button>
            {quantidadeAbas > 0 && <button type="button" disabled={baixando} onClick={() => definirSelecao({})}>Limpar seleção</button>}
          </div>
        </div>
        <button className="primary-btn" type="button" disabled={baixando || !quantidadeAbas} onClick={baixar}>
          <Download size={17} /> {baixando ? "Preparando Excel…" : "Baixar Excel"}
        </button>
      </div>
    </Dialogo>
  );
}
