import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { filtrosIniciais, type Criterios } from "./filtros";

const rotas = {
  dashboard: "visao-geral", animals: "animais", fosters: "lares", applications: "triagens",
  adoptions: "adocoes", followups: "pos-adocao", volunteers: "voluntarios", reports: "relatorios",
  settings: "configuracoes", dataSources: "origem-dos-dados",
};
export const etapasAdocao: readonly string[] = ["applications", "adoptions"];

type Entrada = { resgatiticos: string; pagina: string; voltar?: string };
type Vista = { criterios: Criterios; paginaLista: number; rolagem: number };
const vistaInicial: Vista = { criterios: filtrosIniciais, paginaLista: 1, rolagem: 0 };
const areaPrincipal = () => document.querySelector<HTMLElement>(".main-area");

function paginaDaUrl() {
  const area = new URL(location.href).searchParams.get("area");
  return Object.entries(rotas).find(([, rota]) => rota === area)?.[0] ?? "dashboard";
}

function urlDaPagina(pagina: string) {
  const url = new URL(location.href);
  if (pagina === "dashboard") url.searchParams.delete("area");
  else url.searchParams.set("area", rotas[pagina as keyof typeof rotas]);
  return url;
}

export function usarNavegacaoPainel() {
  const [entrada, definirEntrada] = useState<Entrada>(() => ({ resgatiticos: crypto.randomUUID(), pagina: paginaDaUrl() }));
  const [vista, definirVista] = useState(vistaInicial);
  const atual = useRef({ entrada, vista });
  const porEntrada = useRef(new Map<string, Vista>());
  const porPagina = useRef(new Map<string, Vista>());
  const ultimaEtapa = useRef(etapasAdocao.includes(entrada.pagina) ? entrada.pagina : "applications");

  function guardarVista() {
    const { entrada, vista } = atual.current;
    const salva = { ...vista, rolagem: areaPrincipal()?.scrollTop ?? 0 };
    porEntrada.current.set(entrada.resgatiticos, salva);
    porPagina.current.set(entrada.pagina, salva);
  }

  function abrir(entrada: Entrada, vista: Vista) {
    atual.current = { entrada, vista };
    if (etapasAdocao.includes(entrada.pagina)) ultimaEtapa.current = entrada.pagina;
    definirEntrada(entrada);
    definirVista(vista);
  }

  useEffect(() => {
    history.replaceState(atual.current.entrada, "", urlDaPagina(atual.current.entrada.pagina));
    function restaurar(evento: PopStateEvent) {
      guardarVista();
      const entrada: Entrada = evento.state?.resgatiticos ? evento.state : {
        resgatiticos: crypto.randomUUID(), pagina: paginaDaUrl(),
      };
      abrir(entrada, porEntrada.current.get(entrada.resgatiticos) ?? vistaInicial);
    }
    window.addEventListener("popstate", restaurar);
    return () => window.removeEventListener("popstate", restaurar);
  }, []);

  useLayoutEffect(() => {
    areaPrincipal()?.scrollTo({ top: atual.current.vista.rolagem, behavior: "instant" });
  }, [entrada]);

  function navegar(pagina: string, criterios?: Partial<Criterios>, voltar?: string, substituir = false) {
    if (pagina === atual.current.entrada.pagina && !criterios && !substituir) return;
    if (!substituir) guardarVista();
    const entrada: Entrada = { resgatiticos: crypto.randomUUID(), pagina, voltar };
    const vista = criterios ? { ...vistaInicial, criterios: { ...filtrosIniciais, ...criterios } }
      : porPagina.current.get(pagina) ?? vistaInicial;
    if (substituir) history.replaceState(entrada, "", urlDaPagina(pagina));
    else history.pushState(entrada, "", urlDaPagina(pagina));
    abrir(entrada, vista);
  }

  function atualizarVista(mudanca: Partial<Vista>) {
    atual.current.vista = { ...atual.current.vista, ...mudanca };
    definirVista(atual.current.vista);
  }

  function atualizar(mudanca: Partial<Criterios>) {
    atualizarVista({ criterios: { ...atual.current.vista.criterios, ...mudanca }, paginaLista: 1 });
  }

  return {
    entrada, ultimaEtapa: ultimaEtapa.current, navegar,
    paginaLista: vista.paginaLista,
    definirPaginaLista: (paginaLista: number) => atualizarVista({ paginaLista }),
    reiniciar: () => { porEntrada.current.clear(); porPagina.current.clear(); ultimaEtapa.current = "applications"; },
    filtros: {
      atuais: vista.criterios, atualizar,
      extra: (chave: string, valor: string) => atualizar({ extras: { ...atual.current.vista.criterios.extras, [chave]: valor } }),
      limpar: () => atualizar(filtrosIniciais),
    },
  };
}
