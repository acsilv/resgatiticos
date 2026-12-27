import assert from "node:assert/strict";
import { build } from "esbuild";

const resultado = await build({
  stdin: {
    contents: `export { criarExemplo } from "./src/infraestrutura/exemplo";
      export { detalhesAnimal, lerDetalhesAnimal } from "./src/dominio/auditoriaAnimal";
      export { criarAvisosDePrazo, criarAvisosDeAlteracoes, avisosDaPessoa, historicoAvisosDaPessoa, marcosAcompanhamento, prazoDoAcompanhamento } from "./src/dominio/notificacoes";
      export { registrarHistoricoTriagens } from "./src/dominio/historicoTriagem";
      export { dataRelativa } from "./src/dominio/formatacao";
      export { formatarTelefone, formatarCpf, formatarRg, telefoneValido, cpfValido, rgValido } from "./src/dominio/mascarasFormulario";
      export { valorTaxaAdocao, situacaoInicialTaxa, concordanciaTaxa } from "./src/dominio/taxaAdocao";
      export { codigoFormulario, completarCodigosFormulario, proximoCodigoFormulario } from "./src/dominio/codigoFormulario";
      export { validarRespostas, topicos } from "./src/dominio/formularioAdocao";
      export { ipDaRequisicao } from "./nuvem/auditoria";`,
    resolveDir: process.cwd(), sourcefile: "teste-fluxos.ts", loader: "ts",
  }, bundle: true, platform: "node", format: "esm", write: false, tsconfig: "tsconfig.json",
});
const { detalhesAnimal, lerDetalhesAnimal, criarExemplo, criarAvisosDePrazo, criarAvisosDeAlteracoes, avisosDaPessoa, historicoAvisosDaPessoa, marcosAcompanhamento, prazoDoAcompanhamento, registrarHistoricoTriagens, dataRelativa, formatarTelefone, formatarCpf, formatarRg, telefoneValido, cpfValido, rgValido, valorTaxaAdocao, situacaoInicialTaxa, concordanciaTaxa, codigoFormulario, completarCodigosFormulario, proximoCodigoFormulario, validarRespostas, topicos, ipDaRequisicao } =
  await import(`data:text/javascript;base64,${Buffer.from(resultado.outputFiles[0].contents).toString("base64")}`);

const edicao = detalhesAnimal("Lua", ["Lua","","","","BRANCO","ADULTO"],
  {color:"BRANCO, PRETO",age:"ADULTO",conditions:"Castrado"}, {color:5,age:6,conditions:8});
assert.deepEqual(lerDetalhesAnimal(JSON.stringify(edicao)), {nome:"Lua",mudancas:[
  {campo:"Cor",antes:"BRANCO",depois:"BRANCO, PRETO"},
  {campo:"Saúde",antes:"",depois:"Castrado"},
]});
assert.equal(lerDetalhesAnimal("color, age"), null);
assert.equal(lerDetalhesAnimal(""), null);

