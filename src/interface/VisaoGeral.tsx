import { ArrowUpRight, CalendarCheck2, ClipboardCheck, HeartHandshake, Plus, TrendingUp } from "lucide-react";
import { BalancoMensal } from "./IndicadoresGestao";
import { FotoAnimal, Indicador, ListaVazia, TituloPainel } from "./componentes";
import { avisoVisivel } from "@/dominio/notificacoes";
import type { Painel } from "./usarPainel";
import { InsightsCoordenacao } from "./InsightsCoordenacao";

export function VisaoGeral(painel: Painel) {
  const { completed, monthly, pendingApps, dueFollowups, resumoServidor, activeUser, navegar, abrirJanela, animalList } = painel;
  const acoes = painel.avisos.filter((aviso) => avisoVisivel(painel.data, aviso)).slice(0, 4);
  const mes = monthly[5];
  const semEspecie = resumoServidor?.semEspecieMes ?? mes.semEspecie;
  const indicadores = [
    { icon: HeartHandshake, value: resumoServidor?.totalAdotados ?? completed.filter(a => !a.registroPosAdocao || a.adoptedAt).length, label: "Adoções concluídas", sub: "Desde o início", destino: "adoptions", tone: "purple", filtros: { status: "concluida" } },
    { icon: TrendingUp, value: resumoServidor?.adocoesMes ?? mes.count, label: "Adoções no mês", sub: (resumoServidor?.gatosMes ?? mes.gatos) + " gatos · " + (resumoServidor?.caesMes ?? mes.caes) + " cães" + (semEspecie ? ` · ${semEspecie} sem espécie informada` : ""), destino: "adoptions", tone: "peach", filtros: { status: "concluida", mes: mes.key } },
    { icon: ClipboardCheck, value: resumoServidor?.triagensAbertas ?? pendingApps.length, label: "Triagens em aberto", sub: "Aguardando avaliação", destino: "applications", tone: "blue", filtros: { status: "abertas" } },
    { icon: CalendarCheck2, value: resumoServidor?.acompanhamentosPendentes ?? dueFollowups.length, label: "Acompanhamentos", sub: "Vencidos ou nos próximos 14 dias", destino: "followups", tone: "green", filtros: { status: "precisa_acompanhar" } },
  ];
  return (
    <section className="resumo-inicial">
      <div className="page-heading">
        <div>
          <h1>Olá, {activeUser.name.split(" ")[0]}</h1>
          {painel.compartilhado && <p>Dados da planilha Google · atualização ao abrir, ao voltar à aba e a cada 5 minutos.</p>}
        </div>
        {(painel.somenteLeitura ? painel.escritaAnimais : painel.podeGerenciar("animais")) && <button className="primary-btn" onClick={() => painel.abrirJanela({ type: "pet" })}><Plus size={17} /> Cadastrar animal</button>}
      </div>
      <div className="stats-grid">
        {indicadores.map(({ destino, filtros, ...indicador }) => painel.allowedPages.includes(destino)
          ? <button key={indicador.label} className="atalho-indicador" onClick={() => navegar(destino, filtros, "Voltar à visão geral")}><Indicador {...indicador} /></button>
          : <div className="indicador-leitura" key={indicador.label}><Indicador {...indicador} /></div>)}
      </div>
      <div className="dashboard-grid resumo-linha">
        {painel.role === "coordination" && (
          <section className="panel resumo-grafico">
            <TituloPainel title="Adoções por mês" subtitle="Últimos seis meses" />
            <BalancoMensal monthly={monthly} />
          </section>
        )}
        <section className="panel activity-panel">
        <TituloPainel title="Próximas ações" subtitle="O que precisa de atenção" />
        <div className="action-list">
          {acoes.map((aviso) => (
            <button className={`action-row ${aviso.read ? "action-read" : ""}`} key={aviso.id} onClick={() => painel.abrirNotificacao(aviso)}>
              <span className={`action-icon ${aviso.tipo === "acompanhamento" ? "mint" : "lavender"}`}>{aviso.tipo === "acompanhamento" ? <CalendarCheck2 size={17} /> : aviso.tipo === "adocao" ? <HeartHandshake size={17} /> : <ClipboardCheck size={17} />}</span>
              <span><strong>{aviso.text}</strong><small>{aviso.read ? "Visualizada" : "Nova notificação"}</small></span>
              <ArrowUpRight size={17} />
            </button>
          ))}
          {!acoes.length && <ListaVazia text="Nenhuma notificação que precise de atenção." />}
        </div>
        </section>
      </div>
      {painel.role === "coordination" && <InsightsCoordenacao painel={painel} />}
      {painel.role !== "coordination" && <div className="dashboard-grid lower">
        <section className="panel">
          <TituloPainel title="Animais disponíveis" subtitle="Prontos para encontrar uma família" action="Ver todos" onClick={() => navegar("animals")} />
          <div className="mini-pets">
            {animalList.filter((animal) => animal.status === "disponivel").slice(0, 3).map((animal) => (
              <button className="mini-pet" key={animal.id} onClick={() => abrirJanela({ type: "petDetail", item: animal })}>
                <FotoAnimal pet={animal} /><strong>{animal.name}</strong><small>{animal.code}</small><ArrowUpRight size={16} />
              </button>
            ))}
          </div>
        </section>
      </div>}
    </section>
  );
}
