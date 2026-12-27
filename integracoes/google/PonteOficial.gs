// Projeto independente. Habilite o serviço avançado Google Sheets e use o manifesto da ponte oficial.
const ABAS_OFICIAIS = Object.freeze({
  ' FORMS | RESGATITICOS': [54, 2],
  'TRIAGENS': [11, 1],
  'REPROVADOS': [7, 1],
  'PÓS-ADOÇÃO': [22, 1],
  'GATOS DISPONÍVEIS': [12, 1],
  'CÃES': [11, 2],
});

function hex_(bytes) {
  return bytes.map(b => (b & 255).toString(16).padStart(2, '0')).join('');
}

function responder_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}

function autorizar_(pedido) {
  const segredo = PropertiesService.getScriptProperties().getProperty('PAINEL_SHARED_SECRET');
  if (!segredo || segredo.length < 40) throw new Error('Segredo de integração não configurado.');
  if (!/^\d+$/.test(String(pedido.timestamp)) || Math.abs(Date.now() - Number(pedido.timestamp)) > 300000)
    throw new Error('Requisição expirada.');
  if (!/^[a-f0-9-]{20,64}$/.test(String(pedido.nonce)) || !['read', 'status', 'animal', 'validarAnimal','validarAdocao','adotar','arquivar','restaurar','statusTriagem'].includes(pedido.action))
    throw new Error('Operação inválida ou indisponível em modo de leitura.');
  if (!['animal','validarAnimal','validarAdocao','adotar','arquivar','restaurar','statusTriagem'].includes(pedido.action) && pedido.payloadJson !== '{}') throw new Error('Conteúdo inválido.');
  const texto = `${pedido.timestamp}.${pedido.nonce}.${pedido.action}.${pedido.payloadJson}`;
  const esperado = hex_(Utilities.computeHmacSha256Signature(texto, segredo));
  const recebido = String(pedido.signature || '');
  if (!/^[a-f0-9]{64}$/.test(recebido)) throw new Error('Assinatura inválida.');
  let diferenca = 0;
  for (let i = 0; i < esperado.length; i++) diferenca |= esperado.charCodeAt(i) ^ recebido.charCodeAt(i);
  if (diferenca) throw new Error('Assinatura inválida.');
  const lock = LockService.getScriptLock();
  lock.waitLock(3000);
  try {
    const cache = CacheService.getScriptCache(), chave = `painel:${pedido.nonce}`;
    if (cache.get(chave)) throw new Error('Requisição repetida.');
    cache.put(chave, '1', 600);
  } finally {
    lock.releaseLock();
  }
}

function abrirOficial_() {
  const id = PropertiesService.getScriptProperties().getProperty('PAINEL_PLANILHA_ID');
  if (!id) throw new Error('Informe o ID da planilha oficial.');
  const meta = Sheets.Spreadsheets.get(id, { fields: 'properties(title),sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))' });
  return { id, ids: new Map(meta.sheets.map(x => [x.properties.title,x.properties.sheetId])), titulo: meta.properties.title, dimensoes: new Map(meta.sheets.map(x => [x.properties.title, x.properties.gridProperties])) };
}

function coluna_(numero) {
  const prefixo = numero > 26 ? String.fromCharCode(64 + Math.floor((numero - 1) / 26)) : '';
  return prefixo + String.fromCharCode(65 + (numero - 1) % 26);
}

