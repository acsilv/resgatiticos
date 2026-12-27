import assert from "node:assert/strict";
import {build} from "esbuild";
const b=await build({stdin:{contents:'export {testesFelinos} from "./nuvem/planilha-operacional"; export {mesesDeAdocao,adocoesDiarias,relatorioEntre} from "./src/dominio/indicadores"; export {filtrarAnimal,opcoesDaPagina} from "./src/interface/filtros";',resolveDir:process.cwd()},bundle:true,write:false,format:"esm",platform:"node"});
const {testesFelinos,adocoesDiarias,relatorioEntre,mesesDeAdocao,filtrarAnimal,opcoesDaPagina}=await import("data:text/javascript;base64,"+Buffer.from(b.outputFiles[0].contents).toString("base64"));
for(const [texto,fiv,felv] of [["CASTRADO, FELV+, FIV-","Negativo","Positivo"],["NEGATIVO FF","Negativo","Negativo"],["FIVeFELV+","Positivo","Positivo"],["FIV+", "Positivo",undefined],["FIV+,FIV-",undefined,undefined],["CASTRADO",undefined,undefined]])assert.deepEqual(testesFelinos(texto),{fiv,felv});
assert(filtrarAnimal({species:"Gato",color:"",age:"",situacoes:[]},{ordemEntrada:"Mais tempo no abrigo"}));
const m=mesesDeAdocao({pets:[],adoptions:["Gato","Cachorro",undefined].map(especie=>({status:"concluida",adoptedAt:"2026-01-02",registroPosAdocao:{especie}}))},"2026-01-18");
assert.deepEqual(m.map(x=>x.count),[0,0,0,0,0,3]);
assert.deepEqual([m[5].gatos,m[5].caes,m[5].semEspecie],[1,1,1]);
console.log("Saúde, filtro e totais por espécie OK");

const opts=opcoesDaPagina("animals",{lares:[],pets:[]});
assert(!opts.some(o=>["acolhidos","situacao"].includes(o.chave)));
for(const k of ["fiv","felv"]){
 assert.deepEqual(opts.find(o=>o.chave===k).valores,["Positivo","Negativo","Não informado"]);
 const animal={species:"Gato",color:"",age:"",situacoes:[],[k]:"Não testado"};
 assert(filtrarAnimal(animal,{[k]:"Não informado"}));
 assert(!filtrarAnimal(animal,{[k]:"Negativo"}));
}
console.log("Filtros simplificados OK");

const dias=adocoesDiarias({pets:[],adoptions:["2024-01-30","2024-01-31","2024-02-29","2024-03-01","2024-03-02",""].map(adoptedAt=>({status:"concluida",adoptedAt}))});
assert.deepEqual(relatorioEntre(dias,"2024-01-31","2024-03-01","2026-01-01").map(m=>[m.count,m.parcial]),[[1,true],[1,false],[1,true]]);
assert.equal(relatorioEntre(dias,"2024-02-29","2024-02-29","2026-01-01")[0].count,1);
assert.equal(relatorioEntre(dias,"2024-04-01","2025-04-30","2026-01-01").length,13);
console.log("Intervalos inclusivos, ano bissexto, dia único e virada de ano OK");
