import {jsPDF} from "jspdf";
import assert from "node:assert/strict";
import {build} from "esbuild";
const bundle=await build({entryPoints:["nuvem/termos-adocao.ts"],bundle:true,platform:"node",format:"esm",write:false});
const {atenderTermo,escolherBanco}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
const termos=new Map(), partes=new Map();
const banco={
  prepare(sql){return {val:[],bind(...v){this.val=v;return this},
    first(){return termos.get(this.val[0])?.estado==="concluido"?{id:this.val[0]}:null},
    all(){return {results:(partes.get(this.val[0])??[]).map(base64=>({base64}))}},
    executar(){if(sql.startsWith("INSERT INTO termos_adocao")){
      const [id,ponte,formulario,pago,autor]=this.val;
      termos.set(id,{ponte,formulario,pago,autor,estado:"pendente"});
    } else if(sql.startsWith("INSERT INTO termos_partes")){
      const [id,json,offset]=this.val;
      const p=partes.get(id)??[];JSON.parse(json).forEach((v,i)=>p[offset+i]=v);partes.set(id,p);
    }}
  }},
  async batch(items){
    return items.map(item => {
      item.executar();
      return {meta: {changes: 1}};
    });
  }
};
const env={BANCO:banco,SHEETS_BRIDGE_URL:"ponte"}, usuario={id:"u",perfil:"coordination"};
const doc=new jsPDF(); doc.text("a".repeat(510000),10,10);
const pdf=new Uint8Array(doc.output("arraybuffer"));
const enviado=await atenderTermo(new Request("https://example.org/api/termos-adocao?formulario=FORM-2527&pago=Sim",
  {method:"POST",headers:{"Content-Type":"application/pdf"},body:pdf}),env,usuario);
const {id}=await enviado.json();
assert.equal(termos.get(id).pago,"Sim");
termos.get(id).estado="concluido";
const baixado=await atenderTermo(new Request("https://example.org/api/termos-adocao?id="+id),env,usuario);
assert.deepEqual(new Uint8Array(await baixado.arrayBuffer()),pdf);
console.log("Termo PDF: armazenamento e recuperação em partes OK");

const simulado=size_after=>({prepare:()=>({all:()=>({meta:{size_after}})})});
const cheio=simulado(449900000), livre=simulado(20000);
assert.equal(await escolherBanco([cheio,livre],800000),livre);
await assert.rejects(escolherBanco([cheio],800000),e=>e.status===507);
console.log("Troca de banco e bloqueio por falta de espaço OK");
