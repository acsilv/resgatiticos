import {
  cores,
  desconhecido,
  faixaDoAnimal,
  faixas,
  listarCores,
  normalizar,
  opcoesBinarias,
} from "@/dominio/catalogoAnimal";
import type { Animal, Cadastro, Candidatura } from "@/dominio/modelos";
import { niveis } from "@/dominio/gamificacao";
import { esperaLonga } from "@/dominio/indicadores";

export interface Criterios {
  busca: string;
  especie: string;
  status: string;
  mes: string;
  caso: string;
  extras: Record<string, string>;
}
export const filtrosIniciais: Criterios = {
  busca: "",
  especie: "todos",
  status: "todos",
  mes: "",
  caso: "",
  extras: {},
};
export interface OpcaoFiltro {
  chave: string;
  rotulo: string;
  valores: readonly string[];
}
function unicos(valores: string[]) {
  return Array.from(new Set(valores.filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
}
export function opcoesDaPagina(pagina: string, dados: Cadastro): OpcaoFiltro[] {
  const opcao = (
    chave: string,
    rotulo: string,
    valores: readonly string[],
  ) => ({ chave, rotulo, valores });
  if (pagina === "volunteers")
    return [
      opcao(
        "nivel",
        "Nível",
        niveis.map((n) => n.label),
      ),
    ];
  if (pagina === "applications")
    return [
      opcao(
        "cidade",
        "Cidade",
        unicos(dados.applications.map((a) => a.cidade || desconhecido)),
      ),
      opcao("telas", "Telas de proteção", [...opcoesBinarias, desconhecido]),
      opcao("temGato", "Já tem gato?", [...opcoesBinarias, desconhecido]),
    ];
  if (pagina !== "animals") return [];
  return [
    opcao("lar", "Lar temporário", unicos(dados.lares.map((lar) => lar.nome))),
    opcao("ordemEntrada", "Ordenar por", ["Mais tempo no abrigo","Menos tempo no abrigo"]),
    opcao("espera", "Espera para adoção", ["Mais de 30 dias"]),
    opcao(
      "cor",
      "Cor ou padrão",
      unicos([...cores, ...dados.pets.flatMap(listarCores)]),
    ),
    opcao("faixa", "Faixa etária", [...faixas, desconhecido]),
    opcao("sexo", "Sexo", ["Fêmea", "Macho", desconhecido]),
    opcao("castrado", "Castrado", [...opcoesBinarias, desconhecido]),
    opcao("fiv", "FIV", ["Positivo", "Negativo", desconhecido]),
    opcao("felv", "FeLV", ["Positivo", "Negativo", desconhecido]),
    opcao(
      "responsavel",
      "Responsável",
      unicos(dados.pets.map((a) => a.responsavel || desconhecido)),
    ),
  ];
}
export function buscar(termo: string, ...campos: (string | undefined)[]) {
  return normalizar(campos.join(" ")).includes(normalizar(termo));
}
function corresponde(
  filtros: Record<string, string>,
  valores: Record<string, string | string[] | undefined>,
) {
  return Object.entries(filtros).every(([k, filtro]) => {
    const dado = valores[k];
    const lista =
      Array.isArray(dado) && dado.length
        ? dado
        : [typeof dado === "string" && dado ? dado : desconhecido];
    return (
      !filtro || lista.some((valor) => normalizar(valor) === normalizar(filtro))
    );
  });
}
export function filtrarAnimal(a: Animal, extras: Criterios["extras"]) {
  if (a.species !== "Gato" && (extras.fiv || extras.felv)) return false;
  const {ordemEntrada: _ordem, ...criterios}=extras;
  return corresponde(criterios, {
    lar: a.foster,
    espera: esperaLonga(a) ? "Mais de 30 dias" : "Não",
    cor: listarCores(a),
    faixa: faixaDoAnimal(a),
    sexo: a.gender,
    castrado: a.castrado,
    fiv: a.fiv === "Não testado" ? desconhecido : a.fiv,
    felv: a.felv === "Não testado" ? desconhecido : a.felv,
    responsavel: a.responsavel,
  });
}
export function respostaTela(valor?: boolean) {
  return valor === undefined ? desconhecido : valor ? "Sim" : "Não";
}
export function filtrarTriagem(a: Candidatura, extras: Criterios["extras"]) {
  return corresponde(extras, {
    cidade: a.cidade,
    temGato: a.temGato,
    telas: respostaTela(a.screens),
  });
}
