import { ArrowUpRight } from "lucide-react";
import { diaBrasilia } from "@/dominio/auditoria";
import type { Painel } from "./usarPainel";

export function InsightsCoordenacao({ painel }: { painel: Painel }) {
  const dados = painel.data;
  const etapas = [
    { status: "nova", rotulo: "Novas", cor: "#167f86" },
    { status: "triagem", rotulo: "Em avaliação", cor: "#5b6d61" },
    { status: "ajustes", rotulo: "Aguardando ajustes", cor: "#bb8a51" },
    { status: "reformulada", rotulo: "Reformuladas", cor: "#8e7563" },
  ];
  const pendentes = dados.applications.filter((item) => etapas.some((etapa) => etapa.status === item.status));
  const contagens = etapas.map((etapa) => ({ ...etapa, total: pendentes.filter((item) => item.status === etapa.status).length }));
  const maior = Math.max(1, ...contagens.map((item) => item.total));
  const hoje = Date.parse(diaBrasilia());
  const atrasadas = pendentes.filter((item) => {
    const criada = Date.parse(item.createdAt);
    return Number.isFinite(criada) && (hoje - criada) / 86400000 > 7;
  }).length;
  const semData = pendentes.filter(item => !Number.isFinite(Date.parse(item.createdAt))).length;
  const encerradas = dados.applications.filter((item) => ["aprovada", "rejeitada", "adotada"].includes(item.status));
  const negadas = encerradas.filter(item => item.status === "rejeitada");
  const aprovadas = encerradas.length - negadas.length;
  const motivosPorTexto = new Map<string, { texto: string; total: number }>();
  let semMotivo = 0;
  for (const item of negadas) {
    const texto = item.motivoReprovacao?.trim().replace(/\s+/g, " ");
    if (!texto || /^[-–—.\s]+$/.test(texto)) { semMotivo++; continue; }
    const chave = texto.toLocaleLowerCase("pt-BR");
    const motivo = motivosPorTexto.get(chave);
    if (motivo) motivo.total++;
    else motivosPorTexto.set(chave, { texto, total: 1 });
  }
  const motivos = [...motivosPorTexto.values()].sort((a, b) => b.total - a.total || a.texto.localeCompare(b.texto, "pt-BR"));
  function abrirTriagens(status: string) {
    painel.navegar("applications", { status }, "Voltar à visão geral");
  }
  const semTelas = dados.applications.filter((item) => {
    const protecao = item.respostas?.protecao;
    const itens = item.respostas?.itensProtecao;
    return [protecao, itens].flat().some((valor) => valor?.toLowerCase().includes("sem tela"));
  }).length;
  const idades = dados.applications.map((item) => Number(item.respostas?.idade)).filter((idade) => Number.isInteger(idade) && idade >= 18 && idade <= 120);
  const mediaIdade = idades.length ? Math.round(idades.reduce((total, idade) => total + idade, 0) / idades.length) : null;

  return <div className="insights-coordenacao">
    <section className="panel fila-triagem">
      <div className="insight-head"><div><h2>Fila de triagem</h2><p>Escolha um total para ver as candidaturas.</p></div></div>
      <div className="triagem-totais" aria-label="Totais de triagem">
        <button type="button" onClick={() => abrirTriagens("abertas")}><strong>{pendentes.length}</strong><span>Em aberto</span></button>
        <button type="button" onClick={() => abrirTriagens("aprovadas")}><strong>{aprovadas}</strong><span>Aprovadas</span><small>Inclui as adotadas</small></button>
        <button type="button" onClick={() => abrirTriagens("rejeitada")}><strong>{negadas.length}</strong><span>Negadas</span></button>
      </div>
      <div className="fila-etapas">{contagens.map((etapa) => <div className="fila-etapa" key={etapa.status}>
        <div><span>{etapa.rotulo}</span><strong>{etapa.total}</strong></div>
        <span className="fila-trilho"><i style={{ width: `${etapa.total ? Math.max(5, etapa.total / maior * 100) : 0}%`, background: etapa.cor }} /></span>
      </div>)}</div>
      <div className="fila-rodape"><span><strong>{atrasadas}</strong> {atrasadas === 1 ? "formulário aberto há mais de 7 dias" : "formulários abertos há mais de 7 dias"}{semData > 0 && <> · <strong>{semData}</strong> sem data de envio</>}</span><button type="button" onClick={() => abrirTriagens("abertas")}>Ver triagens abertas <ArrowUpRight size={15} /></button></div>
    </section>
    <section className="panel insights-triagem"><span className="eyebrow">LEITURA DAS TRIAGENS</span><h2>O que os formulários mostram</h2><div className="insight-metricas"><div><strong>{encerradas.length ? `${Math.round(aprovadas / encerradas.length * 100)}%` : "—"}</strong><span>Aprovação entre triagens encerradas <small>{aprovadas} de {encerradas.length} aprovadas</small></span></div><div><strong>{semTelas}</strong><span>Formulários que informam falta de telas <small>Inclui quem pretende instalar</small></span></div><div><strong>{mediaIdade === null ? "—" : mediaIdade}</strong><span>Idade média dos candidatos <small>{idades.length} {idades.length === 1 ? "idade informada" : "idades informadas"}</small></span></div></div><p>A média considera apenas a idade do candidato informada no formulário. Triagens sem idade não entram no cálculo.</p></section>
    <section className="panel motivos-triagem" aria-labelledby="motivos-triagem-titulo">
      <div className="insight-head"><div><h2 id="motivos-triagem-titulo">Motivos de negação</h2><p>{negadas.length - semMotivo} com motivo informado · {semMotivo} sem motivo registrado</p></div>
        <button type="button" className="outline-btn" onClick={() => abrirTriagens("rejeitada")}>Ver negadas <ArrowUpRight size={15} aria-hidden="true" /></button>
      </div>
      {motivos.length ? <>
        <ul>{motivos.slice(0, 5).map(({ texto, total }) => <li key={texto}><span>{texto}</span><strong>{total}</strong></li>)}</ul>
        {motivos.length > 5 && <details><summary>Ver demais motivos</summary><ul>{motivos.slice(5).map(({ texto, total }) => <li key={texto}><span>{texto}</span><strong>{total}</strong></li>)}</ul></details>}
      </> : <p>Nenhum motivo registrado nas triagens negadas.</p>}
    </section>
  </div>;
}
