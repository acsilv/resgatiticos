import {RelatorioGeral} from "./RelatorioGeral";
import { lazy, Suspense, useState } from "react";
import { normalizarConquistas } from "@/dominio/gamificacao";
import type { Painel } from "./usarPainel";
import { Download, FileSpreadsheet, FileText, Trophy } from "lucide-react";
import { CabecalhoPagina } from "@/interface/componentes";

const ExportacaoExcel = lazy(() => import("./ExportacaoExcel").then(({ ExportacaoExcel }) => ({ default: ExportacaoExcel })));

export function Relatorios(painel: Painel) {
  const { data, reportMonth, escolherMes, buscarAnimal, buscarVoluntario, completed, baixarRelatorio } = painel;
  const reportVolunteer = painel.activeUser.id;
  const [tipo, definirTipo] = useState<"mes" | "ano">("mes");
  const [ano, definirAno] = useState(reportMonth.slice(0, 4));
  const [excelAberto, definirExcelAberto] = useState(false);
  const periodo = tipo === "mes" ? reportMonth : ano;
  const noPeriodo = (valor?: string) => Boolean(valor && valor.startsWith(periodo));
  const voluntario = buscarVoluntario(reportVolunteer);
  const conquistas = (painel.somenteLeitura ? data.conquistas : normalizarConquistas(data).conquistas)
    .filter((item) => item.voluntario === reportVolunteer && noPeriodo(item.instante));
  const triagens = painel.somenteLeitura ? conquistas.filter(item => item.atividade === "triagem").length :
    data.applications.filter(item => item.assignee === reportVolunteer && noPeriodo(item.screenedAt)).length;
  const adocoes = painel.somenteLeitura ? [] : completed.filter(item => item.volunteerId === reportVolunteer && noPeriodo(item.adoptedAt));
  const acompanhamentos = painel.somenteLeitura ? conquistas.filter(item => item.atividade === "acompanhamento").length :
    data.followups.filter(item => item.status === "concluido" && item.volunteerId === reportVolunteer && noPeriodo(item.date)).length;
  const xp = conquistas.reduce((total, item) => total + item.pontos, 0);
  return <>
    <CabecalhoPagina title="Relatórios" description={painel.role === "coordination" ? "Exporte os registros da ONG." : "Consulte as adoções da ONG e suas atividades."} />
    <RelatorioGeral painel={painel}/> {painel.role === "coordination" ? <section className="panel excel-cartao">
      <div className="exportacao-icon"><FileSpreadsheet size={28} aria-hidden="true" /></div>
      <div><h2>Exportar dados em Excel</h2><p>Monte uma planilha com os dados que você precisa.</p></div>
      <button type="button" className="primary-btn" onClick={() => definirExcelAberto(true)}><FileSpreadsheet size={17} /> Escolher dados</button>
      {excelAberto && <Suspense fallback={<span role="status">Abrindo a seleção…</span>}>
        <ExportacaoExcel fechar={() => definirExcelAberto(false)} exportar={painel.exportarExcel} />
      </Suspense>}
    </section> : <div className="report-top">
      <section className="panel report-builder">
        <div className="report-icon"><FileText size={27} /></div>
        <h2>Relatório do voluntário</h2>
        <p>Escolha um mês ou ano para consultar e baixar suas atividades.</p>
        <div className="report-selects">
          <div className="report-person"><span>Voluntário</span><strong>{voluntario?.name}</strong></div>
          <label>Período<select value={tipo} onChange={(e) => definirTipo(e.target.value as "mes" | "ano")}><option value="mes">Mês</option><option value="ano">Ano</option></select></label>
          {tipo === "mes" ? <label>Mês<input type="month" value={reportMonth} onChange={(e) => escolherMes(e.target.value)} /></label> : <label>Ano<input type="number" min="2000" max="2100" value={ano} onChange={(e) => definirAno(e.target.value)} /></label>}
        </div>
        <button className="primary-btn" disabled={!/^\d{4}(-\d{2})?$/.test(periodo)} onClick={() => baixarRelatorio(reportVolunteer, periodo)}><Download size={17} /> Baixar PDF</button>
      </section>
      <section className="panel report-preview">
        <span className="eyebrow">RESUMO DO PERÍODO</span>
        <div className="report-vol"><div className="avatar" style={{ background: voluntario?.color }}>{voluntario?.initials}</div><div><h3>{voluntario?.name}</h3><small>{tipo === "ano" ? ano : new Date(`${reportMonth}-01T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</small></div></div>
        <div className="report-numbers"><div><strong>{triagens}</strong><span>{painel.somenteLeitura ? "triagens encerradas" : "triagens"}</span></div>{!painel.somenteLeitura && <div><strong>{adocoes.length}</strong><span>adoções</span></div>}<div><strong>{acompanhamentos}</strong><span>{painel.somenteLeitura ? "primeiros contatos" : "acompanhamentos"}</span></div></div>
        <div className="report-highlight"><Trophy size={20} /><span><strong>{xp} XP</strong> conquistados no período</span></div>
        {painel.somenteLeitura ? <p>Atividades sem data de conclusão entram no histórico geral, fora dos totais por período.</p> : <><h4>Animais adotados</h4><p>{adocoes.length ? adocoes.map((item) => buscarAnimal(item.petId)?.name).join(", ") : "Nenhuma adoção registrada no período."}</p></>}
      </section>
    </div>}
  </>;
}
