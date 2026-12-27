import { useState } from "react";
import { calcularProgresso, classificarEquipe, obterSelo } from "@/dominio/gamificacao";
import { CalendarCheck2, ClipboardCheck, HeartHandshake, Home, PawPrint, Sparkles, Trophy } from "lucide-react";
import type { Painel } from "./usarPainel";
export function BalancoMensal({ monthly }: Pick<Painel, "monthly">) {
  type Serie = "count" | "gatos" | "caes" | "semEspecie";
  const [filtro, definirFiltro] = useState<"todos" | Serie>("todos");
  const [mesDestacado, destacarMes] = useState<number | null>(null);
  const series: { chave: Serie; nome: string; cor: string }[] = [
    { chave: "count", nome: "Total", cor: "#5335ff" },
    { chave: "gatos", nome: "Gatos", cor: "#603cff" },
    { chave: "caes", nome: "Cães", cor: "#58c7fa" },
    ...(monthly.some(mes => mes.semEspecie) ? [{ chave: "semEspecie" as const, nome: "Espécie não informada", cor: "#675d49" }] : []),
  ];
  const visiveis = filtro === "todos" ? series.slice(1) : series.filter((item) => item.chave === filtro);
  const totalPeriodo = monthly.reduce((total, mes) => total + mes.count, 0);
  const maximo = Math.max(1, ...monthly.flatMap((mes) => visiveis.map((item) => mes[item.chave])));
  const referencias = [...new Set([0, Math.ceil(maximo / 2), maximo])];
  const x = (indice: number) => 46 + indice * 141;
  const y = (valor: number) => 176 - (valor / maximo) * 103;
  const caminho = (chave: Serie) => monthly.map((mes, indice) => {
    const ponto = `${x(indice)} ${y(mes[chave])}`;
    if (!indice) return `M ${ponto}`;
    const meio = (x(indice - 1) + x(indice)) / 2;
    return `C ${meio} ${y(monthly[indice - 1][chave])}, ${meio} ${y(mes[chave])}, ${ponto}`;
  }).join(" ");
  const principal = filtro === "todos" ? series[1] : visiveis[0];
  const destaque = mesDestacado === null ? null : monthly[mesDestacado];
  return (
    <div className="balanco">
      <div className="grafico-resumo"><strong>{totalPeriodo} adoções</strong><span>nos últimos seis meses</span></div>
      <div className="grafico-filtros" role="group" aria-label="Filtrar adoções por espécie">
        {[{ nome: "Todos", chave: "todos" as const }, ...series.map(({ nome, chave }) => ({ nome, chave }))].map((opcao) => <button key={opcao.chave} type="button" aria-pressed={filtro === opcao.chave} className={filtro === opcao.chave ? "selecionado" : ""} onClick={() => { definirFiltro(opcao.chave); destacarMes(null); }}>{opcao.nome}</button>)}
      </div>
      <svg className="grafico-adocoes" viewBox="0 0 800 225" role="img" aria-label={`Adoções por mês, últimos seis meses: ${filtro === "todos" ? "todas as espécies" : principal.nome.toLowerCase()}`} onMouseLeave={() => destacarMes(null)}>
        {referencias.map((valor) => <g key={valor}>
          <line x1="46" x2="751" y1={y(valor)} y2={y(valor)} stroke="#eae7f1" strokeDasharray={valor === 0 ? undefined : "4 6"} />
          <text x="29" y={y(valor) + 4} textAnchor="end" fontSize="12" fill="#85819c">{valor}</text>
        </g>)}
        {visiveis.map(({ chave, cor }) => <path key={chave} d={caminho(chave)} fill="none" stroke={cor} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="grafico-linha" />)}
        {monthly.map((mes, indice) => <g key={mes.key}>
          <text x={x(indice)} y="210" textAnchor="middle" fontSize="11" fill="#9694b5">{mes.label}</text>
          <rect x={x(indice) - 65} y="28" width="130" height="158" fill="transparent" tabIndex={0} aria-label={`${mes.label}: ${mes.count} adoções, ${mes.gatos} gatos, ${mes.caes} cães, ${mes.semEspecie} sem espécie informada`} onMouseEnter={() => destacarMes(indice)} onFocus={() => destacarMes(indice)} onBlur={() => destacarMes(null)} />
        </g>)}
        {destaque && <g className="grafico-destaque" pointerEvents="none">
          <circle cx={x(mesDestacado!)} cy={y(destaque[principal.chave])} r="6" fill="white" stroke={principal.cor} strokeWidth="3" />
          <rect x={Math.max(4, Math.min(718, x(mesDestacado!) - 39))} y={Math.max(8, y(destaque[principal.chave]) - 45)} width="78" height="29" rx="7" fill={principal.cor} />
          <text x={Math.max(43, Math.min(757, x(mesDestacado!)))} y={Math.max(27, y(destaque[principal.chave]) - 26)} textAnchor="middle" fill="white" fontSize="11" fontWeight="700">{destaque[principal.chave]} adoções</text>
        </g>}
      </svg>
      {filtro === "todos" && <div className="grafico-legenda">{visiveis.map(item => <span key={item.chave}><i style={{ background: item.cor }} />{item.nome}</span>)}</div>}
      <table className="sr-only">
        <caption className="sr-only">
          Adoções concluídas por espécie e mês
        </caption>
        <thead>
          <tr>
            <th>Mês</th>
            <th>Gatos</th>
            <th>Cães</th>
            <th>Espécie não informada</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {monthly.map((m) => (
            <tr key={m.key}>
              <th scope="row">
                {m.label} {m.key.slice(0, 4)}
              </th>
              <td>{m.gatos}</td>
              <td>{m.caes}</td>
              <td>{m.semEspecie}</td>
              <td>{m.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Desempenho(painel: Painel) {
  const [mes, definirMes] = useState("");
  if (painel.modal?.type !== "performance" || painel.role !== "coordination")
    return null;
  const id = painel.modal.voluntarioId,
    dados = painel.data;
  const pessoa = painel.scores.find((item) => item.id === id);
  const v = classificarEquipe(
    mes
      ? {
          ...dados,
          applications: dados.applications.filter((a) =>
            a.screenedAt?.startsWith(mes),
          ),
          adoptions: dados.adoptions.filter((a) =>
            a.adoptedAt?.startsWith(mes),
          ),
          followups: dados.followups.filter((f) => f.date.startsWith(mes)),
          conquistas: dados.conquistas.filter((c) => c.instante.startsWith(mes)),
        }
      : dados,
    painel.somenteLeitura,
  ).find((v) => v.id === id);
  if (!v || !pessoa) return null;
  const selo = obterSelo(pessoa.points);
  const progresso = calcularProgresso(pessoa.points);
  const metricas = painel.somenteLeitura ? [
    { rotulo: "Triagens encerradas", valor: v.triages, Icone: ClipboardCheck },
    { rotulo: "Primeiros contatos", valor: v.followups, Icone: CalendarCheck2 },
  ] : [
    { rotulo: "Animais cadastrados", valor: v.animais, Icone: PawPrint },
    { rotulo: "Lares cadastrados", valor: v.lares, Icone: Home },
    { rotulo: "Triagens concluídas", valor: v.triages, Icone: ClipboardCheck },
    { rotulo: "Adoções concluídas", valor: v.adopted, Icone: HeartHandshake },
    { rotulo: "Acompanhamentos", valor: v.followups, Icone: CalendarCheck2 },
  ];
  return (
    <div className="performance-detail">
      <header className="performance-hero"><div className="performance-avatar" style={{ background: pessoa.color }}>{pessoa.initials}</div><div><span className="eyebrow">DESEMPENHO INDIVIDUAL</span><h2>{pessoa.name}</h2><p>{pessoa.role}</p></div><span className={`level-badge ${selo.tone}`}><Trophy size={15} /> {selo.label}</span></header>
      <div className="performance-body"><div className="performance-periodo"><div><strong>{painel.somenteLeitura ? "Histórico da planilha" : "Período de análise"}</strong><span>{painel.somenteLeitura ? "Inclui atividades confirmadas sem data de conclusão." : mes ? "Atividades do mês selecionado" : "Todas as atividades registradas"}</span></div>{!painel.somenteLeitura && <><label className="field">Mês de referência<input type="month" value={mes} onChange={(e) => definirMes(e.target.value)} /></label><button className="outline-btn" type="button" onClick={() => definirMes("")}>Todo o histórico</button></>}</div>
      <div className="performance-metricas">{metricas.map(({ rotulo, valor, Icone }) => <div key={rotulo}><Icone size={20} /><strong>{valor}</strong><span>{rotulo}</span></div>)}</div>
      <div className="performance-xp"><div className="performance-xp-top"><div><Sparkles size={19} /><span>Experiência no período</span></div><strong>{v.points} XP</strong></div><div className="xp-progress-track"><span style={{ width: `${progresso.percent}%` }} /></div><p>{pessoa.points} XP acumulados · {progresso.remaining ? `faltam ${progresso.remaining} XP para ${progresso.next}` : progresso.next}</p></div></div>
    </div>
  );
}
