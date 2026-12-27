import assert from "node:assert/strict";
import { build } from "esbuild";
const pacote=await build({stdin:{contents:`
  export * from "./nuvem/interesses";
  export * from "./nuvem/vinculo-foto";
`,resolveDir:process.cwd()},bundle:true,write:false,platform:"node",format:"esm"});
const {aplicarInteresses,identidade,chaveFoto}=await import("data:text/javascript;base64,"+Buffer.from(pacote.outputFiles[0].text).toString("base64"));
const animal={id:"g1",name:"Jorge",color:"Preto",species:"Gato",status:"reservado"};
const outro={...animal,id:"g2",color:"Branco"};
const ficha={id:"a1",name:"Teste",email:"teste@example.org",createdAt:"2026-12-15",codigo:"FORM-0001",status:"nova",petId:""};
const registro={ficha:chaveFoto(animal),candidato:identidade(ficha),formulario:ficha.codigo};
function verificar(campos={},pets=[outro,animal],adoptions=[]) {
  const a={...ficha,...campos};
  aplicarInteresses({applications:[a],pets,adoptions},[registro]);
  return a;
}
assert.equal(verificar().petId,"g1");
const conjunta={...ficha};
aplicarInteresses({applications:[conjunta],pets:[animal,outro],adoptions:[]},[registro,{...registro,ficha:chaveFoto(outro)}]);
assert.deepEqual(conjunta.animaisVinculados,["g1","g2"]);
assert.equal(verificar({status:"aprovada"},[{...animal,id:"g9"}]).petId,"g9");
assert.equal(verificar({},[animal,{...animal,id:"g3"}]).petId,"");
for (const campos of [{nomeDivergente:true},{arquivadaPainel:true},{name:"Outra"},{status:"rejeitada"},{respostas:{especie:"Cachorro"}}])
  assert.equal(verificar(campos).petId,"");
assert.equal(verificar({},[animal],[{applicationId:"a1"}]).petId,"");
assert.equal(verificar({},[{...animal,status:"adotado"}]).petId,"");
console.log("Vínculos de interesse verificados.");