function lerOficial_(planilha) {
  const nomes = Object.keys(ABAS_OFICIAIS);
  const ranges = nomes.map(nome => {
    const grade = planilha.dimensoes.get(nome);
    if (!grade || grade.columnCount < ABAS_OFICIAIS[nome][0]) throw new Error(`Confira a aba ${nome}.`);
    return `'${nome}'!A1:${coluna_(Math.min(grade.columnCount, 80))}${grade.rowCount}`;
  });
  const retorno = Sheets.Spreadsheets.Values.batchGet(planilha.id, { ranges, valueRenderOption: 'FORMATTED_VALUE' });
  const abas = Object.fromEntries(nomes.map((nome, i) => {
    const [minimo, chave] = ABAS_OFICIAIS[nome];
    const linhas = retorno.valueRanges[i].values || [];
    const titulos = (linhas[0] || []).slice();
    while (titulos.length && !String(titulos[titulos.length - 1]).trim()) titulos.pop();
    const largura = Math.max(minimo, titulos.length);
    const preenchida = linha => linha.some(v => !/^(?:FALSE|FALSO|Não preenchido|-)?$/i.test(String(v ?? '').trim()));
    while (linhas.length > 1 && !preenchida(linhas[linhas.length - 1])) linhas.pop();
    return [nome, linhas.map(linha => Array.from({ length: largura }, (_, j) => String(linha[j] ?? '')))];
  }));
  const marcas=arquivos_(planilha.id);
  const arquivadas=Array.from(marcas.keys()).sort((a,b)=>a-b);
  const conteudo=arquivadas.length ? [abas,arquivadas] : abas;
  const revisao = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(conteudo)));
  return { abas, revisao, arquivadas, marcas };
}

function verificarPlanilha() {
  const planilha = abrirOficial_();
  const { abas } = lerOficial_(planilha);
  ocultas_(planilha,abas.TRIAGENS.length);
  console.log('Visibilidade conferida sem gravar.');
  console.log(JSON.stringify({ planilha: planilha.titulo, abas: Object.fromEntries(Object.entries(abas).map(([nome, linhas]) => [nome, linhas.length])) }));
}

function doPost(e) {
  try {
    const pedido = JSON.parse(e.postData.contents);
    autorizar_(pedido);
    const planilha = abrirOficial_();
    if (pedido.action==='statusTriagem') return responder_(statusTriagem_(planilha,JSON.parse(pedido.payloadJson)));
    if (['arquivar','restaurar'].includes(pedido.action)) return responder_(arquivar_(planilha,JSON.parse(pedido.payloadJson),pedido.action==='arquivar'));
    if (['validarAdocao','adotar'].includes(pedido.action)) return responder_(adotar_(planilha,JSON.parse(pedido.payloadJson),pedido.action==='validarAdocao'));
    if (pedido.action === 'validarAnimal') return responder_(gravarAnimal_(planilha, {...JSON.parse(pedido.payloadJson),simular:true}));
    if (pedido.action === 'animal') return responder_(gravarAnimal_(planilha, JSON.parse(pedido.payloadJson)));
    if (pedido.action==='status') return responder_({ok:true,title:planilha.titulo});
    const {abas,revisao,arquivadas}=lerOficial_(planilha);
    return responder_({ok:true,abas,revisao,arquivadas});
  } catch (erro) {
    return responder_({ ok: false, error: String(erro && erro.message || erro) });
  }
}

function statusTriagem_(p,{revision,n,row,anterior,status,simular}) {
  const lock=LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const {abas,revisao}=lerOficial_(p), t=abas.TRIAGENS;
    if (!revision || revision!==revisao || !Number.isInteger(row) || row<2 || !Number.isInteger(n) || n<1 ||
        t[0][0].trim()!=='N° FORMS' || t[0][7].trim()!=='STATUS' || !t[row-1] || Number(t[row-1][0])!==n ||
        t.filter(r=>Number(r[0])===n).length!==1 || t[row-1][7]!==anterior ||
        !['APROVADO','AGUARD. RETIRADA','AGUARD. TAXA','TERMO ASSINADO','DESISTIU'].includes(status))
      throw Error('Confira a triagem.');
    const range="'TRIAGENS'!H"+row;
    const cel=Sheets.Spreadsheets.get(p.id,{ranges:[range],fields:'sheets(data(rowData(values(userEnteredValue,dataValidation))))'}).sheets[0].data[0].rowData[0].values[0];
    const regra=cel.dataValidation && cel.dataValidation.condition;
    if ((cel.userEnteredValue?.stringValue??'')!==anterior || cel.userEnteredValue?.formulaValue ||
        !regra || regra.type!=='ONE_OF_LIST' || !regra.values.some(v=>v.userEnteredValue===status))
      throw Error('Confira a lista STATUS.');
    if (simular===false) {
      Sheets.Spreadsheets.Values.update({values:[[status]]},p.id,range,{valueInputOption:'RAW'});
      if (Sheets.Spreadsheets.Values.get(p.id,range).values?.[0]?.[0]!==status) throw Error('Confira o status gravado.');
    }
    return {ok:true,n,row,status,gravado:simular===false};
  } finally {lock.releaseLock()}
}

