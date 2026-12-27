import type { Animal, Adocao } from "./modelos";

export const desconhecido = "Não informado";
export const situacoes = ["Procurando lar", "Em tratamento", "Prenha"] as const;
export const faixas = ["Filhote", "Adulto", "Idoso"] as const;
export const testes = ["Positivo", "Negativo", "Não testado"] as const;
export const cores = [
  "Branco",
  "Preto",
  "Cinza",
  "Laranja",
  "Caramelo",
  "Tigrinho",
  "Frajola",
  "Escaminha",
  "Marrom",
  "Siamês",
];
export const opcoesBinarias = ["Sim", "Não"] as const;
export function listarCores(animal?: Animal) {
  const variantes: Record<string, string> = { branca: "Branco", preta: "Preto", rajado: "Tigrinho", rajada: "Tigrinho" };
  return (animal?.color ?? "")
    .split(/[,;]|\s+e\s+/i)
    .map((cor) => cor.trim())
    .filter(Boolean)
    .map(cor => variantes[normalizar(cor)] ?? cores.find(opcao => normalizar(opcao) === normalizar(cor)) ?? cor);
}
export function faixaDoAnimal(animal: Animal) {
  if (/\bfilhotes?\b/i.test(animal.age)) return "Filhote";
  if (/\badult[oa]s?\b/i.test(animal.age)) return "Adulto";
  if (/\bidos[oa]s?\b/i.test(animal.age)) return "Idoso";
  if (animal.faixa) return animal.faixa;
  const meses = animal.age.toLowerCase().match(/(\d+)\s*m[eê]s/);
  return /filhote/i.test(animal.age) || (meses && Number(meses[1]) < 12)
    ? "Filhote"
    : desconhecido;
}
export function dataDeSaida(animal: Animal, adocoes: Adocao[]) {
  return adocoes.find(
    (adocao) => adocao.petId === animal.id && adocao.status === "concluida",
  )?.adoptedAt;
}
export function normalizar(texto: string) {
  return texto
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
