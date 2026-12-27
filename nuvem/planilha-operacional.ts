import { cadastro, type Cadastro, type Animal, type Candidatura } from "../src/dominio/modelos";
import { normalizar } from "../src/dominio/catalogoAnimal";
import type { AlteracaoCelula, LeituraAbas } from "./apps-script";
import { reconhecerVoluntario, type PalavrasVoluntarios } from "./palavras-voluntarios";
import { conquistasDaPlanilha } from "../src/dominio/gamificacao";

const FORM = " FORMS | RESGATITICOS", TRIAGEM = "TRIAGENS", POS = "PÓS-ADOÇÃO";
const GATOS = "GATOS DISPONÍVEIS", CAES = "CÃES";
const ADOCOES = "ADOÇÕES", LARES = "LARES TEMPORÁRIOS";
const semResponsavel = "sheet-sem-responsavel";
const valor = (linha: string[], coluna: number) => (linha[coluna - 1] ?? "").trim();
const semMetadados = Object.freeze({});
function jsonSeguro(texto: string): Record<string, unknown> {
  if (!texto.startsWith("{")) return semMetadados;
  try { const dado: unknown = JSON.parse(texto); return dado && typeof dado === "object" && !Array.isArray(dado) ? dado as Record<string, unknown> : {}; }
  catch { return semMetadados; }
}
const dataIso = (texto: string) => {
  const match = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  const iso = match ? `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}` : texto;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const instante = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(instante.getTime()) && instante.toISOString().slice(0, 10) === iso ? iso : "";
};
function dataDoControle(texto: string, dataAdocao: string) {
  const completa = dataIso(texto);
  if (completa) return completa;
  const diaEMes = texto.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (!diaEMes || !dataAdocao) return "";
  const ano = Number(dataAdocao.slice(0, 4));
  const dia = diaEMes[1].padStart(2, "0"), mes = diaEMes[2].padStart(2, "0");
  const anoDoControle = `${mes}-${dia}` < dataAdocao.slice(5) ? ano + 1 : ano;
  return dataIso(`${anoDoControle}-${mes}-${dia}`);
}
const numero = (texto: string) => /^\d{4,}$/.test(texto) ? Number(texto) : null;
const tituloAnimal = (texto: string) => texto.replace(/^\d{4,}\s*\//, "").replace(/\s*\([PMG]\/?[PMG]?\)$/, "").trim();
const chaveNome = (texto: string) => normalizar(tituloAnimal(texto)).replace(/[^a-z0-9]/g, "");

function telefoneDoLar(contato: string) {
  const digitos = contato.replace(/\D/g, "");
  const local = digitos.length > 11 && digitos.startsWith("55") ? digitos.slice(2) : digitos;
  return /^\d{10,11}$/.test(local) ? local : "";
}

function statusAnimal(texto: string): Animal["status"] {
  const status = normalizar(texto);
  return status.includes("adotado") ? "adotado" : status.includes("reservado") ? "reservado" : status.includes("indisponivel") ? "indisponivel" : "disponivel";
}
export const statusOficiais = {
  "Aguardando retirada":"AGUARD. RETIRADA", "Aguardando taxa":"AGUARD. TAXA",
  "Termo assinado":"TERMO ASSINADO", "Desistiu":"DESISTIU",
} as const;
export function etapaDaPlanilha(texto:string) {
  const valor=texto.trim().toUpperCase();
  return (Object.keys(statusOficiais) as (keyof typeof statusOficiais)[]).find(k=>statusOficiais[k]===valor);
}
export function testesFelinos(saude:string) {
  const resultados = {fiv:new Set<"Positivo"|"Negativo">(),felv:new Set<"Positivo"|"Negativo">()};
  for (const termo of saude.toUpperCase().replace(/[−–]/g,"-").split(/[,;\n]/)) {
    const item=termo.replace(/\s/g,"");
    if (/^(NEGATIV[OA]FF|FIVEFELV[+-]|FIV\/FELV[+-])$/.test(item)) {
      const sinal=item.endsWith("+")?"Positivo":"Negativo";
      resultados.fiv.add(sinal);
      resultados.felv.add(sinal);
    } else for(const [,nome,sinal] of item.matchAll(/(FIV|FELV)([+-])/g))
      resultados[nome==="FIV"?"fiv":"felv"].add(sinal==="+"?"Positivo":"Negativo");
  }
  return {fiv:resultados.fiv.size===1?[...resultados.fiv][0]:undefined,
    felv:resultados.felv.size===1?[...resultados.felv][0]:undefined};
}

export function statusTriagem(texto: string): Candidatura["status"] {
  const etapa=etapaDaPlanilha(texto);
  if (etapa) return etapa==="Desistiu"?"rejeitada":"aprovada";
  const status = normalizar(texto);
  if (status.includes("reformulada")) return "reformulada";
  if (/finalizad[oa]|adotad[oa]|adocao complet[ao]/.test(status)) return "adotada";
  if (status.includes("aprovado")) return "aprovada";
  if (["reprovado", "encerrado", "desistiu", "sumiu", "repetido", "outro local", "adotou com outro", "devolveu"].some(x => status.includes(x))) return "rejeitada";
  if (status.includes("aguard") || status.includes("tela")) return "ajustes";
  if (status.includes("contato") || status.includes("triagem")) return "triagem";
  return "nova";
}

const camposFormulario: Record<string, number> = {
  nome: 7, taxa: 34, email: 47, maior21: 49, localidade: 13, telefone: 11,
  confirmacaoTelefone: 12, endereco: 14, cidade: 15, instagram: 16,
  adaptacao: 5, custos: 6, motivacao: 9, areasAnimal: 10,
  profissao: 17, regimeTrabalho: 53, tipoImovel: 18, posseImovel: 19,
  protecao: 20, itensProtecao: 21, animaisPermitidos: 22,
  moradores: 23, adultos: 24, criancas: 25, historicoAnimais: 26,
  destinoAnimais: 27, cachorroAtual: 28, testesGatos: 29,
  castracao: 30, devolucao: 31, especie: 4,
};
const colunasFormulario = Object.entries(camposFormulario);

export function prepararEnvioFormulario(leitura: LeituraAbas, petId: string, respostas: Record<string, string | string[]>) {
  const gato = leitura.abas[GATOS]?.slice(1).find(r => valor(r, 13) === petId);
  const cao = leitura.abas[CAES]?.slice(1).find(r => valor(r, 12) === petId);
  const linha = gato ?? cao, sheet = gato ? GATOS : CAES;
  if (!linha || statusAnimal(valor(linha, gato ? 2 : 3)) !== "disponivel")
    throw new Error("Selecione um animal disponível.");
  const especial = normalizar(valor(linha, gato ? 12 : 11)) === "sim";
  const numeros = [...leitura.abas[FORM].slice(1).map(r => numero(valor(r, 2)) ?? 0),
    ...leitura.abas[TRIAGEM].slice(1).map(r => numero(valor(r, 1)) ?? 0)];
  const n = Math.max(0, ...numeros) + 1;
  const formRow = leitura.abas[FORM].length + 1, triRow = leitura.abas[TRIAGEM].length + 1;
  const nomeAnimal = tituloAnimal(valor(linha, gato ? 1 : 2));
  const texto = (campo: string) => Array.isArray(respostas[campo]) ? respostas[campo].join(", ") : respostas[campo] ?? "";
  const form: Record<number, string | number> = { 1: new Date().toISOString().slice(0, 10), 2: n, 3: nomeAnimal,
    4: gato ? "Gato" : "Cachorro", 7: texto("nome"), 11: texto("telefone"),
    15: texto("cidade"), 47: texto("email"), 55: JSON.stringify({ respostas }) };
  for (const [campo, col] of colunasFormulario) form[col] = texto(campo);
  const tri: Record<number, string | number> = { 1: n, 2: nomeAnimal, 3: texto("nome"),
    4: texto("cidade"), 5: texto("telefone"), 6: /telad|sim/i.test(texto("protecao")) ? "Sim" : "Não",
    7: /gato/i.test(texto("historicoAnimais")) ? "Sim" : "Não", 8: "NOVO LEAD", 10: "Formulário enviado pelo painel" };
  const updates: AlteracaoCelula[] = [
    ...Object.entries(form).map(([col, value]) => ({ sheet: FORM, row: formRow, col: Number(col), value })),
    ...Object.entries(tri).map(([col, value]) => ({ sheet: TRIAGEM, row: triRow, col: Number(col), value })),
  ];
  return { updates, codigo: `FORM-${String(n).padStart(4, "0")}`, id: `sheet-app-${n}`, especial, sheet };
}

export function converterPlanilhaOficial(leitura: LeituraAbas, base: Cadastro, palavras?: PalavrasVoluntarios) {
  const limites = { [FORM]: 54, [TRIAGEM]: 11, REPROVADOS: 7, [POS]: 22, [GATOS]: 12, [CAES]: 11 };
  const abas: LeituraAbas["abas"] = { [ADOCOES]: [], [LARES]: [] };
  for (const [nome, limite] of Object.entries(limites)) {
    const linhas = leitura.abas[nome];
    if (!Array.isArray(linhas)) throw new Error(`Aba ausente na integração: ${nome}`);
    abas[nome] = linhas.map((linha) => linha.length > limite ? linha.slice(0, limite) : linha);
  }
  return converterPlanilha({ ...leitura, abas }, base, true, palavras);
}

export function converterPlanilha(leitura: LeituraAbas, base: Cadastro, somenteLeituraOficial = false, palavras: PalavrasVoluntarios = new Map()) {
  const abas = leitura.abas;
  for (const nome of [FORM, TRIAGEM, "REPROVADOS", POS, GATOS, CAES, ADOCOES, LARES])
    if (!Array.isArray(abas[nome])) throw new Error(`Aba ausente na integração: ${nome}`);
  const fichas: { pet: Animal; sheet: string; row: number; raw: string[] }[] = [];
  const voluntarioDaCelula = reconhecerVoluntario(palavras);
  for (const [sheet, especie] of [[GATOS, "Gato"], [CAES, "Cachorro"]] as const) {
    const linhas = abas[sheet];
    let depoisDoSeparador = false;
    let historico = false;
    for (let i = 1; i < linhas.length; i++) {
      const linha = linhas[i] ?? [], nomeBruto = valor(linha, sheet === GATOS ? 1 : 2);
      if (linha.some(celula => celula.trim().toLowerCase() === "adotados")) {
        if (!somenteLeituraOficial) break;
        depoisDoSeparador = true;
        continue;
      }
      if (depoisDoSeparador && /^n[°º]\s*forms/i.test(nomeBruto)) {
        historico = sheet === GATOS ? normalizar(valor(linha, 3)) === "data adocao" : normalizar(valor(linha, 3)) === "adotante";
        continue;
      }
      if (!nomeBruto || /^(gato|nome\/porte)$/i.test(nomeBruto)) continue;
      // Na seção histórica de cães, B contém formulário/nome e C contém o adotante.
      // Códigos isolados nessas linhas não identificam um animal cadastrado.
      if (depoisDoSeparador && sheet === CAES && /^[FM]X\d+X$/i.test(nomeBruto)) continue;
      const colunaStatus = sheet === GATOS ? 2 : 3;
      const status = valor(linha, colunaStatus);
      const antigo = depoisDoSeparador && !/^(imediat[oa]|disponivel|indisponivel|adotad[oa]|reservad[oa])$/.test(normalizar(status));
      if (antigo && !(historico && (sheet === GATOS
        ? !status && dataIso(valor(linha, 3))
        : /^\d+\s*\//.test(nomeBruto) && status && /^\d{1,2}\/\d{1,2}(?:\/\d{4})?$/.test(valor(linha, 10))))) {
        continue;
      }
      const id = valor(linha, sheet === GATOS ? 13 : 12) || `sheet-${especie === "Gato" ? "g" : "c"}-${String(i+1).padStart(3, "0")}`;
      const saude = valor(linha, sheet === GATOS ? 8 : 8);
      const faixaBruta = valor(linha, sheet === GATOS ? 11 : 6).toLowerCase();
      const faixa = faixaBruta.includes("idoso") ? "Idoso" : faixaBruta.includes("filhote") ? "Filhote" : faixaBruta.includes("adulto") ? "Adulto" : "Não informado";
      const disponivel = antigo ? "adotado" : statusAnimal(status);
      const extras = jsonSeguro(valor(linha, 14));
      const voluntario = somenteLeituraOficial && sheet === GATOS ? voluntarioDaCelula(valor(linha, 9)) : undefined;
      const pet: Animal = {
        ...extras,
        id, code: `${especie === "Gato" ? "G" : "C"}-${String(i).padStart(4, "0")}`,
        name: tituloAnimal(nomeBruto), species: especie, breed: "Sem raça definida",
        gender: valor(linha, 7), color: valor(linha, 5), age: valor(linha, 6), faixa,
        foster: sheet === GATOS ? typeof extras.foster === "string" ? extras.foster : valor(linha, 9) : valor(linha, 9).includes("—") ? valor(linha, 9).replace(/^.*?—\s*/, "") : typeof extras.foster === "string" ? extras.foster : "",
        responsavel: sheet === GATOS ? valor(linha, 9) : typeof extras.responsavel === "string" ? extras.responsavel : valor(linha, 9),
        ...(voluntario ? { voluntarioPlanilhaId: voluntario } : {}),
        contato: sheet === GATOS ? valor(linha, 10) : valor(linha, 9).split("—")[0].trim(),
        status: disponivel, adocaoEspecial: normalizar(valor(linha, sheet === GATOS ? 12 : 11)) === "sim",
        image: "", conditions: saude, tests: especie==='Gato' ? '' : saude,
        ...(somenteLeituraOficial && especie==='Gato'?testesFelinos(saude):{}), vaccines: "", notes: historico ? "" : valor(linha, 4),
        castrado: normalizar(saude).includes("nao castrado") ? "Não" : normalizar(saude).includes("castrado") ? "Sim" : "Não informado",
        ...(sheet === GATOS && disponivel !== "adotado" && dataIso(valor(linha, 3)) ? { entrada: dataIso(valor(linha, 3)) } : {}),
      };
      if (historico && sheet === CAES) {
        pet.foster = "";
        pet.contato = "";
      }
      fichas.push({ pet, sheet, row: i + 1, raw: linha });
    }
  }
  const lares: Cadastro["lares"] = abas[LARES].slice(1).filter(r => valor(r, 1) && valor(r, 2)).map((r, i) => ({
    ...jsonSeguro(valor(r, 9)),
    id: valor(r, 1) || `sheet-lar-${i+1}`, nome: valor(r, 2), responsavel: valor(r, 3),
    contato: valor(r, 4), cidade: valor(r, 5), endereco: valor(r, 6),
    capacidade: /^\d+$/.test(valor(r, 7)) ? Number(valor(r, 7)) : null,
    ativo: normalizar(valor(r, 8)) !== "nao",
  }));
  if (somenteLeituraOficial) {
    const porResponsavel = new Map<string, { lar: Cadastro["lares"][number]; contatos: Map<string, string> }>();
    for (const { pet, sheet, row } of fichas) {
      if (sheet !== GATOS || pet.status === "adotado") continue;
      const nome = pet.responsavel ?? "";
      const chave = normalizar(nome);
      if (!/[a-z]/.test(chave) || /^(s\/n|nao (informado|preenchido|tem)|sem (responsavel|nome)|a definir|adotado|#)/.test(chave)) continue;
      let vinculo = porResponsavel.get(chave);
      if (!vinculo) {
        const lar = { id: `sheet-lar-${row}`, nome, responsavel: nome, contato: "", cidade: "", endereco: "", capacidade: null, ativo: true };
        vinculo = { lar, contatos: new Map() };
        porResponsavel.set(chave, vinculo);
        lares.push(lar);
      }
      const contato = pet.contato ?? "";
      const numero = telefoneDoLar(contato);
      if (numero) vinculo.contatos.set(numero, contato);
      pet.foster = vinculo.lar.nome;
      pet.larId = vinculo.lar.id;
    }
    const porTelefone = new Map<string, Cadastro["lares"][number] | null>();
    for (const { lar, contatos } of porResponsavel.values()) {
      if (contatos.size === 1) lar.contato = contatos.values().next().value ?? "";
      for (const numero of contatos.keys()) {
        porTelefone.set(numero, contatos.size === 1 && !porTelefone.has(numero) ? lar : null);
      }
    }
    for (const { pet, sheet } of fichas) {
      if (sheet !== CAES || pet.status === "adotado") continue;
      const lar = porTelefone.get(telefoneDoLar(pet.contato ?? ""));
      if (lar) {
        pet.larId = lar.id;
        pet.foster = lar.nome;
      }
    }
  }
  const laresPorNome = new Map(lares.map(l => [l.nome, l.id]));
  const pets = fichas.map(({ pet }) => {
    const larId = pet.larId ?? (!somenteLeituraOficial ? laresPorNome.get(pet.foster) : undefined);
    return larId ? { ...pet, larId } : { ...pet };
  });
  const porNome = new Map<string, Animal[]>();
  for (const pet of pets) {
    const chave = chaveNome(pet.name);
    porNome.set(chave, [...(porNome.get(chave) ?? []), pet]);
  }
  const forms = new Map<number, string[]>();
  const formsAmbiguos = new Set<number>();
  for (const linha of abas[FORM].slice(1)) {
    const codigo = numero(valor(linha, 2));
    if (!codigo || formsAmbiguos.has(codigo)) continue;
    if (somenteLeituraOficial && forms.has(codigo)) {
      forms.delete(codigo);
      formsAmbiguos.add(codigo);
    } else forms.set(codigo, linha);
  }
  const reprovados = new Map<number, string[]>();
  const reprovacoesDuplicadas = new Set<number>();
  for (const linha of abas.REPROVADOS.slice(1)) {
    const codigo = numero(valor(linha, 1));
    if (somenteLeituraOficial && codigo && reprovados.has(codigo)) reprovacoesDuplicadas.add(codigo);
    if (codigo) reprovados.set(codigo, linha);
  }
  for (const n of reprovacoesDuplicadas) reprovados.delete(n);
  const preenchido = (v:string) => !!v && !/^(?:nao preenchid[oa]|#n\/a|#ref!|-|false|falso)$/i.test(normalizar(v));
  const linhasTriagem = abas[TRIAGEM].slice(1).map((raw, i) => ({ raw, row: i + 2 })).filter(({ raw }) => {
    if (!valor(raw,1) && !valor(raw,3)) return false;
    if (!somenteLeituraOficial) return true;
    const n = numero(valor(raw,1));
    if (n && !preenchido(valor(raw,3)) && !raw.slice(1,11).some(v=>preenchido(v.trim()))) {
      return !!forms.get(n)?.[0]?.trim() || reprovados.has(n);
    }
    return true;
  });
  const contagens = new Map<number, number>();
  for (const { raw } of linhasTriagem) {
    const n = numero(valor(raw, 1));
    if (n) contagens.set(n, (contagens.get(n) ?? 0) + 1);
  }
  const nomesVoluntarios = base.volunteers.map(v => [normalizar(v.name), v.id] as const);
  // Respostas já recebidas ficam visíveis mesmo antes da criação da linha em TRIAGENS.
  // Sem linha única, ficam fora das operações que gravam na planilha.
  const pendentes: {raw:string[]; row:number; resposta:string[]; origem:number}[] = [];
  if (somenteLeituraOficial) abas[FORM].forEach((resposta,i)=>{
    const chave = valor(resposta,2), n = numero(chave), data = dataIso(valor(resposta,1));
    if (!i || !data || (!valor(resposta,7) && !valor(resposta,3))) return;
    if (n && contagens.get(n) === 1 && !formsAmbiguos.has(n)) return;
    // A fila provisória começa no dia dos envios afetados. Não reabrir triagens antigas.
    if (data < "2026-12-15" || normalizar(chave)==="nao triar") return;
    pendentes.push({raw:[chave], row:0, resposta, origem:i+1});
  });
  const entradas: {raw:string[]; row:number; resposta?:string[]; origem?:number}[] = [...linhasTriagem,...pendentes];
  const registros = entradas.map((entrada) => {
    const {row} = entrada;
    const raw = entrada.raw;
    const extras = jsonSeguro(valor(raw, 12));
    const n = numero(valor(raw, 1));
    const vinculoSeguro = n && (!somenteLeituraOficial || contagens.get(n) === 1);
    const form = entrada.resposta ?? (vinculoSeguro ? forms.get(n) : undefined);
    const reprovado = vinculoSeguro ? reprovados.get(n) : undefined;
    const especie = normalizar(valor(form ?? [], 4));
    const nomeForm = valor(form ?? [], 7);
    const carimbo = valor(form ?? [], 1);
    const hora = carimbo.match(/\s([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);
    const nomeTriagem = preenchido(valor(raw,3)) ? valor(raw,3) : "";
    const usarForms = !!form && !nomeTriagem;
    const nomeDivergente = !!(somenteLeituraOficial && nomeForm && nomeTriagem &&
      normalizar(nomeForm).replace(/\s+/g," ") !== normalizar(nomeTriagem).replace(/\s+/g," "));
    const animalForm = valor(form ?? [], 3);
    const animalDesejado = nomeDivergente || usarForms || !preenchido(valor(raw,2)) ? animalForm : valor(raw, 2);
    const candidatos = animalDesejado ? porNome.get(chaveNome(animalDesejado)) ?? [] : [];
    const candidatosDaEspecie = candidatos.filter(x => !especie || normalizar(x.species) === especie);
    const pet = somenteLeituraOficial
      ? candidatosDaEspecie.length === 1 ? candidatosDaEspecie[0] : undefined
      : pets.find(x => x.id === extras.petId) ?? candidatosDaEspecie[0] ?? candidatos[0];
    const extrasForm = jsonSeguro(valor(form ?? [], 55));
    const respostasForm: Record<string, string> = {};
    if (form) for (const [chave, col] of colunasFormulario) {
      const resposta = valor(form, col);
      if (resposta) respostasForm[chave] = resposta;
    }
    const respostas = form || reprovado ? {
      ...respostasForm,
      ...(extrasForm.respostas && typeof extrasForm.respostas === "object" ? extrasForm.respostas as Record<string, string | string[]> : {}),
      ...(reprovado ? { endereco: valor(reprovado, 5), instagram: valor(reprovado, 6) } : {}),
    } : undefined;
    const estado = statusTriagem(nomeDivergente ? "" : valor(raw, 8));
    const etapaAprovacao = nomeDivergente ? undefined : etapaDaPlanilha(valor(raw, 8));
    const status = reprovado && ["nova", "triagem", "ajustes"].includes(estado) ? "rejeitada" : estado;
    const motivo = valor(raw, 11) || valor(reprovado ?? [], 7);
    const responsavel = nomeDivergente ? "" : valor(raw, 9);
    const nomeResponsavel = normalizar(responsavel);
    const application: Candidatura = {
      ...extras,
      id: "origem" in entrada ? "sheet-form-"+entrada.origem : n && contagens.get(n) === 1 ? "sheet-app-"+n : "sheet-app-row-"+row,
      ...("origem" in entrada ? {formularioPendente:n ? "FORM-"+n : "Sem número"} :
        n && contagens.get(n) === 1 ? {codigo:"FORM-"+String(n).padStart(4,"0")} : {}),
      petId: pet?.id ?? "", name: (nomeDivergente ? nomeForm : nomeTriagem) || nomeForm || valor(reprovado ?? [], 2) || "Não informado",
      ...(nomeDivergente ? {nomeDivergente:true} : {}),
      ...(etapaAprovacao ? {etapaAprovacao} : {}),
      email: valor(form ?? [], 47) || valor(reprovado ?? [], 4),
      phone: nomeDivergente || usarForms ? valor(form ?? [], 11) : valor(raw, 5) || valor(form ?? [], 11) || valor(reprovado ?? [], 3),
      home: valor(form ?? [], 18), screens: nomeDivergente || usarForms ? undefined : /sim|telad/i.test(valor(raw, 6)),
      cidade: nomeDivergente || usarForms ? valor(form ?? [], 15) : valor(raw, 4) || valor(form ?? [], 15),
      temGato: nomeDivergente || usarForms ? undefined : /sim|gato/i.test(valor(raw, 7)) ? "Sim" : "Não",
      experience: valor(form ?? [], 27), motivation: valor(form ?? [], 9),
      createdAt: dataIso(carimbo), status,
      ...(hora ? {horaRecebimento: hora[1].padStart(2,"0")+":"+hora[2]+":"+(hora[3] ?? "00")} : {}),
      ...(somenteLeituraOficial && preenchido(responsavel) && /\p{L}/u.test(responsavel)
        && !/^(#|sem responsavel$|nao informado$|a definir$|ninguem$|n\/a$|s\/n$)/.test(nomeResponsavel)
        ? {quemTriou:responsavel} : {}),
      assignee: somenteLeituraOficial ? (vinculoSeguro ? voluntarioDaCelula(responsavel) : undefined) ?? semResponsavel :
        (responsavel ? nomesVoluntarios.find(([nome]) => nome.includes(nomeResponsavel))?.[1] : undefined) ??
        (typeof extras.assignee === "string" ? extras.assignee : base.volunteers[0].id),
      checklist: {}, notes: nomeDivergente ? "" : [...new Set([valor(raw, 10), valor(raw, 11), valor(reprovado ?? [], 7)].filter(Boolean))].join(" · "),
      ...(status === "rejeitada" && motivo ? { motivoReprovacao: motivo } : {}),
      ...(respostas ? { respostas } : {}), animalDesejado,
    };
    return { application, row, raw };
  });
  const triagens = registros.filter(t=>t.row>0);
  const applications = registros.map(x => x.application);
  const porCodigo = new Map(applications.map(x => [x.codigo, x]));
  const adoptions: Cadastro["adoptions"] = abas[ADOCOES].slice(1).flatMap((raw) => {
    const n = numero(valor(raw, 2)), application = n ? porCodigo.get(`FORM-${String(n).padStart(4, "0")}`) : undefined;
    const pet = pets.find(p => p.id === (valor(raw, 3) || application?.petId));
    if (!n || !application || !pet) return [];
    return [{ ...jsonSeguro(valor(raw, 13)), id: valor(raw, 1) || `sheet-ad-${n}`, applicationId: application.id, petId: pet.id,
      volunteerId: base.volunteers.find(v => v.name === valor(raw, 11))?.id ??
        (typeof jsonSeguro(valor(raw, 13)).volunteerId === "string" ? String(jsonSeguro(valor(raw, 13)).volunteerId) : base.volunteers[0].id),
      status: normalizar(valor(raw, 6)) === "concluida" ? "concluida" as const : "taxa_pendente" as const,
      fee: Number(valor(raw, 7)) || 0, feeStatus: valor(raw, 8), feeDate: dataIso(valor(raw, 9)),
      adoptedAt: dataIso(valor(raw, 10)),
    }];
  });
  const followups: Cadastro["followups"] = [];
  const linhasPos: { row: number; raw: string[]; adoptionId: string }[] = [];
  const linhasPosOficiais = new Map<string, number[]>();
  const chavesComData = new Map<string, Set<string>>();
  const contatoConfirmado = (linha: string[], coluna: number) => /^(true|verdadeiro|sim)$/i.test(valor(linha, coluna));
  if (somenteLeituraOficial) abas[POS].slice(1).forEach((raw, index) => {
    const data = dataIso(valor(raw, 5)), animal = chaveNome(valor(raw, 2));
    if (!raw.some(v=>!/^(false|falso|nao preenchido|-)?$/.test(normalizar(v)))) return;
    if (!animal || /^(nao preenchido|nao informado|#ref|#n\/a)/.test(normalizar(valor(raw, 2)))) return;
    if (!data && ![11, 16, 19].some(coluna => contatoConfirmado(raw, coluna))) return;
    const n = numero(valor(raw, 1));
    const identidade = n ? `${n}:${animal}` : `linha:${index + 2}`;
    const chave = `${identidade}:${data}`;
    const linhas = linhasPosOficiais.get(chave) ?? [];
    linhas.push(index + 1);
    linhasPosOficiais.set(chave, linhas);
    if (n && data) {
      const chaves = chavesComData.get(identidade) ?? new Set();
      chaves.add(chave);
      chavesComData.set(identidade, chaves);
    }
  });
  for (const [identidade, chaves] of chavesComData) {
    const semData = `${identidade}:`;
    const linhas = linhasPosOficiais.get(semData);
    if (!linhas) continue;
    if (chaves.size === 1) linhasPosOficiais.get([...chaves][0])?.push(...linhas);
    linhasPosOficiais.delete(semData);
  }
  const gruposPorLinha = new Map([...linhasPosOficiais.values()].map(linhas => [linhas[0], linhas]));
  const casosPorFormulario = new Map<number, number>();
  for (const i of gruposPorLinha.keys()) {
    const n = numero(valor(abas[POS][i], 1));
    if (n) casosPorFormulario.set(n, (casosPorFormulario.get(n) ?? 0) + 1);
  }
  for (const [i, raw] of abas[POS].entries()) {
    if (i === 0) continue;
    const n = numero(valor(raw, 1));
    const codigo = n ? `FORM-${String(n).padStart(4, "0")}` : "";
    const application = codigo ? porCodigo.get(codigo) : undefined;
    const dataPos = dataIso(valor(raw, 5));
    if (somenteLeituraOficial) {
      const grupo = gruposPorLinha.get(i);
      if (!grupo) continue;
      const fontes = grupo.map(linha => abas[POS][linha]);
      const animalPos = tituloAnimal(valor(raw, 2));
      const especieForm = normalizar(valor(n ? forms.get(n) ?? [] : [], 4));
      const especieSolicitada = especieForm === "gato" ? "Gato" : /^(cao|cachorro)$/.test(especieForm) ? "Cachorro" : undefined;
      const catalogo = porNome.get(chaveNome(animalPos)) ?? [];
      const daEspecie = catalogo.filter(item => item.species === especieSolicitada);
      const pet = catalogo.length === 1 ? catalogo[0] : daEspecie.length === 1 ? daEspecie[0] : undefined;
      const especies = new Set(catalogo.map(item => item.species));
      const especie = pet?.species ?? (especies.size === 1 ? catalogo[0]?.species : especieSolicitada);
      const adoptionId = n && casosPorFormulario.get(n) === 1 ? `sheet-ad-${n}` : `sheet-ad-pos-${i + 1}`;
      const taxa = new Set(fontes.map(linha => normalizar(valor(linha, 22))).filter(x => x === "sim" || x === "nao"));
      adoptions.push({
        id: adoptionId, applicationId: application?.id ?? "", petId: pet?.id ?? "",
        volunteerId: semResponsavel, status: "concluida", adoptedAt: dataPos,
        fee: 0, feeStatus: taxa.size === 1 && taxa.has("sim") ? "dispensada" : "", feeDate: "",
        registroPosAdocao: { animal: animalPos, tutor: valor(raw, 6), formulario: codigo, especie },
        controlesPlanilha: ([[0.5, 10], [2, 15], [3, 18], [6, 21]] as const).flatMap(([etapa, coluna]) => {
          const data = fontes.map(linha => dataDoControle(valor(linha, coluna), dataPos)).filter(Boolean).sort()[0];
          return data ? [{ etapa, data }] : [];
        }),
      });
      linhasPos.push({ row: i + 1, raw, adoptionId });
      for (const [marco, feito, observacao] of [[0.5, 11, 13], [2, 16, 17], [3, 19, 20]] as const) {
        const concluido = fontes.filter(linha => contatoConfirmado(linha, feito));
        if (!concluido.length) continue;
        // A coluna L identifica somente quem realizou o primeiro controle.
        const autores = new Map<string,string>();
        if (marco === 0.5) for (const linha of concluido) {
          const nome = valor(linha, 12);
          if (nome) autores.set(normalizar(nome), nome);
        }
        const autor = autores.size === 1 ? voluntarioDaCelula([...autores.keys()][0]) : undefined;
        const nota = [...new Set(concluido.map(linha => valor(linha, observacao)).filter(Boolean))].join(" · ");
        followups.push({ id: `${adoptionId}-controle-${marco}`, adoptionId, marcoMeses: marco, date: "", nextDate: "",
          ...(autores.size ? { responsavelContato: [...autores.values()].join(" · ") } : {}),
          volunteerId: autor ?? semResponsavel, wellbeing: nota, contact: "Planilha", issues: "", notes: nota, status: "concluido" });
      }
      continue;
    }
    if (!n || !application) continue;
    const pet = pets.find(x => x.id === application.petId);
    if (!pet) continue;
    const adoptedAt = dataPos ||
      dataIso(valor(fichas.find(x => x.pet.id === pet.id)?.raw ?? [], pet.species === "Gato" ? 3 : 10));
    const adoptionId = adoptions.find(a => a.applicationId === application.id)?.id;
    if (!adoptionId) continue;
    linhasPos.push({ row: i + 1, raw, adoptionId });
    if (adoptedAt && !adoptions.find(a => a.id === adoptionId)?.adoptedAt)
      adoptions.find(a => a.id === adoptionId)!.adoptedAt = adoptedAt;
    const extras = jsonSeguro(valor(raw, 29));
    const registros = Array.isArray(extras.followups) ? extras.followups : [];
    for (const [marco, data, feito, observacao] of [[0.5, 10, 11, 13], [2, 15, 16, 17]] as const) {
      if (registros.some(item => item && typeof item === "object" && (item as { marcoMeses?: number }).marcoMeses === marco)) continue;
      const dataContato = dataIso(valor(raw, data));
      if (!/^(true|sim)$/i.test(valor(raw, feito)) || !dataContato) continue;
      followups.push({ id: `sheet-follow-${n}-${marco}`, adoptionId, marcoMeses: marco,
        date: dataContato, nextDate: "", volunteerId: base.volunteers[0].id,
        wellbeing: valor(raw, observacao), contact: "Planilha", issues: "",
        notes: valor(raw, observacao), status: "concluido" });
    }
    if (registros.length) {
      for (const item of registros) if (item && typeof item === "object") {
        const registro = item as Cadastro["followups"][number];
        const marco = registro.marcoMeses;
        const colunas = marco === 0.5 ? [10, 11, 13] : marco === 2 ? [15, 16, 17] :
          marco === 3 ? [18, 19, 20] : marco === 6 ? [21, 27, 28] : null;
        if (!colunas || !/^(true|sim)$/i.test(valor(raw, colunas[1]))) continue;
        followups.push({ ...registro, date: dataIso(valor(raw, colunas[0])) || registro.date,
          notes: valor(raw, colunas[2]) || registro.notes });
      }
      continue;
    }
    if (/^(true|sim)$/i.test(valor(raw, 19)) && dataIso(valor(raw, 18)))
      followups.push({ id: `sheet-follow-${n}-3`, adoptionId, marcoMeses: 3,
        date: dataIso(valor(raw, 18)), nextDate: dataIso(valor(raw, 21)),
        volunteerId: base.volunteers[0].id, wellbeing: valor(raw, 20), contact: "Planilha",
        issues: "", notes: valor(raw, 20), status: "concluido" });
    if (/^(true|sim)$/i.test(valor(raw, 27)) && dataIso(valor(raw, 21)))
      followups.push({ id: `sheet-follow-${n}-6`, adoptionId, marcoMeses: 6,
        date: dataIso(valor(raw, 21)), nextDate: "", volunteerId: base.volunteers[0].id,
        wellbeing: valor(raw, 28), contact: "Planilha", issues: "", notes: valor(raw, 28), status: "concluido" });
  }
  const resultado: Cadastro = { ...base, pets, lares, applications, adoptions, followups,
    conquistas: [], triageEvents: [], notifications: [] };
  // A leitura oficial usa campos tipados construídos das células, sem metadados JSON da planilha.
  const dados = somenteLeituraOficial ? { ...resultado, conquistas: conquistasDaPlanilha(resultado) } : cadastro.parse(resultado);
  return { dados, revisaoPlanilha: leitura.revisao, fichas, triagens, linhasPos, abas };
}

export function alteracoesNaPlanilha(antes: ReturnType<typeof converterPlanilha>, depois: Cadastro): AlteracaoCelula[] {
  const updates: AlteracaoCelula[] = [];
  const reservadas = new Set<string>();
  const adicionar = (sheet: string, row: number, col: number, anterior: unknown, proximo: unknown) => {
    if (proximo != null && String(anterior ?? "") !== String(proximo)) updates.push({ sheet, row, col, value: String(proximo) });
  };
  const novoNumero = (sheet: string, coluna: number, inicio = 2, fim = 5000) => {
    for (let row = inicio; row <= fim; row++) if (!valor(antes.abas[sheet][row - 1] ?? [], coluna) && !reservadas.has(`${sheet}:${row}`)) {
      reservadas.add(`${sheet}:${row}`);
      return row;
    }
    throw new Error(`Sem linhas disponíveis em ${sheet}.`);
  };
  const escrever = (sheet: string, row: number, values: Record<number, unknown>) => {
    const raw = antes.abas[sheet][row - 1] ?? [];
    for (const [col, proximo] of Object.entries(values)) adicionar(sheet, row, Number(col), valor(raw, Number(col)), proximo);
  };
  for (const campo of ["pets", "lares", "applications", "adoptions", "followups"] as const)
    for (const item of antes.dados[campo]) if (!new Set(depois[campo].map(x => x.id)).has(item.id))
      throw new Error(`A exclusão de ${campo} ainda não está disponível na planilha.`);
  if (JSON.stringify(depois.settings) !== JSON.stringify(antes.dados.settings))
    throw new Error("A configuração da taxa deve ser alterada na administração.");
  for (const ficha of antes.fichas) {
    const pet = depois.pets.find(x => x.id === ficha.pet.id);
    if (!pet) continue;
    if (JSON.stringify(pet) === JSON.stringify(antes.dados.pets.find(x => x.id === pet.id))) continue;
    const { sheet, row, raw } = ficha, gato = sheet === GATOS;
    const status = pet.status === "adotado" ? "ADOTADO" : pet.status === "reservado" ? "RESERVADO" : pet.status === "indisponivel" ? "INDISPONÍVEL" : gato ? "IMEDIATO" : "IMEDIATO ";
    adicionar(sheet, row, gato ? 2 : 3, valor(raw, gato ? 2 : 3), status);
    adicionar(sheet, row, 5, valor(raw, 5), pet.color);
    adicionar(sheet, row, 6, valor(raw, 6), pet.age);
    adicionar(sheet, row, 7, valor(raw, 7), pet.gender);
    adicionar(sheet, row, 8, valor(raw, 8), pet.conditions);
    if (gato) {
      adicionar(sheet, row, 1, valor(raw, 1), `${valor(raw, 1).match(/^\d+\//)?.[0] ?? ""}${pet.name}`);
      adicionar(sheet, row, 9, valor(raw, 9), pet.responsavel ?? pet.foster);
      adicionar(sheet, row, 10, valor(raw, 10), pet.contato ?? "");
      adicionar(sheet, row, 12, valor(raw, 12), pet.adocaoEspecial ? "Sim" : "Não");
      if (JSON.stringify(pet) !== JSON.stringify(antes.dados.pets.find(x => x.id === pet.id)))
        adicionar(sheet, row, 14, valor(raw, 14), JSON.stringify(pet));
    } else {
      const porte = valor(raw, 2).match(/\s*\([PMG]\/?[PMG]?\)$/)?.[0] ?? "";
      adicionar(sheet, row, 2, valor(raw, 2), `${valor(raw, 2).match(/^\d+\//)?.[0] ?? ""}${pet.name}${porte}`);
      adicionar(sheet, row, 9, valor(raw, 9), [pet.contato, pet.foster].filter(Boolean).join(" — "));
      adicionar(sheet, row, 13, valor(raw, 13), pet.status === "adotado" ? "ADOTADO" : "DISPONÍVEL");
      adicionar(sheet, row, 11, valor(raw, 11), pet.adocaoEspecial ? "Sim" : "Não");
      if (JSON.stringify(pet) !== JSON.stringify(antes.dados.pets.find(x => x.id === pet.id)))
      adicionar(sheet, row, 14, valor(raw, 14), JSON.stringify(pet));
    }
  }
  for (const pet of depois.pets.filter(x => !antes.dados.pets.some(a => a.id === x.id))) {
    const gato = pet.species === "Gato", sheet = gato ? GATOS : CAES;
    const row = novoNumero(sheet, gato ? 1 : 2, 2, gato ? 211 : 47);
    const status = pet.status === "adotado" ? "ADOTADO" : pet.status === "reservado" ? "RESERVADO" : pet.status === "indisponivel" ? "INDISPONÍVEL" : "IMEDIATO";
    escrever(sheet, row, gato ? {
      1: pet.name, 2: status, 3: pet.entrada ?? "", 4: pet.notes, 5: pet.color,
      6: pet.age, 7: pet.gender, 8: pet.conditions, 9: pet.responsavel ?? pet.foster,
      10: pet.contato ?? "", 11: pet.faixa ?? "", 12: pet.adocaoEspecial ? "Sim" : "Não",
      13: pet.id, 14: JSON.stringify(pet),
    } : {
      2: pet.name, 3: status, 4: pet.notes, 5: pet.color, 6: pet.age,
      7: pet.gender, 8: pet.conditions, 9: [pet.contato, pet.foster].filter(Boolean).join(" — "), 10: pet.entrada ?? "",
      11: pet.adocaoEspecial ? "Sim" : "Não", 12: pet.id, 13: pet.status === "adotado" ? "ADOTADO" : "DISPONÍVEL", 14: JSON.stringify(pet),
    });
  }
  const statusPlanilha: Record<Candidatura["status"], string> = { nova: "NOVO LEAD", triagem: "1 CONTATO FEITO",
    arquivada: "", reformulada: "REFORMULADA", ajustes: "AGUARD. INFOS", aprovada: "APROVADO", rejeitada: "REPROVADO", adotada: "FINALIZADO" };
  for (const item of antes.triagens) {
    const app = depois.applications.find(x => x.id === item.application.id);
    if (!app) continue;
    if (JSON.stringify(app) === JSON.stringify(item.application)) continue;
    adicionar(TRIAGEM, item.row, 3, valor(item.raw, 3), app.name);
    adicionar(TRIAGEM, item.row, 2, valor(item.raw, 2), depois.pets.find(p => p.id === app.petId)?.name ?? app.animalDesejado ?? "");
    adicionar(TRIAGEM, item.row, 4, valor(item.raw, 4), app.cidade ?? "");
    adicionar(TRIAGEM, item.row, 5, valor(item.raw, 5), app.phone);
    adicionar(TRIAGEM, item.row, 6, valor(item.raw, 6), app.screens ? "Sim" : "Não");
    adicionar(TRIAGEM, item.row, 8, valor(item.raw, 8), statusPlanilha[app.status]);
    adicionar(TRIAGEM, item.row, 10, valor(item.raw, 10), app.notes);
    if (JSON.stringify(app) !== JSON.stringify(item.application))
      adicionar(TRIAGEM, item.row, 12, valor(item.raw, 12), JSON.stringify(app));
  }
  for (const app of depois.applications.filter(x => !antes.dados.applications.some(a => a.id === x.id))) {
    const pet = depois.pets.find(x => x.id === app.petId);
    const n = Number(app.codigo?.replace(/^FORM-/, ""));
    if (!pet || !Number.isInteger(n) || n < 1000) throw new Error("Candidatura sem animal ou número de formulário válido.");
    const formRow = novoNumero(FORM, 2), triRow = novoNumero(TRIAGEM, 1);
    const respostas = app.respostas ?? {};
    const form: Record<number, unknown> = { 1: app.createdAt, 2: n, 3: pet.name, 4: pet.species,
      7: app.name, 9: app.motivation, 11: app.phone, 15: app.cidade ?? "", 18: app.home,
      20: app.screens ? "Sim" : "Não", 26: app.temGato ?? "", 27: app.experience, 47: app.email };
    for (const [campo, col] of Object.entries(camposFormulario)) if (respostas[campo] != null)
      form[col] = Array.isArray(respostas[campo]) ? respostas[campo].join(", ") : respostas[campo];
    form[55] = JSON.stringify({ respostas });
    escrever(FORM, formRow, form);
    escrever(TRIAGEM, triRow, { 1: n, 2: pet.name, 3: app.name, 4: app.cidade ?? "", 5: app.phone,
      6: app.screens ? "Sim" : "Não", 7: app.temGato ?? "", 8: statusPlanilha[app.status],
      9: depois.volunteers.find(v => v.id === app.assignee)?.name ?? "", 10: app.notes,
      12: JSON.stringify(app) });
  }
  for (const lar of depois.lares) {
    const anterior = antes.dados.lares.find(x => x.id === lar.id);
    if (anterior && JSON.stringify(anterior) === JSON.stringify(lar)) continue;
    const row = antes.abas[LARES].findIndex((r, i) => i > 0 && valor(r, 1) === lar.id) + 1 || novoNumero(LARES, 1);
    escrever(LARES, row, { 1: lar.id, 2: lar.nome, 3: lar.responsavel, 4: lar.contato,
      5: lar.cidade, 6: lar.endereco, 7: lar.capacidade ?? "", 8: lar.ativo ? "Sim" : "Não",
      9: JSON.stringify(lar) });
  }
  for (const adocao of depois.adoptions) {
    const anterior = antes.dados.adoptions.find(x => x.id === adocao.id);
    if (anterior && JSON.stringify(anterior) === JSON.stringify(adocao)) continue;
    const app = depois.applications.find(x => x.id === adocao.applicationId);
    const pet = depois.pets.find(x => x.id === adocao.petId);
    const n = Number(app?.codigo?.replace(/^FORM-/, ""));
    if (!app || !pet || !n) throw new Error("Adoção sem formulário ou animal vinculado.");
    const row = antes.abas[ADOCOES].findIndex((r, i) => i > 0 && valor(r, 1) === adocao.id) + 1 || novoNumero(ADOCOES, 1);
    escrever(ADOCOES, row, { 1: adocao.id, 2: n, 3: pet.id, 4: pet.name, 5: app.name,
      6: adocao.status, 7: adocao.fee, 8: adocao.feeStatus, 9: adocao.feeDate,
      10: adocao.adoptedAt, 11: depois.volunteers.find(v => v.id === adocao.volunteerId)?.name ?? "",
      12: depois.volunteers.find(v => v.id === adocao.followupVolunteerId)?.name ?? "",
      13: JSON.stringify(adocao) });
  }
  for (const adocao of depois.adoptions.filter(a => a.status === "concluida")) {
    const anterior = antes.dados.adoptions.find(a => a.id === adocao.id);
    const registros = depois.followups.filter(f => f.adoptionId === adocao.id);
    const anteriores = antes.dados.followups.filter(f => f.adoptionId === adocao.id);
    if (anterior && JSON.stringify(anterior) === JSON.stringify(adocao) && JSON.stringify(anteriores) === JSON.stringify(registros)) continue;
    const app = depois.applications.find(a => a.id === adocao.applicationId);
    const pet = depois.pets.find(p => p.id === adocao.petId);
    if (!app || !pet) continue;
    const n = Number(app.codigo?.replace(/^FORM-/, ""));
    const row = antes.abas[POS].findIndex((r, i) => i > 0 && Number(valor(r, 1)) === n) + 1 || novoNumero(POS, 1);
    const valores: Record<number, unknown> = { 1: n, 2: pet.name,
      23: adocao.fee, 24: adocao.feeStatus, 25: adocao.feeDate, 26: adocao.id,
      29: JSON.stringify({ followups: registros }) };
    for (const [marco, data, feito, observacao] of [[0.5, 10, 11, 13], [2, 15, 16, 17], [3, 18, 19, 20], [6, 21, 27, 28]] as const) {
      const registro = registros.find(f => f.marcoMeses === marco);
      if (registro) { valores[data] = registro.date; valores[feito] = "TRUE"; valores[observacao] = registro.notes; }
    }
    escrever(POS, row, valores);
  }
  for (const app of depois.applications.filter(a => a.status === "rejeitada")) {
    const anterior = antes.dados.applications.find(a => a.id === app.id);
    if (anterior && JSON.stringify(anterior) === JSON.stringify(app)) continue;
    const n = Number(app.codigo?.replace(/^FORM-/, ""));
    if (!n) continue;
    const row = antes.abas.REPROVADOS?.findIndex((r, i) => i > 0 && Number(valor(r, 1)) === n) + 1 || novoNumero("REPROVADOS", 1);
    escrever("REPROVADOS", row, { 1: n, 2: app.name, 3: app.phone, 4: app.email,
      5: app.respostas?.endereco ?? "", 6: app.respostas?.instagram ?? "", 7: app.notes });
  }
  return updates;
}
