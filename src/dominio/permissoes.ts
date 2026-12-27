export const atividades = ["animais", "lares", "triagens", "adocoes", "acompanhamentos"] as const;
export type Atividade = typeof atividades[number];
export const nomeDaAtividade: Record<Atividade, string> = {
  animais: "Animais", lares: "Lares temporários", triagens: "Triagens",
  adocoes: "Adoções e taxas", acompanhamentos: "Acompanhamentos",
};
export function lerPermissoes(valor: string | undefined): Atividade[] {
  try {
    const lista: unknown = JSON.parse(valor || "[]");
    return Array.isArray(lista) ? lista.filter((item): item is Atividade => atividades.includes(item as Atividade)) : [];
  } catch { return []; }
}
