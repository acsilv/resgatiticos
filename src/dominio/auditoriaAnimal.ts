const nomes: Record<string,string> = {
  color: "Cor", age: "Idade", gender: "Sexo", conditions: "Saúde",
  notes: "Situação", contato: "Contato", responsavel: "Responsável",
};
type Mudanca = { campo: string; antes: string; depois: string };
type Detalhes = { nome: string; mudancas: Mudanca[] };

export function detalhesAnimal(nome: string, linha: string[] | undefined,
  campos: Record<string,string>, colunas: Record<string,number>) {
  const mudancas: Mudanca[] = [];
  if (linha) {
    for (const [chave, depois] of Object.entries(campos)) {
      const antes = linha[colunas[chave] - 1] ?? "";
      if (antes !== depois) mudancas.push({campo: nomes[chave] ?? chave, antes, depois});
    }
  }
  return { nome, mudancas };
}

export function lerDetalhesAnimal(texto: string): Detalhes | null {
  if (!texto.startsWith("{")) return null;
  try {
    const d = JSON.parse(texto) as Detalhes;
    if (typeof d.nome === "string" && Array.isArray(d.mudancas) &&
      d.mudancas.every(m => [m.campo,m.antes,m.depois].every(v => typeof v === "string"))) return d;
  } catch { return null; }
  return null;
}
