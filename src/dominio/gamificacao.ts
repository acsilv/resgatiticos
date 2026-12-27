import type { Cadastro } from "./modelos";

export const pontos = { animal: 25, lar: 25, triagem: 25, adocao: 25, acompanhamento: 25 } as const;
export const niveis = [
  { label: "Ferro", tone: "iron", minimo: 0, cor: "#858c94" },
  { label: "Bronze", tone: "bronze", minimo: 500, cor: "#bb713e" },
  { label: "Ouro", tone: "gold", minimo: 2000, cor: "#dfa514" },
  { label: "Esmeralda", tone: "emerald", minimo: 5000, cor: "#21ae70" },
  { label: "Diamante", tone: "diamond", minimo: 10000, cor: "#20d6dc" },
] as const;
export function calcularXP(...quantidades: number[]) { return quantidades.reduce((total, n) => total + n, 0) * 25; }
export function obterSelo(xp: number) { return niveis.reduce<(typeof niveis)[number]>((atual, nivel) => xp >= nivel.minimo ? nivel : atual, niveis[0]); }
export function calcularProgresso(xp: number) {
  const atual = obterSelo(xp), proximo = niveis.find((nivel) => nivel.minimo > xp);
  return proximo ? { percent: Math.floor(100 * (xp - atual.minimo) / (proximo.minimo - atual.minimo)), remaining: proximo.minimo - xp, next: proximo.label }
    : { percent: 100, remaining: 0, next: "Nível máximo alcançado" };
}
type Conquista = Cadastro["conquistas"][number];
const etapasEncerradas = new Set(["aprovada", "rejeitada", "adotada"]);

export function conquistasDaPlanilha(dados: Cadastro): Conquista[] {
  const equipe = new Set(dados.volunteers.map(v => v.id));
  const conquistas = new Map<string, Conquista>();
  for (const triagem of dados.applications) {
    if (!triagem.codigo || !equipe.has(triagem.assignee) || !etapasEncerradas.has(triagem.status)) continue;
    const id = `triagem:${triagem.codigo}`;
    conquistas.set(id, { id, voluntario: triagem.assignee, atividade: "triagem", registro: triagem.id,
      pontos: pontos.triagem, instante: triagem.screenedAt ?? "" });
  }
  for (const contato of dados.followups) {
    if (contato.marcoMeses !== 0.5 || contato.status !== "concluido" || !equipe.has(contato.volunteerId)) continue;
    const id = `acompanhamento:${contato.adoptionId}:primeiro`;
    conquistas.set(id, { id, voluntario: contato.volunteerId, atividade: "acompanhamento", registro: contato.id,
      pontos: pontos.acompanhamento, instante: "" });
  }
  return [...conquistas.values()];
}

export function normalizarConquistas(dados: Cadastro): Cadastro {
  if (dados.conquistas.length) return dados;
  const conquistas: Conquista[] = [];
  const adicionar = (id: string, voluntario: string, atividade: Conquista["atividade"], registro: string, instante: string) => {
    if (voluntario && !conquistas.some((item) => item.id === id)) conquistas.push({ id, voluntario, atividade, registro, pontos: 25, instante });
  };
  dados.applications.filter((a) => a.screenedAt && ["aprovada", "rejeitada", "adotada"].includes(a.status))
    .forEach((a) => adicionar(`triagem:${a.id}`, a.assignee, "triagem", a.id, a.screenedAt!));
  dados.adoptions.filter((a) => a.status === "concluida")
    .forEach((a) => adicionar(`adocao:${a.id}`, a.volunteerId, "adocao", a.id, a.adoptedAt));
  dados.followups.filter((f) => f.status === "concluido")
    .forEach((f) => adicionar(`acompanhamento:${f.adoptionId}:${f.date.slice(0, 7)}`, f.volunteerId, "acompanhamento", f.id, f.date));
  return { ...dados, conquistas };
}
export function pontuarAlteracoes(antes: Cadastro, depois: Cadastro, autor: string): Cadastro {
  const conquistas = [...normalizarConquistas(antes).conquistas];
  const instante = new Date().toISOString();
  const adicionar = (id: string, atividade: Conquista["atividade"], registro: string) => {
    if (!conquistas.some((item) => item.id === id)) conquistas.push({ id, voluntario: autor, atividade, registro, pontos: 25, instante });
  };
  const animais = new Set(antes.pets.map((a) => a.id)), lares = new Set(antes.lares.map((l) => l.id));
  depois.pets.filter((a) => !animais.has(a.id)).forEach((a) => adicionar(`animal:${a.id}`, "animal", a.id));
  depois.lares.filter((l) => !lares.has(l.id)).forEach((l) => adicionar(`lar:${l.id}`, "lar", l.id));
  const triagens = new Map(antes.applications.map((a) => [a.id, a]));
  depois.applications.filter((a) => ["aprovada", "rejeitada"].includes(a.status) && !["aprovada", "rejeitada", "adotada"].includes(triagens.get(a.id)?.status || ""))
    .forEach((a) => adicionar(`triagem:${a.id}`, "triagem", a.id));
  const adocoes = new Map(antes.adoptions.map((a) => [a.id, a]));
  depois.adoptions.filter((a) => a.status === "concluida" && adocoes.get(a.id)?.status !== "concluida")
    .forEach((a) => adicionar(`adocao:${a.id}`, "adocao", a.id));
  const acompanhamentos = new Map(antes.followups.map((f) => [f.id, f]));
  depois.followups.filter((f) => f.status === "concluido" && f.date && (!acompanhamentos.has(f.id) || JSON.stringify(acompanhamentos.get(f.id)) !== JSON.stringify(f)))
    .forEach((f) => adicionar(`acompanhamento:${f.adoptionId}:${f.date.slice(0, 7)}`, "acompanhamento", f.id));
  return { ...depois, conquistas };
}
export function classificarEquipe(data: Cadastro, planilha = false) {
  const conquistas = data.conquistas;
  const completed = data.adoptions.filter((a) => a.status === "concluida");
  return data.volunteers.map((v) => ({
    ...v,
    animais: planilha ? data.pets.filter(animal => animal.status !== "adotado" && animal.voluntarioPlanilhaId === v.id).length :
      conquistas.filter((c) => c.voluntario === v.id && c.atividade === "animal").length,
    lares: conquistas.filter((c) => c.voluntario === v.id && c.atividade === "lar").length,
    triages: planilha ? conquistas.filter(c => c.voluntario === v.id && c.atividade === "triagem").length :
      data.applications.filter(a => a.assignee === v.id && a.screenedAt).length,
    adopted: completed.filter((a) => a.volunteerId === v.id).length,
    followups: planilha ? conquistas.filter(c => c.voluntario === v.id && c.atividade === "acompanhamento").length :
      data.followups.filter(f => f.volunteerId === v.id && f.status === "concluido").length,
    points: conquistas.filter((c) => c.voluntario === v.id).reduce((soma, c) => soma + c.pontos, 0),
  })).sort((a, b) => b.points - a.points);
}