const original = criarExemplo();
const comIp = (ip, pseudo) => new Request("https://teste.local", { headers: { "CF-Connecting-IP": ip, ...(pseudo ? { "CF-Pseudo-IPv4": pseudo } : {}) } });
assert.equal(ipDaRequisicao(comIp("192.0.2.8")), "192.0.2.8");
assert.equal(ipDaRequisicao(comIp("::ffff:192.0.2.8")), "192.0.2.8");
assert.equal(ipDaRequisicao(comIp("2001:db8::1", "240.1.2.3")), "240.1.2.3");
assert.equal(ipDaRequisicao(comIp("2001:db8::1")), "2001:db8::1");
assert.deepEqual(marcosAcompanhamento("2026-01-31", []).map((item) => item.data), ["2026-02-15", "2026-03-31", "2026-04-30", "2026-07-31"]);
assert.equal(prazoDoAcompanhamento("2026-01-31", []), "2026-02-15");
assert.equal(original.applications.length, 11);
for (const candidatura of original.applications) {
  const animal = original.pets.find((item) => item.id === candidatura.petId);
  assert.equal(validarRespostas(candidatura.respostas, animal?.adocaoEspecial), "", candidatura.id);
  assert.equal(Object.keys(candidatura.respostas).length, topicos.flatMap((topico) => topico.campos).length);
  assert.equal(candidatura.respostas.nome, candidatura.name);
  assert.equal(candidatura.respostas.email, candidatura.email);
}
assert.notEqual(original.applications[0].respostas.motivacao, original.applications[1].respostas.motivacao);
assert.equal(codigoFormulario(original.applications.find((a) => a.id === "a10")), "FORM-0010");
assert.equal(proximoCodigoFormulario(original.applications), "FORM-0012");
const antigos = structuredClone(original);
antigos.applications = antigos.applications.map((a) => ({ ...a, codigo: undefined }));
assert.equal(completarCodigosFormulario(antigos).applications.find((a) => a.id === "a10").codigo, "FORM-0010");
assert.equal(formatarTelefone("00999999999"), "(00) 99999-9999");
assert.equal(formatarTelefone("0033334444"), "(00) 3333-4444");
assert(telefoneValido("(00) 99999-9999"));
assert.equal(formatarCpf("123456789012"), "123.456.789-01");
assert(cpfValido("123.456.789-01"));
assert.equal(formatarRg("123456789"), "12.345.678-9");
assert(rgValido("12.345.678-9"));
const especial = { ...original.pets[0], adocaoEspecial: true };
assert.equal(valorTaxaAdocao(especial, { ...original.applications[0], respostas: { taxa: "Dispensada — adoção especial" } }, 180), 0);
assert.equal(situacaoInicialTaxa(especial), "dispensada");
assert(concordanciaTaxa(especial, { ...original.applications[0], respostas: { taxa: "Dispensada — adoção especial" } }));
assert(!concordanciaTaxa(original.pets[0], { ...original.applications[0], respostas: { taxa: "Não" } }));
assert.equal(valorTaxaAdocao(original.pets[0], { ...original.applications[0], respostas: { taxa: "Sim" } }, 180), 180);
const agenda = structuredClone(original);
agenda.followups = agenda.followups.filter((item) => item.adoptionId !== "ad2");
agenda.adoptions.find((item) => item.id === "ad2").adoptedAt = "2026-01-10";
assert.equal(criarAvisosDePrazo(agenda, "2026-04-06").notifications.length, 0);
const tresDias = criarAvisosDePrazo(agenda, "2026-04-07");
assert(avisosDaPessoa(tresDias, "v4").some((aviso) => aviso.text.includes("em 3 dias")));
assert.equal(criarAvisosDePrazo(tresDias, "2026-04-07").notifications.length, tresDias.notifications.length);
const noDia = criarAvisosDePrazo(tresDias, "2026-04-10");
assert(avisosDaPessoa(noDia, "v4").some((aviso) => aviso.text.includes("previsto para hoje")));
assert.equal(criarAvisosDePrazo(noDia, "2026-04-11").notifications.length, noDia.notifications.length);
const seisMeses = criarAvisosDePrazo(noDia, "2026-07-07");
assert(avisosDaPessoa(seisMeses, "v4").some((aviso) => aviso.text.includes("6 meses em 3 dias")));
assert(!avisosDaPessoa(noDia, "v1").some((aviso) => aviso.referencia === "ad2"));
assert(!avisosDaPessoa(noDia, "v3").some((aviso) => aviso.tipo === "acompanhamento"));

const alterado = structuredClone(original);
alterado.applications.push({ ...original.applications[0], id: "triagem-nova", name: "Nova interessada", status: "nova", assignee: "v3" });
const comHistorico = registrarHistoricoTriagens(original, alterado, "v3");
const avisado = criarAvisosDeAlteracoes(original, comHistorico);
assert.equal(comHistorico.triageEvents.length, original.triageEvents.length + 1);
assert(!avisosDaPessoa(avisado, "v3").some((aviso) => aviso.referencia === "triagem-nova"));
const idFormulario = crypto.randomUUID();
const comFormulario = structuredClone(original);
comFormulario.applications.push({ ...original.applications[0], id: idFormulario, codigo: "FORM-0012" });
comFormulario.notifications.push({ id: `formulario:triagem:${idFormulario}:v3`, chave: `formulario:triagem:${idFormulario}:v3`, destinatario: "v3", tipo: "triagem", referencia: idFormulario, text: "Nova triagem", date: "2026-04-07", read: false });
assert.equal(avisosDaPessoa(comFormulario, "v3").length, 1);
const resolvida = structuredClone(comFormulario);
resolvida.applications.at(-1).status = "ajustes";
assert.equal(avisosDaPessoa(criarAvisosDeAlteracoes(comFormulario, resolvida), "v3").length, 0);
const historico = criarAvisosDeAlteracoes(comFormulario, resolvida);
historico.notifications[0].read = true;
assert.equal(historicoAvisosDaPessoa(historico, "v3", "2026-04-20")[0].read, true);
assert.equal(historicoAvisosDaPessoa(historico, "v3", "2026-05-20").length, 0);
const adocaoNova = structuredClone(original);
adocaoNova.adoptions.push({ ...original.adoptions[0], id: "ad-nova", volunteerId: "v6" });
assert(avisosDaPessoa(criarAvisosDeAlteracoes(original, adocaoNova), "v6").some((aviso) => aviso.referencia === "ad-nova" && aviso.tipo === "adocao"));
const concluida = structuredClone(original);
concluida.adoptions.find((item) => item.id === "ad1").status = "concluida";
concluida.adoptions.find((item) => item.id === "ad1").followupVolunteerId = "v4";
assert(avisosDaPessoa(criarAvisosDeAlteracoes(original, concluida), "v4").some((aviso) => aviso.referencia === "ad1" && aviso.tipo === "acompanhamento"));
console.log("Prazos, destinatários, ausência de duplicatas e histórico de triagem verificados.");
