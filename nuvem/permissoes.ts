import type { Acesso } from "../src/dominio/auditoria";
import type { Cadastro } from "../src/dominio/modelos";
import { lerPermissoes, type Atividade } from "../src/dominio/permissoes";
import { falhar } from "./http";
import { concordanciaTaxa, situacaoInicialTaxa, valorTaxaAdocao } from "../src/dominio/taxaAdocao";
import { marcosAcompanhamento } from "../src/dominio/notificacoes";

export function permitido(usuario: Acesso, atividade: Atividade) {
  return usuario.perfil === "coordination" || lerPermissoes(usuario.permissoes).includes(atividade);
}
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function validarTriagensEncerradas(antes: Cadastro, depois: Cadastro) {
  for (const anterior of antes.applications.filter((item) => ["aprovada", "rejeitada", "adotada"].includes(item.status))) {
    const proxima = depois.applications.find((item) => item.id === anterior.id);
    if (!proxima) falhar(403, "Triagem encerrada não pode ser removida.");
    if (igual(anterior, proxima)) continue;
    const adocaoAnterior = antes.adoptions.find((item) => item.applicationId === anterior.id);
    const adocaoAtual = depois.adoptions.find((item) => item.applicationId === anterior.id);
    const conclusao = anterior.status === "aprovada" && proxima.status === "adotada" &&
      igual({ ...proxima, status: "aprovada" }, anterior) &&
      adocaoAnterior?.status !== "concluida" && adocaoAtual?.status === "concluida";
    if (!conclusao) falhar(403, "Triagem aprovada ou reprovada não pode ser editada.");
  }
}
function validarAcompanhamentos(antes: Cadastro, depois: Cadastro) {
  for (const registro of depois.followups) {
    const anterior = antes.followups.find((item) => item.id === registro.id);
    if (!anterior && registro.marcoMeses == null) falhar(403, "Informe a etapa do acompanhamento.");
    if (anterior && igual(anterior, registro)) continue;
    const adocao = depois.adoptions.find((item) => item.id === registro.adoptionId && item.status === "concluida");
    if (!adocao) falhar(403, "Acompanhamento exige adoção concluída.");
    if (!anterior && registro.marcoMeses) {
      const marco = marcosAcompanhamento(adocao.adoptedAt, []).find((item) => item.meses === registro.marcoMeses);
      if (!marco || registro.date < marco.data) falhar(403, "A etapa de acompanhamento ainda não chegou.");
    }
  }
  for (const adocao of depois.adoptions) {
    const registros = depois.followups.filter((item) => item.adoptionId === adocao.id);
    const anteriores = antes.followups.filter((item) => item.adoptionId === adocao.id);
    if (registros.length > Math.max(4, anteriores.length)) falhar(403, "São permitidos quatro acompanhamentos por adoção.");
    for (const meses of [0.5, 2, 3, 6]) if (registros.filter((item) => item.marcoMeses === meses).length > 1)
      falhar(403, "Etapa de acompanhamento duplicada.");
  }
}
export function filtrarCadastro(dados: Cadastro, usuario: Acesso): Cadastro {
  if (usuario.perfil === "coordination") return dados;
  const triagens = permitido(usuario, "triagens"), adocoes = permitido(usuario, "adocoes"), acompanhamentos = permitido(usuario, "acompanhamentos");
  const candidaturas = triagens ? dados.applications : adocoes || acompanhamentos
    ? dados.applications.filter((a) => dados.adoptions.some((d) => d.applicationId === a.id && (adocoes || d.status === "concluida")))
        .map((a) => ({ ...a, email: "", home: "", experience: "", motivation: "", checklist: {}, notes: "", respostas: undefined, animalDesejado: "", motivoReprovacao: undefined })) : [];
  return {
    ...dados,
    lares: permitido(usuario, "lares") || permitido(usuario, "animais") ? dados.lares : [],
    applications: candidaturas,
    adoptions: adocoes ? dados.adoptions : triagens || acompanhamentos
      ? dados.adoptions.map((a) => ({ ...a, fee: 0, feeStatus: "", feeDate: "",
        registroPosAdocao: a.registroPosAdocao && !acompanhamentos ? { ...a.registroPosAdocao, tutor: "" } : a.registroPosAdocao })) : [],
    followups: acompanhamentos ? dados.followups : [],
    triageEvents: triagens ? dados.triageEvents : [],
    conquistas: dados.conquistas.filter((c) => c.voluntario === usuario.id),
    notifications: dados.notifications.filter((aviso) => aviso.destinatario === usuario.id),
  };
}
export function validarAtualizacao(antes: Cadastro, recebido: Cadastro, usuario: Acesso): Cadastro {
  if (usuario.perfil === "coordination") {
    validarTriagensEncerradas(antes, recebido);
    validarAcompanhamentos(antes, recebido);
    return { ...recebido, notifications: antes.notifications, triageEvents: antes.triageEvents };
  }
  const base = filtrarCadastro(antes, usuario);
  if (!igual(recebido.volunteers, base.volunteers) || !igual(recebido.settings, base.settings) || !igual(recebido.conquistas, base.conquistas) || !igual(recebido.triageEvents, base.triageEvents))
    falhar(403, "Configurações e XP são controlados pelo servidor.");
  const novo: Cadastro = structuredClone(antes);
  for (const [colecao, atividade] of [["lares", "lares"], ["followups", "acompanhamentos"]] as const) {
    if (permitido(usuario, atividade)) novo[colecao] = recebido[colecao] as never;
    else if (!igual(recebido[colecao], base[colecao])) falhar(403, `Sem permissão para ${atividade}.`);
  }
  if (permitido(usuario, "triagens")) novo.applications = recebido.applications;
  else {
    const anteriores = new Map(base.applications.map((a) => [a.id, a]));
    if (recebido.applications.length !== base.applications.length) falhar(403, "Sem permissão para triagens.");
    for (const a of recebido.applications) {
      const anterior = anteriores.get(a.id);
      if (!anterior) falhar(403, "Triagem não autorizada.");
      if (igual(a, anterior)) continue;
      if (!permitido(usuario, "adocoes") || a.status !== "adotada" || anterior.status !== "aprovada" || !igual({ ...a, status: anterior.status }, anterior) ||
        !recebido.adoptions.some((d) => d.applicationId === a.id && d.status === "concluida")) falhar(403, "Alteração de triagem não autorizada.");
      novo.applications = novo.applications.map((item) => item.id === a.id ? { ...item, status: "adotada" } : item);
    }
  }
  if (permitido(usuario, "adocoes")) {
    for (const anterior of antes.adoptions.filter((a) => a.feeStatus === "dispensada")) {
      const proxima = recebido.adoptions.find((a) => a.id === anterior.id);
      if (!proxima || proxima.fee !== 0 || proxima.feeStatus !== "dispensada") falhar(403, "A taxa dispensada não pode ser cobrada.");
    }
    novo.adoptions = recebido.adoptions;
  }
  else if (permitido(usuario, "triagens")) {
    const anteriores = new Map(base.adoptions.map((a) => [a.id, a]));
    for (const a of recebido.adoptions) {
      const anterior = anteriores.get(a.id);
      if (anterior) { if (!igual(a, anterior)) falhar(403, "Sem permissão para alterar adoções."); continue; }
      const triagem = novo.applications.find((t) => t.id === a.applicationId), anteriorTriagem = antes.applications.find((t) => t.id === a.applicationId);
      const animal = antes.pets.find((p) => p.id === a.petId);
      if (!triagem || !animal || !concordanciaTaxa(animal, triagem) || triagem.status !== "aprovada" || anteriorTriagem?.status === "aprovada" || a.status !== "taxa_pendente" || a.feeStatus !== situacaoInicialTaxa(animal) || a.fee !== valorTaxaAdocao(animal, triagem, antes.settings.feeDefault) || a.petId !== triagem.petId)
        falhar(403, "Adoção pendente inválida.");
      novo.adoptions.unshift(a);
    }
    if (base.adoptions.some((a) => !recebido.adoptions.some((b) => b.id === a.id))) falhar(403, "Adoção removida.");
  } else if (!igual(recebido.adoptions, base.adoptions)) falhar(403, "Sem permissão para adoções.");
  if (permitido(usuario, "animais")) novo.pets = recebido.pets;
  else {
    const anteriores = new Map(base.pets.map((p) => [p.id, p]));
    if (recebido.pets.length !== base.pets.length) falhar(403, "Sem permissão para animais.");
    for (const pet of recebido.pets) {
      const anterior = anteriores.get(pet.id);
      if (!anterior) falhar(403, "Animal não autorizado.");
      if (igual(pet, anterior)) continue;
      const reserva = permitido(usuario, "triagens") && pet.status === "reservado" && anterior.status === "disponivel" &&
        novo.applications.some((a) => a.petId === pet.id && a.status === "aprovada" && antes.applications.find((b) => b.id === a.id)?.status !== "aprovada");
      const adotado = permitido(usuario, "adocoes") && pet.status === "adotado" && anterior.status === "reservado" &&
        novo.adoptions.some((a) => a.petId === pet.id && a.status === "concluida" && antes.adoptions.find((b) => b.id === a.id)?.status !== "concluida");
      if (!(reserva || adotado) || !igual({ ...pet, status: anterior.status }, anterior)) falhar(403, "Alteração de animal não autorizada.");
      novo.pets = novo.pets.map((item) => item.id === pet.id ? pet : item);
    }
  }
  validarTriagensEncerradas(antes, novo);
  validarAcompanhamentos(antes, novo);
  return novo;
}