function gravarAnimal_(planilha, {sheet,row,values,revision,simular}) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const gato = sheet === 'GATOS DISPONÍVEIS';
    if (!gato && sheet !== 'CÃES') throw Error('Aba inválida');
    const {abas,revisao} = lerOficial_(planilha);
    if (revision !== revisao) throw Error('Recarregue a planilha');
    const linhas = abas[sheet], sheetId = planilha.ids.get(sheet);
    const titulos = gato ? ['GATO','DISPONIBILIDADE','Data de entrada/saída','SITUAÇÂO','COR','IDADE','SEXO','SAÚDE','RESPONSÁVEL','CONTATO']
      : ['','NOME/PORTE','DISPONIBILIDADE','SITUAÇÂO','COR','IDADE','SEXO','SAÚDE','CONTATO'];
    const fim = linhas.findIndex(r => r.some(v => /^adotados$/i.test(v.trim())));
    const nome = gato ? 1 : 2;
    const criar = row === 0;
    if (fim < 2 || !Number.isSafeInteger(row) || (!criar && (row < 2 || row > fim ||
      !linhas[row-1][nome-1].trim() || /adotad[oa]/i.test(linhas[row-1][nome])))) throw Error('Linha protegida');
    const index = criar ? fim : row-1;
    const requests = [];
    if (criar) {
      if (!values[nome] || /^(gato|nome\/porte|adotados)$/i.test(values[nome].trim()) || /^\d+\s*\//.test(values[nome]) ||
          !['NA FILA','IMEDIATO','INDISPONÍVEL'].includes(values[nome+1])) throw Error('Cadastro inválido');
      requests.push({insertDimension:{range:{sheetId,dimension:'ROWS',startIndex:index,endIndex:index+1},inheritFromBefore:true}});
    }
    const dados = criar ? [] : Sheets.Spreadsheets.get(planilha.id,{
      ranges:["'"+sheet+"'!A"+row+":J"+row],fields:'sheets(data(rowData(values(userEnteredValue,formattedValue))))'
    }).sheets[0].data[0].rowData[0].values;
    if (!criar && dados[nome-1].formattedValue !== linhas[index][nome-1]) throw Error('Linha alterada');
    for (const [chave,valor] of Object.entries(values)) {
      const col = Number(chave);
      if (!Number.isInteger(col) || String(col)!==chave || !(col>=4 && col<=titulos.length || criar && (col===nome || col===nome+1)) ||
          linhas[0][col-1].trim()!==titulos[col-1] || typeof valor!=='string' || !valor.trim() || /^adotados$/i.test(valor.trim()) ||
          (!criar && (dados[col-1]?.userEnteredValue?.formulaValue || (dados[col-1]?.formattedValue || '')!==linhas[index][col-1])))
        throw Error('Coluna protegida');
      requests.push({updateCells:{start:{sheetId,rowIndex:index,columnIndex:col-1},
        rows:[{values:[{userEnteredValue:{stringValue:valor}}]}],fields:'userEnteredValue'}});
    }
    if (!requests.length) throw Error('Sem dados');
    if (simular === true) return {ok:true,row:index+1,simulado:true};
    Sheets.Spreadsheets.batchUpdate({requests},planilha.id);
    return {ok:true,row:index+1};
  } finally { lock.releaseLock(); }
}

// O marcador é privado do projeto. Guarda o formulário e se a linha já estava oculta.
const CHAVE_ARQUIVO = 'resga.tri.v1';
function arquivos_(id) {
  const resposta = Sheets.Spreadsheets.get(id, {
    fields:'developerMetadata(metadataId,metadataKey,metadataValue,visibility)'
  });
  const mapa = new Map();
  for (const m of resposta.developerMetadata || []) {
    if (m.metadataKey !== CHAVE_ARQUIVO || m.visibility !== 'PROJECT') continue;
    const partes = /^([1-9]\d*):([01])$/.exec(m.metadataValue);
    if (!partes || mapa.has(Number(partes[1]))) throw Error('Lote: Confira os marcadores de arquivamento.');
    mapa.set(Number(partes[1]), {id:m.metadataId, anterior:partes[2]==='1'});
  }
  return mapa;
}

