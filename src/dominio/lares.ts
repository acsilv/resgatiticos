import type { Cadastro, LarTemporario } from "./modelos";

export function ocupacaoDoLar(dados: Cadastro, larId: string): number {
  return dados.pets.filter((animal) => animal.larId === larId && animal.status !== "adotado").length;
}

export function normalizarLares(dados: Cadastro): Cadastro {
  const lares = [...dados.lares];
  const porNome = new Map(lares.map((lar) => [lar.nome.trim().toLocaleLowerCase("pt-BR"), lar.id]));
  const pets = dados.pets.map((animal) => {
    if (animal.larId || !animal.foster.trim()) return animal;
    const nome = animal.foster.trim();
    const chave = nome.toLocaleLowerCase("pt-BR");
    let larId = porNome.get(chave);
    if (!larId) {
      larId = `lar-legado-${lares.length + 1}`;
      const lar: LarTemporario = { id: larId, nome, responsavel: "", contato: "", cidade: "", endereco: "", capacidade: null, ativo: true };
      lares.push(lar);
      porNome.set(chave, larId);
    }
    return { ...animal, larId };
  });
  return { ...dados, lares, pets };
}

export function validarCapacidade(dados: Cadastro, antes?: Cadastro): void {
  for (const lar of dados.lares) {
    if (lar.capacidade === null) continue;
    const excesso = ocupacaoDoLar(dados, lar.id) - lar.capacidade;
    if (excesso <= 0) continue;
    const capacidadeAnterior = antes?.lares.find((item) => item.id === lar.id)?.capacidade;
    const excessoAnterior = antes && capacidadeAnterior != null
      ? Math.max(0, ocupacaoDoLar(antes, lar.id) - capacidadeAnterior)
      : 0;
    if (excesso > excessoAnterior)
      throw new Error(`O lar ${lar.nome} excede a capacidade informada.`);
  }
}
