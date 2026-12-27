import { buscar, filtrarAnimal, filtrarTriagem, type Criterios } from "./filtros";
import { usarNavegacaoPainel } from "./usarNavegacaoPainel";
import { classificarEquipe, normalizarConquistas, pontuarAlteracoes } from "@/dominio/gamificacao";
import { usarCadastro } from "./usarCadastro";
import { gerarRelatorio } from "@/infraestrutura/relatorio";
import { criarOperacoes, type Alterar } from "@/aplicacao/operacoes";
import type { Janela, Animal } from "@/dominio/modelos";
import type { Notificacao } from "@/dominio/modelos";
import { registrarHistoricoTriagens } from "@/dominio/historicoTriagem";
import { avisoVisivel, historicoAvisosDaPessoa, criarAvisosDeAlteracoes, criarAvisosDePrazo, prazoDoAcompanhamento } from "@/dominio/notificacoes";
import { useState, useEffect, useMemo, useRef } from "react";
import { dataRelativa, mesDaData } from "@/dominio/formatacao";
import { criarExemplo } from "@/infraestrutura/exemplo";
import { codigoFormulario } from "@/dominio/codigoFormulario";

import { mesesDeAdocao } from "@/dominio/indicadores";
import { alteracoes, novoEvento, type consultas } from "@/dominio/auditoria";
import {
  baixarPlanilha,
  registrarConsulta,
  registrarLocal,
  requisitar,
} from "@/infraestrutura/gestao";
import type { Cadastro } from "@/dominio/modelos";
import type { SelecaoExcel } from "@/infraestrutura/planilha";
export function usarPainel() {
  const fichaAnimalPendente = useRef<string | null>(null);
  const [modal, abrirJanela] = useState<Janela | null>(null),
    [toast, avisar] = useState(""),
    [notificationsOpen, mostrarNotificacoes] = useState(false),
    [mobileMenu, mostrarMenu] = useState(false),
    [reportMonth, escolherMes] = useState(mesDaData(dataRelativa())),
    [voluntarioEscolhido, escolherVoluntario] = useState("v1"),
    [usuarioDemo, definirUsuarioDemo] = useState(
      () => localStorage.getItem("resgatiticos-usuario") || "v2",
    ),
    [perfilLocal, definirPerfil] = useState(() =>
      localStorage.getItem("resgaticos-role") === "volunteer"
        ? "volunteer"
        : "coordination",
    ),
    [profileOpen, mostrarPerfis] = useState(false),
    [imageData, definirFoto] = useState("");

  const navegacao = usarNavegacaoPainel();
  const page = navegacao.entrada.pagina;
  const filtros = navegacao.filtros;
  const {
    busca: query,
    status: filter,
    especie: speciesFilter,
    extras,
  } = filtros.atuais;
  const definirBusca = (busca: string) => filtros.atualizar({ busca });
  useEffect(() => definirFoto(""), [modal?.type, modal?.item?.id]);
  useEffect(
    () => localStorage.setItem("resgaticos-role", perfilLocal),
    [perfilLocal],
  );
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => avisar(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);
  const {
    data,
    salvar,
    compartilhado,
    escritaAnimais, versaoPlanilha,
    somenteLeitura,
    ocupado,
    falha,
    recarregar,
    perfilServidor,
    idServidor,
    resumoServidor,
  } = usarCadastro();
  const alterarDados: Alterar = async (fn, message) => {
    try {
      const alterado = fn(structuredClone(data));
      const local = compartilhado ? alterado : criarAvisosDePrazo(criarAvisosDeAlteracoes(data, registrarHistoricoTriagens(data, alterado, activeUser.id)));
      const proximo = compartilhado ? local : pontuarAlteracoes(data, local, activeUser.id);
      await salvar(proximo);
      if (!compartilhado)
        registrarLocal(activeUser.id, alteracoes(data, proximo));
      avisar(message);
      abrirJanela(null);
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : "Falha ao salvar.");
    }
  };
  const operacoes = criarOperacoes(
    alterarDados,
    avisar,
    imageData,
  );
  const reportVolunteer = data.volunteers.some(
    (v) => v.id === voluntarioEscolhido,
  )
    ? voluntarioEscolhido
    : data.volunteers[0].id;
  const voluntarioDemo = data.volunteers.find(
    (v) =>
      v.id === usuarioDemo &&
      v.ativo !== false &&
      v.id !== data.volunteers[0].id,
  );
  const role =
    perfilServidor ?? (voluntarioDemo ? perfilLocal : "coordination");
  const activeUser =
    data.volunteers.find((v) => v.id === idServidor) ??
    (role === "coordination" ? data.volunteers[0] : voluntarioDemo!) ??
    data.volunteers[0];
  useEffect(() => {
    if (ocupado) return;
    const atualizar = () => { if (document.visibilityState === "visible") void recarregar().catch((erro) => avisar(String(erro))); };
    const intervalo = window.setInterval(atualizar, 300000);
    window.addEventListener("focus", atualizar);
    return () => { window.clearInterval(intervalo); window.removeEventListener("focus", atualizar); };
  }, [ocupado, recarregar]);
  const permissoes = activeUser.permissoes ?? [];
  const podeGerenciar = (secao: string) => role === "coordination" || permissoes.includes(secao as typeof permissoes[number]);
  const allowedPages = role === "coordination"
    ? ["dashboard", "animals", "fosters", "applications", "adoptions", "followups", "volunteers", "reports", "settings", ...(somenteLeitura ? ["dataSources"] : [])]
    : ["animals", ...(podeGerenciar("lares") ? ["fosters"] : []), ...(podeGerenciar("triagens") ? ["applications"] : []), ...(podeGerenciar("adocoes") ? ["adoptions"] : []), ...(podeGerenciar("acompanhamentos") ? ["followups"] : []), "reports"];
  useEffect(() => {
    if (!ocupado && !allowedPages.includes(page)) navegacao.navegar(allowedPages.includes("applications") ? "applications" : "animals", undefined, undefined, true);
  }, [page, role, activeUser.id, ocupado, somenteLeitura, permissoes]);
  useEffect(() => {
    abrirJanela(null);
    const id = fichaAnimalPendente.current;
    fichaAnimalPendente.current = null;
    if (id && page === "animals") {
      const animal = data.pets.find(p => p.id === id);
      if (animal) abrirJanela({ type: "petDetail", item: animal });
    }
    mostrarMenu(false);
    mostrarNotificacoes(false);
    mostrarPerfis(false);
  }, [navegacao.entrada.resgatiticos]);
  const consultar = (tipo: (typeof consultas)[number], id = "") =>
    registrarConsulta(compartilhado, activeUser.id, tipo, id);
  useEffect(() => {
    if (!ocupado && !compartilhado)
      registrarLocal(activeUser.id, [
        novoEvento("Iniciou sessão", "Demonstração", activeUser.id),
      ]);
  }, [ocupado, compartilhado, activeUser.id]);
  const navegar = (p: string, criterios?: Partial<Criterios>, voltar?: string) => {
    if (!allowedPages.includes(p)) return;
    mostrarMenu(false);
    mostrarNotificacoes(false);
    mostrarPerfis(false);
    navegacao.navegar(p, criterios, voltar);
  };
  const abrirAnimalDaTriagem = (animal: Animal) => {
    if (!allowedPages.includes("animals")) return;
    fichaAnimalPendente.current = animal.id;
    navegar("animals", { busca: animal.code }, "Voltar às triagens");
  };
  const trocarPerfil = (next: string, id = "v2") => {
    if (compartilhado) return;
    definirUsuarioDemo(id);
    localStorage.setItem("resgatiticos-usuario", id);
    definirPerfil(next);
    navegacao.reiniciar();
    navegacao.navegar(next === "coordination" ? "dashboard" : "animals", undefined, undefined, true);
    abrirJanela(null);
    mostrarPerfis(false);
    mostrarMenu(false);
    avisar(
      next === "coordination"
        ? "Perfil de coordenação ativo."
        : "Perfil de voluntário ativo.",
    );
  };
  const animaisPorId = useMemo(() => new Map(data.pets.map((animal) => [animal.id, animal])), [data.pets]);
  const candidaturasPorId = useMemo(() => new Map(data.applications.map((candidatura) => [candidatura.id, candidatura])), [data.applications]);
  const buscarAnimal = (id: string) => animaisPorId.get(id),
    buscarCandidatura = (id: string) => candidaturasPorId.get(id),
    buscarVoluntario = (id: string) => data.volunteers.find((x) => x.id === id),
    buscarAdocao = (id: string) => data.adoptions.find((x) => x.id === id);
  const completed = data.adoptions.filter((x) => x.status === "concluida"),
    pendingApps = data.applications.filter(
      (x) => !["rejeitada", "adotada", "aprovada", "arquivada"].includes(x.status),
    ),
    dueFollowups = completed.filter((a) => {
      const prazo = prazoDoAcompanhamento(a, data.followups.filter((f) => f.adoptionId === a.id));
      return Boolean(prazo && prazo <= dataRelativa(14));
    });
  const currentMonth = mesDaData(dataRelativa());
  const monthly = mesesDeAdocao(data);
  const scores = useMemo(() => classificarEquipe(data, somenteLeitura), [data, somenteLeitura]);
  const correspondeEspecie = (especie?: Animal["species"]) =>
    speciesFilter === "todos" || (speciesFilter === "sem_especie" ? !especie : especie === speciesFilter);
  const appList = data.applications.filter((a) => {
    const p = buscarAnimal(a.petId);
    return (
      ((filter === "arquivada") === (!!a.arquivadaPainel || a.status === "arquivada")) &&
      filtrarTriagem(a, extras) &&
      correspondeEspecie(p?.species) &&
      (filter === "todos" || filter === "arquivada" ||
        (filter === "finalizadas" ? ["aprovada", "rejeitada", "adotada"].includes(a.status) :
          filter === "abertas" ? ["nova", "triagem", "reformulada", "ajustes"].includes(a.status) :
          filter === "aprovadas" ? ["aprovada", "adotada"].includes(a.status) : a.status === filter)) &&
      buscar(query, `${codigoFormulario(a)} ${a.id} ${a.name} ${a.email} ${p?.name} ${p?.code}`)
    );
  });
  const animalList = data.pets.filter(
    (p) =>
      filtrarAnimal(p, extras) &&
      correspondeEspecie(p.species) &&
      (filter === "todos" || p.status === filter) &&
      buscar(query, `${p.name} ${p.code} ${p.breed} ${p.color}`),
  );
  if (extras.ordemEntrada) {
    const sentido=extras.ordemEntrada==="Mais tempo no abrigo"?1:-1;
    animalList.sort((a,b)=>a.entrada && b.entrada ? sentido*a.entrada.localeCompare(b.entrada) : Number(!!b.entrada)-Number(!!a.entrada));
  }
  const adocoesExibiveis = data.adoptions.filter(a => !a.registroPosAdocao || a.adoptedAt);
  const casoEmFoco = filtros.atuais.caso ? buscarAdocao(filtros.atuais.caso) : undefined;
  const adoptionList = adocoesExibiveis.filter((a) => {
    const p = buscarAnimal(a.petId),
      candidate = buscarCandidatura(a.applicationId);
    return (
      correspondeEspecie(a.registroPosAdocao?.especie ?? p?.species) &&
      (!filtros.atuais.mes || a.adoptedAt.startsWith(filtros.atuais.mes)) &&
      (!filtros.atuais.caso || a.id === filtros.atuais.caso) &&
      (filter === "todos" || a.status === filter) &&
      buscar(query, `${a.id} ${a.registroPosAdocao?.formulario ?? ""} ${a.registroPosAdocao?.animal ?? p?.name} ${a.registroPosAdocao?.tutor || candidate?.name} ${p?.code}`)
    );
  });
  const followupList = completed.filter((a) => {
    const p = buscarAnimal(a.petId),
      prazo = prazoDoAcompanhamento(a, data.followups.filter((f) => f.adoptionId === a.id)),
      due = Boolean(prazo && prazo <= dataRelativa(14));
    return (
      correspondeEspecie(a.registroPosAdocao?.especie ?? p?.species) &&
      (!filtros.atuais.caso || a.id === filtros.atuais.caso) &&
      (filter === "todos" || (filter === "precisa_acompanhar" ? due :
        filter === "sem_data" ? !prazo : !due && (!somenteLeitura || Boolean(prazo)))) &&
      buscar(
        query,
        `${a.id} ${a.registroPosAdocao?.formulario ?? ""} ${a.registroPosAdocao?.animal ?? p?.name} ${p?.code} ${a.registroPosAdocao?.tutor || buscarCandidatura(a.applicationId)?.name}`,
      )
    );
  });
  const ultimoAcompanhamento = (id: string) =>
    data.followups
      .filter((f) => f.adoptionId === id)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
  const baixarRelatorio = async (id = reportVolunteer, mes = reportMonth) => {
    try {
      await consultar("Relatório PDF", id);
      await gerarRelatorio(data, id, mes, compartilhado, somenteLeitura);
      avisar("Relatório PDF baixado.");
    } catch (e) {
      avisar(String(e));
    }
  };
  const restaurarExemplo = async () => {
    if (
      !window.confirm(
        "Restaurar os dados fictícios originais? Seus ajustes neste navegador serão substituídos.",
      )
    )
      return;
    try {
      const inicial = normalizarConquistas(criarExemplo());
      await salvar(inicial);
      registrarLocal(activeUser.id, [
        novoEvento("Restaurou", "Demonstração"),
        ...alteracoes(data, inicial),
      ]);
    } catch {
      avisar("Falha ao restaurar a demonstração.");
      return;
    }
    navegar(role === "coordination" ? "dashboard" : "animals");
    avisar("Demonstração restaurada.");
  };
  const avisos = historicoAvisosDaPessoa(data, activeUser.id);
  const unread = avisos.filter((n) => !n.read && avisoVisivel(data, n)).length;
  const marcarAvisosLidos = async (ids: string[]) => {
    try {
      if (compartilhado) {
        await requisitar("/api/notificacoes", "PATCH", { ids });
        await recarregar();
      } else {
        await salvar({ ...data, notifications: data.notifications.map((n) => ids.includes(n.id) && n.destinatario === activeUser.id ? { ...n, read: true } : n) });
        registrarLocal(activeUser.id, [novoEvento("Marcou como lidas", "Notificações", activeUser.id, `${ids.length} avisos`)]);
      }
    } catch (erro) { avisar(erro instanceof Error ? erro.message : "Falha ao marcar notificações."); }
  };
  const abrirNotificacao = (aviso: Notificacao) => {
    mostrarNotificacoes(false);
    void marcarAvisosLidos([aviso.id]);
    if (aviso.tipo === "animal") {
      const animal = data.pets.find((item) => item.id === aviso.referencia);
      if (animal) abrirJanela({ type: "petDetail", item: animal }); else navegar("animals");
    } else if (aviso.tipo === "triagem") {
      const triagem = data.applications.find((item) => item.id === aviso.referencia);
      if (triagem) abrirJanela({ type: "screening", item: triagem }); else navegar("applications");
    } else if (aviso.tipo === "adocao" || aviso.tipo === "acompanhamento") {
      const adocao = data.adoptions.find((item) => item.id === aviso.referencia);
      const destino = aviso.tipo === "adocao" ? "adoptions" : "followups";
      navegar(destino, adocao ? { caso: adocao.id } : undefined);
    } else if (aviso.tipo === "lar") navegar("fosters");
  };
  return {
    data,
    page,
    modal,
    query,
    filter,
    speciesFilter,
    toast,
    notificationsOpen,
    mobileMenu,
    reportMonth,
    reportVolunteer,
    role,
    podeGerenciar,
    profileOpen,
    imageData,
    abrirJanela,
    abrirAnimalDaTriagem,
    definirBusca,
    filtros,
    casoEmFoco,
    paginaLista: navegacao.paginaLista,
    definirPaginaLista: navegacao.definirPaginaLista,
    ultimaEtapa: navegacao.ultimaEtapa,
    rotuloVoltar: navegacao.entrada.voltar,
    voltar: () => history.back(),
    avisar,
    mostrarNotificacoes,
    mostrarMenu,
    escolherMes,
    escolherVoluntario,
    mostrarPerfis,
    definirFoto,
    alterarDados,
    allowedPages,
    activeUser,
    navegar,
    trocarPerfil,
    buscarAnimal,
    buscarCandidatura,
    buscarVoluntario,
    buscarAdocao,
    completed,
    pendingApps,
    dueFollowups,
    currentMonth,
    monthly,
    resumoServidor,
    scores,
    escritaAnimais, versaoPlanilha,
    somenteLeitura,
    appList,
    animalList,
    adoptionList,
    totalAdocoes: adocoesExibiveis.length,
    followupList,
    ultimoAcompanhamento,
    baixarRelatorio,
    restaurarExemplo,
    recarregar,
    salvarAcessoLocal: async (proximo: Cadastro, acao: string, id: string) => {
      if (compartilhado || role !== "coordination")
        throw new Error("Ação restrita.");
      await salvar(proximo);
      registrarLocal(activeUser.id, [novoEvento(acao, "Voluntário", id)]);
    },
    exportarExcel: async (selecao: SelecaoExcel) => {
      if (role !== "coordination") return false;
      try {
        await baixarPlanilha(data, compartilhado, activeUser.id, selecao);
        avisar("Planilha Excel baixada.");
        return true;
      } catch (e) {
        avisar(String(e));
        return false;
      }
    },
    unread,
    avisos,
    marcarAvisosLidos,
    abrirNotificacao,
    compartilhado,
    ocupado,
    falha,
    ...operacoes,
  };
}
export type Painel = ReturnType<typeof usarPainel>;