function visibilidade_(sheetId, linhas, ocultar) {
  const intervalos = [];
  for (const linha of linhas.sort((a,b)=>a-b)) {
    const anterior = intervalos[intervalos.length-1];
    if (anterior && anterior.endIndex===linha-1) anterior.endIndex=linha;
    else intervalos.push({sheetId,dimension:'ROWS',startIndex:linha-1,endIndex:linha});
  }
  return intervalos.map(range=>({updateDimensionProperties:{
    range,properties:{hiddenByUser:ocultar},fields:'hiddenByUser'
  }}));
}

function ocultas_(p, fim) {
  const folha = Sheets.Spreadsheets.get(p.id, {
    ranges:["'TRIAGENS'!A1:A"+fim],
    fields:'sheets(properties(sheetId),data(rowMetadata(hiddenByUser)))'
  }).sheets[0];
  if (folha.properties.sheetId!==p.ids.get('TRIAGENS') || !folha.data?.[0])
    throw Error('Lote: Não foi possível conferir a visibilidade das linhas.');
  return folha.data[0].rowMetadata || [];
}

function arquivar_(p,{revision,itens},ocultar,simular=false) {
  const lock=LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const {abas,revisao,marcas}=lerOficial_(p);
    const tri=abas.TRIAGENS;
    if (revision!==revisao || tri[0][0].trim()!=='N° FORMS' || tri[0][7].trim()!=='STATUS')
      throw Error('Lote: A planilha mudou. Atualize o painel.');
    if (!Array.isArray(itens) || !itens.length || itens.length>=tri.length)
      throw Error('Lote: Seleção inválida.');
    const linhas=new Map();
    tri.forEach((r,i)=>{
      const n=Number(r[0]);
      if (n>0) linhas.set(n,linhas.has(n)?0:i+1);
    });
    const vistas=new Set(), alterar=[], requests=[];
    const estado=ocultas_(p,tri.length);
    for (const {n,tri:linha} of itens) {
      if (!Number.isSafeInteger(n) || n<1 || !Number.isInteger(linha) || linha<2 ||
          linhas.get(n)!==linha || vistas.has(n))
        throw Error('Lote: Formulário ausente, deslocado ou duplicado.');
      vistas.add(n);
      const marca=marcas.get(n);
      if (ocultar) {
        if (marca) throw Error('Lote: A triagem já foi arquivada. Atualize o painel.');
        const anterior=!!estado[linha-1]?.hiddenByUser;
        requests.push({createDeveloperMetadata:{developerMetadata:{
          metadataKey:CHAVE_ARQUIVO,metadataValue:n+':'+Number(anterior),
          location:{spreadsheet:true},visibility:'PROJECT'
        }}});
        if (!anterior) alterar.push(linha);
      } else if (marca) {
        requests.push({deleteDeveloperMetadata:{dataFilter:{developerMetadataLookup:{metadataId:marca.id}}}});
        if (!marca.anterior) alterar.push(linha);
      }
    }
    requests.push(...visibilidade_(p.ids.get('TRIAGENS'),alterar,ocultar));
    if (requests.length && !simular) Sheets.Spreadsheets.batchUpdate({requests},p.id);
    return {ok:true,total:itens.length,simulado:simular,ocultar};
  } finally {lock.releaseLock()}
}

