import assert from "node:assert/strict";
import {build} from "esbuild";

const bundle = await build({stdin:{contents:`
  export {lerCadastro} from "./nuvem/repositorio-d1";
  export {cadastro} from "./src/dominio/modelos";
`, resolveDir:process.cwd()}, bundle:true, platform:"node",format:"esm",write:false});
const {lerCadastro,cadastro} = await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
const forms = [[]];
const triagens = [[]];
const abas = {" FORMS | RESGATITICOS":forms, TRIAGENS:triagens, REPROVADOS:[[]],
  "PÓS-ADOÇÃO":[[]], "GATOS DISPONÍVEIS":[[]], "CÃES":[[]]};
const fila = [];
const banco = {prepare(sql){return {
  bind(){return this},
  first(){return sql.includes("FROM controle") ? {revisao:1,taxa:180} : null},
  all(){return {results:sql.includes("FROM fila_triagens") ? fila : []}}
}}};
globalThis.fetch = async (_,init)=>{
  assert.equal(JSON.parse(init.body).action,"read");
  return Response.json({ok:true,abas,revisao:"teste"});
};
async function ler(){
  const {dados} = await lerCadastro(banco,[{id:"v1",name:"Teste",role:"Coordenação",initials:"T",color:"#000"}],
    {SHEETS_MODE:"read-only",SHEETS_BRIDGE_URL:"https://example.invalid",SHEETS_SHARED_SECRET:crypto.randomUUID()});
  return cadastro.parse(dados).applications;
}
for(let i=2525;i<=2539;i++){
  triagens.push([String(i),...Array(6).fill("Não Preenchido")]);
  fila.push({formulario:"FORM-"+i,arquivada:1,instante:"2026-12-15 21:27:12"});
}
assert.equal((await ler()).length,0);
for(const [i,hora] of ["20:48:40","21:36:52","22:18:34"].entries()){
  forms.push(["15/12/2026 "+hora,String(2525+i),"Animal "+i,"","","","Pessoa "+i]);
}
triagens[1][2]="Pessoa 1";
triagens[2][2]="Pessoa 2";
triagens[3][2]="Pessoa 2";
let lista=await ler();
assert.deepEqual(lista.map(a=>a.codigo),["FORM-2525","FORM-2526","FORM-2527"]);
assert(lista.every((a,i)=>!a.arquivadaPainel && a.status==="nova" && a.name==="Pessoa "+i));
fila[2].instante="2026-12-16 01:19:00";
assert.equal((await ler())[2].status,"arquivada");
forms.push(["16/12/2026 01:00:01","","Lua","","","","Pessoa nova"]);
assert.equal((await ler()).at(-1).formularioPendente,"Sem número");
forms.at(-1)[1]="2540";
assert.equal((await ler()).at(-1).formularioPendente,"FORM-2540");
triagens.push(["2540","Lua","Pessoa nova"]);
lista=await ler();
assert.equal(lista.length,4);
assert.equal(lista.at(-1).codigo,"FORM-2540");
console.log("Fila do Forms, horário de Brasília e arquivamento posterior: OK");

const linha = triagens.at(-1);
for (const [assinatura, estado, esperado, exibido] of [
  ["  Iri  ", "", "triagem", "Iri"],
  ["IRI", "NOVA", "triagem", "IRI"],
  [" ", "", "nova", undefined],
  ["Não Preenchido", "", "nova", undefined],
  ["Ana", "APROVADO", "aprovada", "Ana"],
  ["Ana", "REPROVADO", "rejeitada", "Ana"],
  ["Ana", "AGUARD. INFOS", "ajustes", "Ana"],
  ["Ana", "FINALIZADO", "adotada", "Ana"]
]) {
  linha[7]=estado;
  linha[8]=assinatura;
  const ficha=(await ler()).find(a=>a.codigo==="FORM-2540");
  assert.equal(ficha.status,esperado);
  assert.equal(ficha.quemTriou,exibido);
}
console.log("Quem triou e prioridade dos estados OK");

abas["GATOS DISPONÍVEIS"]=[[],["Nina","IMEDIATO","","","","","","CASTRADO, FELV+, FIV-"],["Lua","IMEDIATO","","","","","","CASTRADO, NEGATIVO FF"]];
const leituraSaude=await lerCadastro(banco,[{id:"v1",name:"Teste",role:"Coordenação",initials:"T",color:"#000"}],
  {SHEETS_MODE:"read-only",SHEETS_BRIDGE_URL:"https://example.invalid",SHEETS_SHARED_SECRET:crypto.randomUUID()});
const gatos=cadastro.parse(leituraSaude.dados).pets;
assert.deepEqual(gatos.map(p=>[p.fiv,p.felv]),[["Negativo","Positivo"],["Negativo","Negativo"]]);
console.log("Saúde importada da coluna H OK");
