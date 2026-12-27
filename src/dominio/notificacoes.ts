import type { Acompanhamento, Adocao, Cadastro, Notificacao } from "./modelos";
import { dataRelativa } from "./formatacao";

type Tipo = NonNullable<Notificacao["tipo"]>;
function somarMeses(data: string, meses: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return "";
  const [ano, mes, dia] = data.split("-").map(Number);
  const primeiro = new Date(Date.UTC(ano, mes - 1 + meses, 1));
  const ultimoDia = new Date(Date.UTC(primeiro.getUTCFullYear(), primeiro.getUTCMonth() + 1, 0)).getUTCDate();
  primeiro.setUTCDate(Math.min(dia, ultimoDia));
  return primeiro.toISOString().slice(0, 10);
}
function somarDias(data: string, dias: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return "";
  const dataUtc = new Date(`${data}T00:00:00Z`);
  dataUtc.setUTCDate(dataUtc.getUTCDate() + dias);
  return dataUtc.toISOString().slice(0, 10);
}
export function marcosAcompanhamento(adocao: string | Adocao, registros: Acompanhamento[]) {
  if (typeof adocao !== "string" && adocao.controlesPlanilha) {
    return ([0.5, 2, 3, 6] as const).map(meses => ({ meses,
      data: adocao.controlesPlanilha?.find(controle => controle.etapa === meses)?.data ?? "",
      registro: registros.find(item => item.marcoMeses === meses && item.status === "concluido"),
    })).filter(marco => marco.data || marco.registro);
  }
  const adotadoEm = typeof adocao === "string" ? adocao : adocao.adoptedAt;
  const legados = registros.filter((item) => !item.marcoMeses).sort((a, b) => a.date.localeCompare(b.date));
  let indiceLegado = 0;
  return ([0.5, 2, 3, 6] as const).map((meses) => ({
    meses,
    data: meses === 0.5 ? somarDias(adotadoEm, 15) : somarMeses(adotadoEm, meses),
    registro: registros.find((item) => item.marcoMeses === meses) ?? (meses >= 3 ? legados[indiceLegado++] : undefined),
  }));
}
export const rotuloMarco = (meses: number) => meses === 0.5 ? "15 dias" : `${meses} meses`;
export function nomeDoControle(adocao: Adocao, etapa: number) {
  return adocao.controlesPlanilha ? `${[0.5, 2, 3, 6].indexOf(etapa) + 1}º controle` : rotuloMarco(etapa);
}
export function prazoDoAcompanhamento(adocao: string | Adocao, registros: Acompanhamento[] = []) {
  return marcosAcompanhamento(adocao, registros).reduce((prazo, item) =>
    !item.registro && item.data && (!prazo || item.data < prazo) ? item.data : prazo, "");
}
function adicionar(dados: Cadastro, tipo: Tipo, referencia: string, texto: string, pessoas: string[], chaveBase: string, data = dataRelativa()) {
  for (const destinatario of pessoas) {
    const chave = `${chaveBase}:${destinatario}`;
    if (dados.notifications.some((aviso) => aviso.chave === chave)) continue;
    dados.notifications.unshift({ id: chave, chave, destinatario, tipo, referencia, text: texto, date: data, read: false });
  }
}
function resolver(dados: Cadastro, tipo: Tipo, referencia: string) {
  dados.notifications = dados.notifications.map((aviso) => aviso.tipo === tipo && aviso.referencia === referencia
    ? { ...aviso, resolvida: true } : aviso);
}
export function criarAvisosDeAlteracoes(antes: Cadastro, depois: Cadastro): Cadastro {
  const dados = { ...depois, notifications: structuredClone(antes.notifications) };
  const candidaturas = new Map(antes.applications.map((item) => [item.id, item]));
  for (const item of dados.applications) {
    const anterior = candidaturas.get(item.id);
    if (anterior && (anterior.status !== item.status || anterior.assignee !== item.assignee)) {
      resolver(dados, "triagem", item.id);
    }
  }
  const adocoes = new Map(antes.adoptions.map((item) => [item.id, item]));
  for (const item of dados.adoptions) {
    const anterior = adocoes.get(item.id);
    if (!anterior && item.status === "taxa_pendente" && dados.applications.some((triagem) => triagem.id === item.applicationId && triagem.status === "aprovada")) {
      const animal = dados.pets.find((pet) => pet.id === item.petId);
      adicionar(dados, "adocao", item.id, `${animal?.name ?? "Animal"}: triagem aprovada, adoção pronta para andamento`, [item.volunteerId], `adocao:aprovada:${item.id}`);
    }
    if (anterior?.status !== "concluida" && item.status === "concluida") {
      resolver(dados, "adocao", item.id);
      const animal = dados.pets.find((pet) => pet.id === item.petId);
      if (item.followupVolunteerId) adicionar(dados, "acompanhamento", item.id, `${animal?.name ?? "Animal"}: pós-adoção sob sua responsabilidade, com contatos em 15 dias, 2, 3 e 6 meses`, [item.followupVolunteerId], `acompanhamento:inicio:${item.id}`);
    }
  }
  const acompanhamentos = new Map(antes.followups.map((item) => [item.id, item]));
  for (const item of dados.followups)
    if (!acompanhamentos.has(item.id) || acompanhamentos.get(item.id)?.marcoMeses !== item.marcoMeses)
      dados.notifications = dados.notifications.map((aviso) => aviso.tipo === "acompanhamento" && aviso.referencia === item.adoptionId && aviso.chave?.startsWith(`acompanhamento:${item.adoptionId}:${item.marcoMeses ?? 3}:`)
        ? { ...aviso, resolvida: true } : aviso);
  return dados;
}
export function criarAvisosDePrazo(original: Cadastro, hoje = dataRelativa()): Cadastro {
  const dados = { ...original, notifications: structuredClone(original.notifications) };
  for (const adocao of dados.adoptions.filter((item) => item.status === "concluida")) {
    const registros = dados.followups.filter((item) => item.adoptionId === adocao.id);
    for (const marco of marcosAcompanhamento(adocao, registros)) {
      if (!marco.data || marco.registro) continue;
      const dataAviso = new Date(`${marco.data}T00:00:00Z`);
      dataAviso.setUTCDate(dataAviso.getUTCDate() - 3);
      const tresDiasAntes = dataAviso.toISOString().slice(0, 10);
      const etapa = hoje === tresDiasAntes ? "antes" : hoje === marco.data ? "hoje" : "";
      if (!etapa) continue;
      const animal = dados.pets.find((item) => item.id === adocao.petId);
      const ultimoResponsavel = registros.at(-1)?.volunteerId;
      const responsavel = adocao.followupVolunteerId || (dados.volunteers.some(v => v.id === ultimoResponsavel) ? ultimoResponsavel : dados.volunteers[0]?.id);
      if (responsavel) adicionar(dados, "acompanhamento", adocao.id, `${adocao.registroPosAdocao?.animal ?? animal?.name ?? "Animal"}: ${adocao.controlesPlanilha ? nomeDoControle(adocao, marco.meses) : `acompanhamento de ${rotuloMarco(marco.meses)}`} ${etapa === "antes" ? "em 3 dias" : "previsto para hoje"}`, [responsavel], `acompanhamento:${adocao.id}:${marco.meses}:${etapa}:${marco.data}`, hoje);
    }
  }
  return dados;
}
export function avisoVisivel(dados: Cadastro, aviso: Notificacao) {
  if (aviso.resolvida) return false;
  if (aviso.tipo === "triagem") {
    const candidatura = dados.applications.find((item) => item.id === aviso.referencia);
    return Boolean(candidatura?.respostas && candidatura.status === "nova" && (
      aviso.chave?.startsWith("formulario:triagem:") ||
      /^triagem:[a-f0-9-]{36}:nova:[^:]+$/.test(aviso.chave ?? "")
    ));
  }
  if (aviso.tipo === "adocao")
    return Boolean(dados.adoptions.some((item) => item.id === aviso.referencia && item.status === "taxa_pendente") && aviso.chave?.startsWith("adocao:aprovada:"));
  return aviso.tipo === "acompanhamento" && (
    /^acompanhamento:[^:]+:(0\.5|2|3|6):(antes|hoje):\d{4}-\d{2}-\d{2}:[^:]+$/.test(aviso.chave ?? "") ||
    Boolean(aviso.chave?.startsWith("acompanhamento:inicio:") && dados.adoptions.some((item) => item.id === aviso.referencia && item.status === "concluida"))
  );
}
export function avisosDaPessoa(dados: Cadastro, usuarioId: string) {
  return dados.notifications.filter((aviso) => aviso.destinatario === usuarioId && avisoVisivel(dados, aviso));
}
export function historicoAvisosDaPessoa(dados: Cadastro, usuarioId: string, hoje = dataRelativa()) {
  const limite = new Date(`${hoje}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() - 30);
  return dados.notifications.filter((aviso) => aviso.destinatario === usuarioId && aviso.date >= limite.toISOString().slice(0, 10))
    .sort((a, b) => b.date.localeCompare(a.date));
}