function adotar_(p,{revision,itens},simulado) {
  const lock=LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const {abas,revisao}=lerOficial_(p);
    const exigir=(ok,msg)=>{if(!ok)throw Error('Lote: '+msg)};
    exigir(revision===revisao,'A planilha mudou. Atualize o painel.');
    exigir(itens.length>0 && itens.length<=25,'Lote inválido.');
    const T='TRIAGENS', P='PÓS-ADOÇÃO', pos=abas[P], tri=abas[T];
    const cab=(aba,col,nome)=>exigir(abas[aba][0][col-1].trim()===nome,'Confira os cabeçalhos da planilha.');
    cab(T,1,'N° FORMS');cab(T,8,'STATUS');cab(T,10,'OBS');
    ['N° FORMULÁRIO','NOME ANIMAL','','IDADE ADOÇÃO','DATA ADOÇÃO','NOME TUTOR','CONTATO TUTOR'].forEach((v,i)=>{if(v)cab(P,i+1,v)});
    cab(P,22,'ISENÇÃO DE TAXA?');
    const requests=[], vistos=new Set(), ranges=[];
    const gravar=(aba,row,col,v)=>{
      if(!v)return;
      requests.push({updateCells:{start:{sheetId:p.ids.get(aba),rowIndex:row-1,columnIndex:col-1},
        rows:[{values:[{userEnteredValue:{stringValue:String(v)}}]}],fields:'userEnteredValue'}});
    };
    const inicio=pos.length;
    const grade=p.dimensoes.get(P);
    exigir(inicio>0 && inicio<=grade.rowCount,'Confira a aba de pós-adoção.');
    if(inicio===grade.rowCount)requests.push({appendDimension:{sheetId:p.ids.get(P),dimension:'ROWS',length:inicio+itens.length-grade.rowCount}});
    exigir(inicio===grade.rowCount || inicio+itens.length<=grade.rowCount,'Espaço insuficiente para o lote.');
    if(inicio<grade.rowCount)requests.push({insertDimension:{range:{sheetId:p.ids.get(P),dimension:'ROWS',startIndex:inicio,endIndex:inicio+itens.length},inheritFromBefore:true}});
    for(const [i,x] of itens.entries()){
      const {aba,linha,n,data,isencao,nota}=x, gato=aba==='GATOS DISPONÍVEIS', c=gato?1:2;
      exigir(gato || aba==='CÃES','Aba inválida.');
      cab(aba,c,gato?'GATO':'NOME/PORTE');cab(aba,c+1,'DISPONIBILIDADE');
      const a=abas[aba][linha-1],t=tri[x.tri-1];
      exigir(n>0 && t && Number(t[0])===n && tri.filter(r=>Number(r[0])===n).length===1,'Formulário inválido ou duplicado.');
      const primeira=!vistos.has(n);
      exigir(a && linha>1 && linha<=abas[aba].findIndex(r=>r.some(v=>/^adotados$/i.test(v.trim()))) && !vistos.has(aba+linha),'Animal fora da lista ativa.');
      const nome=a[c-1].trim();
      exigir(nome && !/^\d+\s*\//.test(nome) && !/adotad|indispon/i.test(a[c]),'Confira a disponibilidade e o número no nome do animal.');
      exigir(!pos.some(r=>Number(r[0])===n),'O formulário já consta em pós-adoção.');
      exigir(!/finalizado|encerrado|reprovado|adotado/i.test(t[7]),'Triagem encerrada.');
      exigir(/^\d{4}-\d\d-\d\d$/.test(data) && ['Sim','Não',''].includes(isencao),'Confira a data e a isenção.');
      vistos.add(n);vistos.add(aba+linha);
      ranges.push("'"+T+"'!H"+x.tri,"'"+aba+"'!"+coluna_(c+1)+linha);
      if(primeira)gravar(T,x.tri,8,'FINALIZADO');gravar(aba,linha,c+1,'ADOTADO');
      if(nota){ranges.push("'"+T+"'!J"+x.tri);gravar(T,x.tri,10,[t[9],nota].filter(Boolean).join('\n'))}
      const row=inicio+i+1;
      [String(n),nome,'',gato?a[10]:a[5],data.split('-').reverse().join('/'),t[2],t[4]].forEach((v,j)=>gravar(P,row,j+1,v));
      gravar(P,row,22,isencao);
    }
    const originais=Sheets.Spreadsheets.Values.batchGet(p.id,{ranges,valueRenderOption:'FORMULA'}).valueRanges;
    exigir(originais.length===ranges.length && originais.every(r=>!String(r.values?.[0]?.[0]??'').startsWith('=')),'Uma célula contém fórmula e foi preservada.');
    requests.push(...visibilidade_(p.ids.get(T),[...new Set(itens.map(x=>x.tri))],true));
    if(!simulado)Sheets.Spreadsheets.batchUpdate({requests},p.id);
    return {ok:true,total:itens.length,simulado};
  } finally {lock.releaseLock()}
}
