import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {build} from "esbuild";
const bundle=await build({entryPoints:["nuvem/planilha-operacional.ts"],bundle:true,write:false,format:"esm"});
const {statusTriagem,etapaDaPlanilha,statusOficiais}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
const valores=["APROVADO",...Object.values(statusOficiais)];
const tri=[["N° FORMS","","","","","","","STATUS"],["1234","","","","","","","NOVO LEAD"]];
const cel={userEnteredValue:{stringValue:"NOVO LEAD"},dataValidation:{condition:{type:"ONE_OF_LIST",values:valores.map(userEnteredValue=>({userEnteredValue}))}}};
let escritas=0,gravado;
const ctx={LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Sheets:{Spreadsheets:{
  get:()=>({sheets:[{data:[{rowData:[{values:[cel]}]}]}]}),
  Values:{update:({values},id,range,opts)=>{
    assert.equal(range,"'TRIAGENS'!H2");assert.equal(opts.valueInputOption,"RAW");
    escritas++;gravado=values[0][0];
  },get:()=>({values:[[gravado]]})}
}}};
vm.runInNewContext(fs.readFileSync("integracoes/google/PonteOficial.gs","utf8"),ctx);
ctx.lerOficial_=()=>({revisao:"v",abas:{TRIAGENS:tri}});
const executar=opts=>ctx.statusTriagem_({id:"teste"},{revision:"v",row:2,n:1234,anterior:"NOVO LEAD",status:"APROVADO",simular:false,...opts});
for(const status of valores) {
  assert.equal(statusTriagem(status),status==="DESISTIU"?"rejeitada":"aprovada");
  if(status!=="APROVADO")assert.equal(statusOficiais[etapaDaPlanilha(status)],status);
  assert.equal(executar({status,simular:true}).gravado,false);
  executar({status});assert.equal(gravado,status);
}
assert.equal(statusTriagem("FINALIZADO"),"adotada");
for(const invalido of [{n:1235},{row:3},{revision:"outra"},{anterior:"DESISTIU"},{status:"FINALIZADO"}])
  assert.throws(()=>executar(invalido));
tri.push(tri[1]);assert.throws(()=>executar({}));tri.pop();
cel.userEnteredValue={formulaValue:"=A1"};assert.throws(()=>executar({}));
assert.equal(escritas,valores.length);
console.log("OK: mapeamento, simulação, escrita isolada, revisão, duplicatas e fórmulas");
