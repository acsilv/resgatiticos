import type { Animal, Candidatura } from "./modelos";

export function concordanciaTaxa(animal: Animal, candidatura: Candidatura) {
  const taxa = candidatura.respostas?.taxa;
  return Boolean(animal.adocaoEspecial) || !candidatura.respostas || (typeof taxa==="string" && taxa.trim().toLowerCase()==="sim");
}

export function valorTaxaAdocao(animal: Animal, candidatura: Candidatura, valorPadrao: number) {
  return animal.adocaoEspecial ? 0 : candidatura.respostas ? 180 : valorPadrao;
}

export function situacaoInicialTaxa(animal: Animal) {
  return animal.adocaoEspecial ? "dispensada" : "pendente";
}
