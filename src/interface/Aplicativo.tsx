import { useState } from "react";
import { usarAnimacaoDePagina } from "./usarAnimacaoDePagina";
import { sair } from "@/infraestrutura/autenticacao";
import { usarPainel } from "./usarPainel";
import { Acompanhamentos } from "./Acompanhamentos";
import { etapasAdocao } from "./usarNavegacaoPainel";
import { VisaoGeral } from "./VisaoGeral";
import { Animais } from "./Animais";
import { Lares } from "./Lares";
import { JornadaAdocao } from "./JornadaAdocao";
import { Equipe } from "./Equipe";
import { Relatorios } from "./Relatorios";
import { Configuracoes } from "./Configuracoes";
import { OrigemDosDados } from "./OrigemDosDados";
import { Janelas } from "./Janelas";
import {
  PawPrint,
  Settings,
  Bell,
  ChevronDown,
  Menu,
  X,
  Check,
  CheckCircle2,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";
import { formatarData } from "@/dominio/formatacao";
import { avisoVisivel } from "@/dominio/notificacoes";

import { Dialogo } from "@/interface/componentes";
import { nav } from "@/interface/catalogo";

export function Aplicativo() {
  const painel = usarPainel();
  const [atualizandoPlanilha, definirAtualizandoPlanilha] = useState(false);
  usarAnimacaoDePagina(painel.page, painel.ocupado);
  const {
    data,
    page,
    modal,
    toast,
    notificationsOpen,
    mobileMenu,
    role,
    profileOpen,
    abrirJanela,
    avisar,
    mostrarNotificacoes,
    mostrarMenu,
    mostrarPerfis,
    avisos,
    marcarAvisosLidos,
    abrirNotificacao,
    allowedPages,
    activeUser,
    navegar,
    trocarPerfil,
    unread,
    compartilhado,
    ocupado,
  } = painel;
  async function atualizarPlanilha() {
    definirAtualizandoPlanilha(true);
    try {
      await painel.recarregar();
      avisar("Dados atualizados.");
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : "Falha ao atualizar os dados.");
    } finally {
      definirAtualizandoPlanilha(false);
    }
  }
  const avisosNovos = avisos.filter((aviso) => !aviso.read && avisoVisivel(data, aviso));
  const avisosHistoricos = avisos.filter((aviso) => aviso.read || !avisoVisivel(data, aviso));
  const novasTriagens = avisos.filter((aviso) => aviso.tipo === "triagem" && !aviso.read && avisoVisivel(data, aviso)).length;
  if (painel.falha)
    return (
      <main role="alert" className="panel">
        {painel.falha}{" "}
        <button onClick={() => window.location.reload()}>
          Tentar novamente
        </button>
      </main>
    );
  if (ocupado)
    return (
      <main role="status" aria-label="Abrindo Resgatiticos" className="fixed inset-0 grid place-items-center bg-[#fcfbfd]">
        <img
          src="/logo-resgatiticos.png"
          width="56"
          height="56"
          alt=""
          className="motion-safe:animate-pulse"
        />
        <span className="somente-leitores">Abrindo Resgatiticos…</span>
      </main>
    );
  return (
    <div className="app-shell fixed inset-0 h-dvh overflow-clip">
      <div className="app-frame flex h-full w-full overflow-hidden">
        <aside id="menu-principal" className={`sidebar flex h-full min-h-0 w-[235px] shrink-0 flex-col max-[1250px]:w-[210px] ${mobileMenu ? "sidebar-open" : ""}`}>
          <div className="brand" onClick={() => navegar(role === "coordination" ? "dashboard" : allowedPages.includes("applications") ? "applications" : "animals")}>
            <img
              className="logo-ong"
              src="/logo-resgatiticos.png"
              width="38"
              height="38"
              alt=""
            />
            <span>Resgatiticos</span>
          </div>
          <button
            className="mobile-close icon-btn"
            onClick={() => mostrarMenu(false)}
            aria-label="Fechar menu"
          >
            <X size={20} />
          </button>
          <div className="nav-caption">MENU PRINCIPAL</div>
          <nav className="grid min-h-0 content-start gap-[5px]">
            {nav
              .filter(([key]) => key === "applications" ? etapasAdocao.some((etapa) => allowedPages.includes(etapa)) : allowedPages.includes(key))
              .map(([key, label, Icon]) => (
                <button
                  key={key}
                  className={`nav-item ${key === "applications" ? etapasAdocao.includes(page) ? "active" : "" : page === key ? "active" : ""}`}
                  onClick={() => navegar(key === "applications" ? (allowedPages.includes(painel.ultimaEtapa) ? painel.ultimaEtapa : etapasAdocao.find(etapa => allowedPages.includes(etapa)) ?? key) : key)}
                  aria-current={key === page || (key === "applications" && etapasAdocao.includes(page)) ? "page" : undefined}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                  {key === "applications" && novasTriagens > 0 && (
                    <b>{novasTriagens}</b>
                  )}
                </button>
              ))}
          </nav>
          <div className="sidebar-bottom mt-auto shrink-0">
            {role === "coordination" && (
              <button
                className={`nav-item settings-link ${page === "settings" ? "active" : ""}`}
                onClick={() => navegar("settings")}
              >
                <Settings size={18} />
                Configurações
              </button>
            )}
            <div className="profile-wrap">
              <button
                className="profile"
                onClick={() =>
                  compartilhado
                    ? abrirJanela({ type: "profile" })
                    : mostrarPerfis(!profileOpen)
                }
                aria-expanded={profileOpen}
                aria-label="Trocar perfil"
              >
                <div
                  className="avatar"
                  style={{ background: activeUser.color }}
                >
                  {activeUser.initials}
                </div>
                <span className="profile-name">
                  <strong>{activeUser.name}</strong>
                  <small>
                    {role === "coordination" ? "Coordenação" : "Voluntário"}
                  </small>
                </span>
                <ChevronDown size={16} />
              </button>
              {profileOpen && !compartilhado && (
                <div className="role-menu">
                  <button
                    className="role-profile-link"
                    onClick={() => {
                      mostrarPerfis(false);
                      abrirJanela({ type: "profile" });
                    }}
                  >
                    <PawPrint size={16} /> Meu perfil
                  </button>
                  <span>ACESSAR COMO</span>
                  <button
                    className={role === "coordination" ? "selected" : ""}
                    onClick={() => trocarPerfil("coordination")}
                  >
                    <div className="avatar small">MC</div>
                    <span>
                      <strong>Marina Costa</strong>
                      <small>Coordenação</small>
                    </span>
                    {role === "coordination" && <Check size={15} />}
                  </button>
                  {data.volunteers
                    .slice(1)
                    .filter((v) => v.ativo !== false)
                    .map((v) => (
                      <button
                        key={v.id}
                        className={activeUser.id === v.id ? "selected" : ""}
                        onClick={() => trocarPerfil("volunteer", v.id)}
                      >
                        <div
                          className="avatar small"
                          style={{ background: v.color }}
                        >
                          {v.initials}
                        </div>
                        <span>
                          <strong>{v.name}</strong>
                          <small>Voluntário</small>
                        </span>
                        {activeUser.id === v.id && <Check size={15} />}
                      </button>
                    ))}
                </div>
              )}
            </div>
            {compartilhado && (
              <button className="nav-item" onClick={sair}>
                Sair
              </button>
            )}
          </div>
        </aside>
        {mobileMenu && <button type="button" className="mobile-overlay" onClick={() => mostrarMenu(false)} aria-label="Fechar menu de navegação" />}
        <main className={`main-area h-full min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain ${role}`}>
          <header className="topbar">
            <button
              className="mobile-menu icon-btn"
              onClick={() => mostrarMenu(true)}
              aria-label="Abrir menu"
              aria-expanded={mobileMenu}
              aria-controls="menu-principal"
            >
              <Menu size={22} />
            </button>
            <div className="breadcrumbs">
              <span>Resgatiticos</span>
              <span className="crumb-slash">/</span>
              <strong>
                {etapasAdocao.includes(page)
                  ? "Processo de adoção"
                  : page === "settings"
                  ? "Configurações"
                  : nav.find((x) => x[0] === page)?.[1]}
              </strong>
            </div>
            <div className="top-actions">
              {compartilhado && (
                <button className="icon-btn" type="button" title="Atualizar dados da planilha"
                  aria-label="Atualizar dados da planilha" aria-busy={atualizandoPlanilha}
                  disabled={atualizandoPlanilha} onClick={() => void atualizarPlanilha()}>
                  <RefreshCw size={18} />
                </button>
              )}
              <div className="notification-wrap">
                <button
                  className="icon-btn bell-btn"
                  onClick={() => mostrarNotificacoes(!notificationsOpen)}
                  aria-label="Notificações"
                >
                  <Bell size={19} />
                  {unread > 0 && <i />}
                </button>
                {notificationsOpen && (
                  <div className="notification-pop">
                    <div className="pop-head">
                      <strong>Notificações</strong>
                      <button
                        onClick={() => {
                          void marcarAvisosLidos(avisos.filter((n) => !n.read).map((n) => n.id));
                          mostrarNotificacoes(false);
                        }}
                      >
                        Marcar lidas
                      </button>
                    </div>
                    {avisos.length ? (
                      <>{([["Novas", avisosNovos], ["Histórico · 30 dias", avisosHistoricos]] as const).map(([titulo, itens]) => itens.length > 0 && <div className="notification-group" key={titulo}><span className="notification-group-title">{titulo}</span>{itens.map((n) => (
                        <button type="button"
                          className={`notification ${n.read ? "read" : ""}`}
                          key={n.id}
                          onClick={() => abrirNotificacao(n)}
                        >
                          <span className="tiny-dot" />
                          <div>
                            <strong>{n.text}</strong>
                            <small>{formatarData(n.date)} · {n.read ? "Visualizada" : avisoVisivel(data, n) ? "Nova" : "Encerrada"}</small>
                          </div>
                        </button>
                      ))}</div>)}</>
                    ) : (
                      <p>Nenhuma notificação.</p>
                    )}
                  </div>
                )}
              </div>
              <button
                className="top-avatar"
                style={{ background: activeUser.color }}
                onClick={() => abrirJanela({ type: "profile" })}
                aria-label="Abrir meu perfil"
              >
                {activeUser.initials}
              </button>
            </div>
          </header>
          {painel.rotuloVoltar && <button type="button" className="retorno-painel" onClick={painel.voltar}><ArrowLeft size={16} /> {painel.rotuloVoltar}</button>}
          {page === "dashboard" && role === "coordination" && <VisaoGeral {...painel} />}
          {page === "animals" && <Animais {...painel} />}
          {page === "fosters" && <Lares {...painel} />}
          {page==="followups" && <Acompanhamentos {...painel} />}
          {etapasAdocao.includes(page) && <JornadaAdocao {...painel} />}
          {page === "volunteers" && <Equipe {...painel} />}
          {page === "reports" && <Relatorios {...painel} />}
          {page === "settings" && <Configuracoes {...painel} />}
          {page === "dataSources" && role === "coordination" && allowedPages.includes(page) && <OrigemDosDados />}
        </main>
      </div>
      {toast && (
        <div className="toast">
          <CheckCircle2 size={19} />
          {toast}
          <button onClick={() => avisar("")} aria-label="Fechar aviso">
            <X size={15} />
          </button>
        </div>
      )}
      {modal && (
        <Dialogo onClose={() => abrirJanela(null)}>
          {<Janelas {...painel} />}
        </Dialogo>
      )}
    </div>
  );
}
