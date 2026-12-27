import vm from "node:vm";
import fs from "node:fs";
import assert from "node:assert/strict";
let writes=[], formula=false;
const ctx={LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Sheets:{Spreadsheets:{
  get:()=>({sheets:[{data:[{rowData:[{values:[{formattedValue:"Ana"},{},{},{},{formattedValue:"azul",userEnteredValue:formula?{formulaValue:"=A1"}:{}}]}]}]}]}),
  batchUpdate:({requests})=>writes.push(requests)
}}};
vm.runInNewContext(fs.readFileSync("integracoes/google/PonteOficial.gs","utf8"),ctx);
const sheet="GATOS DISPONÍVEIS", dog="CÃES";
const dados={ids:new Map([[sheet,1],[dog,2]])};
const linhas=[["GATO","DISPONIBILIDADE","","","COR"],["Ana","IMEDIATO","","","azul"],["Ana","IMEDIATO","","","azul"],["ADOTADOS"]];
ctx.lerOficial_=()=>({revisao:"v",abas:{[sheet]:linhas,[dog]:[["","NOME/PORTE","DISPONIBILIDADE"],["","B"],["ADOTADOS"]]}});
const gravar=op=>ctx.gravarAnimal_(dados,{sheet,row:3,values:{5:"=texto"},revision:"v",...op});
for (const op of [{revision:"anterior"},{sheet:"TRIAGENS"},{row:4},{row:1},{values:{14:"x"}},{values:{1:"x"}},{values:{12:"x"}}])assert.throws(()=>gravar(op));
formula=true;assert.throws(()=>gravar({}));formula=false;
assert.equal(gravar({simular:true}).simulado,true);
assert.equal(writes.length,0);
gravar({});
assert.equal(writes[0][0].updateCells.start.rowIndex,2);
assert.equal(writes[0][0].updateCells.rows[0].values[0].userEnteredValue.stringValue,"=texto");
gravar({row:0,values:{1:"Ana",2:"IMEDIATO"}});
gravar({row:0,sheet:dog,values:{2:"B",3:"NA FILA"}});
assert.equal(writes[1][0].insertDimension.range.startIndex,3);
assert.equal(writes[2][0].insertDimension.range.dimension,"ROWS");
console.log("OK");
