export const opcoesAnimalPlanilha = {
  color: ["BRANCO", "LARANJA", "TRICOLOR", "TIGRINHO", "SIAMES/SIALATA", "FRAJOLA", "ESCAMINHA", "PRETO", "CINZA"],
  age: ["FILHOTE", "ADULTO", "IDOSO", "A RESGATAR", "1ano", "2anos", "3anos", "4anos", "5anos", "6anos", "7anos", "45dias", "2meses", "6meses", "8meses", "MAMANDO"],
  gender: ["MACHO", "FEMÊA", "NÃO IDENTIFICADOS"],
  conditions: ["CASTRADO", "NÃO CASTRADO", "FIVeFELV+", "FIV+", "FELV+", "NEGATIVO FF", "NÃO IDENTIFICADO", "PIF", "FELV-", "FIV-"],
  notes: ["EM TRATAMENTO", "PROCURANDO LAR", "PROCURANDO LT", "FILHO ÚNICO", "ADOÇÃO CONJUNTA", "ADOÇÃO ESPECIAL", "VANIA", "LT", "ADOTADO", "NICE"],
} as const;

export type CampoAnimalPlanilha = keyof typeof opcoesAnimalPlanilha;

export function opcoesDoAnimal(campo: CampoAnimalPlanilha, gato: boolean): string[] {
  const extras: Partial<Record<CampoAnimalPlanilha, string[]>> = gato
    ? { notes: ["PRENHA"] }
    : { color: ["SRD", "PIT"], conditions: ["Mãe com filhote"], notes: ["PROCURANDO TUTOR"] };
  return [...opcoesAnimalPlanilha[campo], ...(extras[campo] ?? [])];
}

export function ehCampoAnimalPlanilha(campo: string): campo is CampoAnimalPlanilha {
  return Object.hasOwn(opcoesAnimalPlanilha, campo);
}
