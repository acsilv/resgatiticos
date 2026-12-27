import assert from "node:assert/strict";
import { build } from "esbuild";

const bundle = await build({ entryPoints: ["nuvem/planilha-operacional.ts"], bundle: true,
  platform: "node", format: "esm", write: false, logLevel: "silent" });
const { converterPlanilha, converterPlanilhaOficial, alteracoesNaPlanilha, prepararEnvioFormulario } =
  await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`);
const bundleControles = await build({ entryPoints: ["src/dominio/notificacoes.ts"], bundle: true, platform: "node", format: "esm", write: false });
const { prazoDoAcompanhamento, marcosAcompanhamento } = await import(`data:text/javascript;base64,${Buffer.from(bundleControles.outputFiles[0].text).toString("base64")}`);

const row = (n, values) => {
  const r = Array(n).fill("");
  for (const [col, value] of Object.entries(values)) r[Number(col) - 1] = String(value);
  return r;
};
const abas = {
  " FORMS | RESGATITICOS": [row(55, {}), row(55, { 1: "2026-06-01", 2: 9003, 3: "TESTE SOL", 4: "Gato", 7: "Pessoa Fictícia", 11: "00900000000", 47: "teste@example.invalid" })],
  TRIAGENS: [row(12, {}), row(12, { 1: 9003, 2: "9003/TESTE SOL", 3: "Pessoa Fictícia", 8: "FINALIZADO" }),
    row(12, { 1: 9002, 3: "Pessoa Reprovada", 8: "NOVO LEAD" })],
  REPROVADOS: [row(7, {}), row(7, { 1: 9002, 2: "Pessoa Reprovada", 3: "00900000002", 4: "reprovada@example.invalid", 7: "Proteção pendente" })],
  "PÓS-ADOÇÃO": [row(29, {}), row(29, { 1: 9003, 2: "TESTE SOL", 10: "2026-07-27", 11: "TRUE", 13: "Primeiro contato",
    15: "2026-09-12", 16: "TRUE", 17: "Segundo contato", 18: "2026-10-12", 19: "TRUE", 20: "Bem" })],
  "GATOS DISPONÍVEIS": [row(14, {}), row(14, { 1: "9003/TESTE SOL", 2: "ADOTADO", 5: "Preto", 6: "Adulto", 7: "Fêmea", 8: "Castrada", 9: "LAR FICTÍCIO", 12: "Não", 13: "sheet-g-003" })],
  CÃES: [row(13, {})], "CÃES - 2": [row(9, {})],
  "ADOÇÕES": [row(13, {}), row(13, { 1: "sheet-ad-9003", 2: 9003, 3: "sheet-g-003", 4: "TESTE SOL", 5: "Pessoa Fictícia", 6: "concluida", 7: 180, 8: "paga", 10: "2026-07-12" })],
  "LARES TEMPORÁRIOS": [row(9, {}), row(9, { 1: "sheet-lar-1", 2: "LAR FICTÍCIO", 7: 8, 8: "Sim" })],
};
const base = { pets: [], lares: [], applications: [], adoptions: [], followups: [], triageEvents: [],
  volunteers: [{ id: "v1", name: "Equipe", role: "Coordenação", initials: "EQ", color: "#000" }],
  notifications: [], conquistas: [], settings: { feeDefault: 180 } };
const leitura = { abas, revisao: "fixture" };
const atual = converterPlanilha(leitura, base);
const planilhaOficial = structuredClone(leitura);
delete planilhaOficial.abas["ADOÇÕES"];
delete planilhaOficial.abas["LARES TEMPORÁRIOS"];
planilhaOficial.abas["PÓS-ADOÇÃO"][1][4] = "12/07/2026";
const oficial = converterPlanilhaOficial(planilhaOficial, base).dados;
const conflito = structuredClone(planilhaOficial);
const carimbada = structuredClone(planilhaOficial);
carimbada.abas[" FORMS | RESGATITICOS"][1][0] = "15/12/2026 9:05:01";
const recebida = converterPlanilhaOficial(carimbada,base).dados.applications.find(a=>a.codigo==="FORM-9003");
assert.deepEqual([recebida.createdAt,recebida.horaRecebimento],["2026-12-15","09:05:01"]);
conflito.abas[" FORMS | RESGATITICOS"].push(row(54,{2:2519,3:"Amora",7:"Pessoa A",47:"a@example.invalid"}));
conflito.abas.TRIAGENS.splice(1,0,row(11,{1:2519,2:"TESTE SOL",3:"Pessoa B",4:"00900000000",5:"00900000000",6:"Sim",7:"Sim"}));
const caso=converterPlanilhaOficial(conflito,base).dados.applications.find(a=>a.codigo==="FORM-2519");
assert.deepEqual([caso.name,caso.animalDesejado,caso.petId,caso.phone,caso.cidade,caso.screens,caso.temGato,caso.nomeDivergente],
  ["Pessoa A","Amora","","","",undefined,undefined,true]);
const oficialComPalavras = structuredClone(planilhaOficial);
const semConta = structuredClone(planilhaOficial);
semConta.abas["PÓS-ADOÇÃO"][1][11] = "Pessoa Teste";
const semVinculo = converterPlanilhaOficial(semConta, base).dados.followups;
assert.equal(semVinculo.find(f=>f.marcoMeses===0.5).responsavelContato, "Pessoa Teste");
assert.equal(semVinculo.find(f=>f.marcoMeses===2).responsavelContato, undefined);
oficialComPalavras.abas.TRIAGENS[1][8] = "Triado por IRI";
oficialComPalavras.abas.TRIAGENS[2][8] = "ÍRIS";
oficialComPalavras.abas["PÓS-ADOÇÃO"][1][11] = "IRI";
oficialComPalavras.abas["GATOS DISPONÍVEIS"].push(row(12, { 1: "TESTE LUNA", 2: "IMEDIATO", 9: "Iri" }));
const dadosVinculados = converterPlanilhaOficial(oficialComPalavras, base, new Map([["v1", ["IRI"]]])).dados;
assert.equal(dadosVinculados.applications[0].assignee, "v1");
assert.notEqual(dadosVinculados.applications[1].assignee, "v1");
assert.equal(dadosVinculados.followups.find(f => f.marcoMeses === 0.5).volunteerId, "v1");
assert.notEqual(dadosVinculados.followups.find(f => f.marcoMeses === 2).volunteerId, "v1");
assert.notEqual(dadosVinculados.adoptions[0].volunteerId, "v1");
assert.equal(dadosVinculados.pets.find(p => p.name === "TESTE LUNA").voluntarioPlanilhaId, "v1");
assert.deepEqual(dadosVinculados.conquistas.map(c => [c.atividade, c.pontos, c.instante]), [
  ["triagem", 25, ""], ["acompanhamento", 25, ""],
]);
oficialComPalavras.abas.TRIAGENS[1][7] = "NOVO LEAD";
assert.deepEqual(converterPlanilhaOficial(oficialComPalavras, base, new Map([["v1", ["IRI"]]])).dados.conquistas.map(c => c.atividade), ["acompanhamento"]);
assert.equal(oficial.pets.length, 1);
assert.notEqual(oficial.pets[0].id, "sheet-g-003");
assert.equal(oficial.adoptions[0].adoptedAt, "2026-07-12");
assert.equal(oficial.adoptions[0].petId, oficial.pets[0].id);
assert.deepEqual(oficial.followups.map(f => f.marcoMeses), [0.5, 2, 3]);
assert.equal(oficial.applications.find(a => a.codigo === "FORM-9002").motivoReprovacao, "Proteção pendente");
const datasOficiais = structuredClone(planilhaOficial);
datasOficiais.abas["PÓS-ADOÇÃO"][1] = row(22, { 1: 9003, 2: "TESTE SOL", 5: "20/12/2026",
  10: "1X EM 15 DIAS", 11: "TRUE", 15: "14/02", 18: "10/01", 21: "31/02" });
const comDatas = converterPlanilhaOficial(datasOficiais, base).dados;
assert.deepEqual(comDatas.adoptions[0].controlesPlanilha.map(c => c.data), ["2027-02-14", "2027-01-10"]);
assert.equal(prazoDoAcompanhamento(comDatas.adoptions[0], comDatas.followups), "2027-01-10");
assert.equal(marcosAcompanhamento(comDatas.adoptions[0], comDatas.followups)[0].data, "");
assert.equal(prazoDoAcompanhamento({ ...comDatas.adoptions[0], controlesPlanilha: [] }, comDatas.followups), "");
const oficialAtualizada = structuredClone(planilhaOficial);
oficialAtualizada.abas["GATOS DISPONÍVEIS"][1][4] = "Branco";
oficialAtualizada.abas["PÓS-ADOÇÃO"][1][9] = "1X EM 15 DIAS";
const dadosAtualizados = converterPlanilhaOficial(oficialAtualizada, base).dados;
assert.equal(dadosAtualizados.pets[0].color, "Branco");
assert.equal(dadosAtualizados.followups.find(f => f.marcoMeses === 0.5).date, "");
oficialAtualizada.abas["GATOS DISPONÍVEIS"].push(row(12, { 4: "ADOTADOS" }),
  row(12, { 1: "Cabeçalho auxiliar" }), row(12, { 1: "TESTE NO FIM", 2: "IMEDIATO" }));
const dadosAposSeparador = converterPlanilhaOficial(oficialAtualizada, base).dados;
assert(dadosAposSeparador.pets.some(p => p.name === "TESTE NO FIM"));
assert(!dadosAposSeparador.pets.some(p => p.name === "Cabeçalho auxiliar"));
const oficialComLares = structuredClone(planilhaOficial);
oficialComLares.abas["GATOS DISPONÍVEIS"].push(
  row(12, { 1: "TESTE LUA", 2: "IMEDIATO", 9: "Casa Exemplo", 10: "(00) 90000-0001" }),
  row(12, { 1: "TESTE ESTRELA", 2: "RESERVADO", 9: " CASA EXEMPLO " }),
);
oficialComLares.abas.CÃES.push(row(11, { 2: "TESTE SAPO", 3: "IMEDIATO", 9: "+55 00 90000-0001" }));
oficialComLares.abas["PÓS-ADOÇÃO"][1][21] = "SIM";
const dadosComLares = converterPlanilhaOficial(oficialComLares, base).dados;
assert.equal(dadosComLares.adoptions[0].feeStatus, "dispensada");
assert.equal(oficial.adoptions[0].feeStatus, "");
assert.equal(dadosComLares.lares.length, 1);
assert.equal(dadosComLares.lares[0].capacidade, null);
assert.equal(dadosComLares.pets.filter(p => p.larId === dadosComLares.lares[0].id).length, 3);
const oficialComHistorico = structuredClone(planilhaOficial);
oficialComHistorico.abas["GATOS DISPONÍVEIS"].pop();
const historico = converterPlanilhaOficial(oficialComHistorico, base).dados;
assert.equal(historico.pets.length, 0);
assert.equal(historico.adoptions[0].registroPosAdocao.animal, "TESTE SOL");
assert.equal(historico.adoptions[0].registroPosAdocao.especie, "Gato");
assert.deepEqual(historico.followups.map(f => f.marcoMeses), [0.5, 2, 3]);
const oficialComDivergencias = structuredClone(planilhaOficial);
oficialComDivergencias.abas.TRIAGENS[1][7] = "ADOÇÃO COMPLETA";
const contatos = oficialComDivergencias.abas["PÓS-ADOÇÃO"];
contatos.push(row(22, { 1: 9003, 2: "Outro animal", 5: "12/07/2026", 11: "TRUE", 12: "IRI" }),
  row(22, { 1: 9003, 2: "Outro animal", 5: "12/07/2026", 16: "TRUE" }),
  row(22, { 1: "-", 2: "Sem formulário", 5: "02/12/2026", 10: "16/12", 6: "Família teste" }),
  row(22, { 1: 9004, 2: "Sem data" }), row(22, { 1: 9005, 2: "Contato sem data de adoção", 11: "TRUE" }));
const divergencias = converterPlanilhaOficial(oficialComDivergencias, base, new Map([["v1", ["IRI"]]])).dados;
assert.equal(divergencias.applications[0].status, "adotada");
assert.deepEqual(divergencias.adoptions.map(a => a.registroPosAdocao.animal), ["TESTE SOL", "Outro animal", "Sem formulário", "Contato sem data de adoção"]);
assert.equal(divergencias.adoptions[3].adoptedAt, "");
assert.equal(divergencias.adoptions[1].applicationId, divergencias.applications[0].id);
assert.equal(divergencias.adoptions[1].petId, "");
assert.equal(divergencias.adoptions[2].applicationId, "");
assert.equal(divergencias.adoptions[2].registroPosAdocao.especie, undefined);
assert.equal(prazoDoAcompanhamento(divergencias.adoptions[2], []), "2026-12-16");
assert.deepEqual(divergencias.followups.filter(f => f.adoptionId === divergencias.adoptions[1].id).map(f => f.marcoMeses), [0.5, 2]);
assert.equal(divergencias.conquistas.filter(c => c.atividade === "acompanhamento").length, 1);
assert.equal(atual.dados.pets.length, 1);
assert.equal(atual.dados.applications[0].codigo, "FORM-9003");
assert.equal(atual.dados.applications.find(a => a.codigo === "FORM-9002").status, "rejeitada");
assert.equal(atual.dados.applications.find(a => a.codigo === "FORM-9002").email, "reprovada@example.invalid");
assert.match(atual.dados.applications.find(a => a.codigo === "FORM-9002").notes, /Proteção pendente/);
assert.equal(atual.dados.adoptions[0].petId, "sheet-g-003");
assert.deepEqual(atual.dados.followups.map(f => f.marcoMeses), [0.5, 2, 3]);
const alterado = structuredClone(atual.dados);
alterado.pets[0].color = "Branco";
alterado.followups.push({ id: "follow-6", adoptionId: "sheet-ad-9003", marcoMeses: 6,
  date: "2027-01-12", nextDate: "", volunteerId: "v1", wellbeing: "Bem", contact: "Telefone",
  issues: "", notes: "Teste", status: "concluido" });
const updates = alteracoesNaPlanilha(atual, alterado);
assert(updates.some(u => u.sheet === "GATOS DISPONÍVEIS" && u.row === 2 && u.col === 5 && u.value === "Branco"));
assert(updates.some(u => u.sheet === "PÓS-ADOÇÃO" && u.row === 2 && u.col === 29));
assert(!updates.some(u => u.sheet === "PÓS-ADOÇÃO" && [4, 5, 6, 7].includes(u.col)));
assert(!updates.some(u => u.sheet === "PÓS-ADOÇÃO" && [10, 11, 13, 15, 16, 17].includes(u.col)));
assert.throws(() => prepararEnvioFormulario(leitura, "sheet-g-003", {}), /disponível/);
const entradaDisponivel = structuredClone(leitura);
entradaDisponivel.abas["GATOS DISPONÍVEIS"][1][1] = "IMEDIATO";
const novo = prepararEnvioFormulario(entradaDisponivel, "sheet-g-003", { nome: "Pessoa Teste", telefone: "00900000001" });
assert.equal(novo.codigo, "FORM-9004");
assert(novo.updates.some(u => u.sheet === " FORMS | RESGATITICOS" && u.col === 55));
assert(novo.updates.some(u => u.sheet === "TRIAGENS" && u.col === 1 && u.value === 9004));
const maisLinhas = structuredClone(leitura);
while (maisLinhas.abas["GATOS DISPONÍVEIS"].length < 212) maisLinhas.abas["GATOS DISPONÍVEIS"].push(row(14, {}));
maisLinhas.abas["GATOS DISPONÍVEIS"].push(row(14, { 1: "TESTE EXTRA", 2: "IMEDIATO", 13: "sheet-g-extra" }));
maisLinhas.abas["GATOS DISPONÍVEIS"].push(row(14, { 4: "ADOTADOS" }));
maisLinhas.abas["GATOS DISPONÍVEIS"].push(row(14, { 1: "N° FORMS/NOME" }));
assert( converterPlanilha(maisLinhas, base).dados.pets.some(p => p.id === "sheet-g-extra") );
console.log("Mapeamento e proteção do formulário: OK");

const legado = structuredClone(planilhaOficial);
legado.abas["GATOS DISPONÍVEIS"].push(row(12,{4:"ADOTADOS"}),row(12,{1:"N° FORMS/NOME",3:"DATA ADOÇÃO"}),
  row(12,{1:"Mimo",3:"21/11/2026",4:"Contato reservado"}),row(12,{2:"ADOTADO",5:"Branco"}));
legado.abas["CÃES"].push(row(11,{3:"ADOTADOS"}),row(11,{2:"N° FORMS+NOME",3:"ADOTANTE"}),
  row(11,{2:"8021/Tico (P/M)",3:"Pessoa",4:"Contato reservado",10:"23/10"}),
  row(11,{2:"FX1064X",3:"ADOTADO",4:"ADOTADO"}),
  row(11,{2:"MX1063X",3:"ADOTADO",4:"ADOÇÃO CONJUNTA"}),
  row(11,{2:"Sem evidência",3:"Pessoa"}));
legado.abas[" FORMS | RESGATITICOS"].push(row(54,{1:"12/12/2026",7:"Contato reservado"}));
legado.abas["REPROVADOS"].push(row(7,{2:"Contato reservado"}));
const antesLegado = JSON.stringify(legado);
const revisao = converterPlanilhaOficial(legado,base);
assert.equal(JSON.stringify(legado),antesLegado);
for (const nome of ["Mimo","Tico"]) {
  const pet = revisao.dados.pets.find(p=>p.name===nome);
  assert.equal(pet?.status,"adotado");
  assert.equal(pet.notes,"");
}
assert(!revisao.dados.pets.some(p=>p.name==="Sem evidência"));
assert(!revisao.dados.pets.some(p=>["FX1064X","MX1063X"].includes(p.name)));
console.log("Histórico e integridade da fonte: OK");
