// Cole este arquivo em Extensões > Apps Script da planilha operacional.
// Propriedade de script obrigatória: PAINEL_SHARED_SECRET (valor aleatório longo).
// Defina PAINEL_PLANILHA_ID nas propriedades do script.
const ABAS = Object.freeze({
  ' FORMS | RESGATITICOS': 55,
  'TRIAGENS': 12,
  'REPROVADOS': 7,
  'PÓS-ADOÇÃO': 29,
  'GATOS DISPONÍVEIS': 14,
  'CÃES': 14,
  'CÃES - 2': 9,
  'ADOÇÕES': 13,
  'LARES TEMPORÁRIOS': 9,
});
const COLUNA_CHAVE = Object.freeze({
  ' FORMS | RESGATITICOS': 2,
  'TRIAGENS': 1,
  'REPROVADOS': 1,
  'PÓS-ADOÇÃO': 1,
  'GATOS DISPONÍVEIS': 1,
  'CÃES': 2,
  'CÃES - 2': 1,
  'ADOÇÕES': 1,
  'LARES TEMPORÁRIOS': 1,
});
const ABAS_OFICIAIS = Object.freeze({
  ' FORMS | RESGATITICOS': 54,
  'TRIAGENS': 11,
  'REPROVADOS': 7,
  'PÓS-ADOÇÃO': 22,
  'GATOS DISPONÍVEIS': 12,
  'CÃES': 11,
});

function oficialSomenteLeitura_() {
  return PropertiesService.getScriptProperties().getProperty('PAINEL_PERFIL') === 'oficial-leitura';
}

function resposta_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}

function hex_(bytes) {
  return bytes.map(b => (b & 255).toString(16).padStart(2, '0')).join('');
}

function assinatura_(texto, segredo) {
  return hex_(Utilities.computeHmacSha256Signature(texto, segredo));
}

function conferir_(pedido) {
  const segredo = PropertiesService.getScriptProperties().getProperty('PAINEL_SHARED_SECRET');
  if (!segredo || segredo.length < 40) throw new Error('Segredo de integração não configurado.');
  if (!/^\d+$/.test(String(pedido.timestamp)) || Math.abs(Date.now() - Number(pedido.timestamp)) > 300000)
    throw new Error('Requisição expirada.');
  if (!/^[a-f0-9-]{20,64}$/.test(String(pedido.nonce))) throw new Error('Identificador inválido.');
  if (!['read', 'patch', 'status'].includes(pedido.action) || typeof pedido.payloadJson !== 'string')
    throw new Error('Operação inválida.');
  const texto = `${pedido.timestamp}.${pedido.nonce}.${pedido.action}.${pedido.payloadJson}`;
  const esperado = assinatura_(texto, segredo), recebido = String(pedido.signature || '');
  if (recebido.length !== esperado.length || !/^[a-f0-9]+$/.test(recebido)) throw new Error('Assinatura inválida.');
  let diferenca = 0;
  for (let i = 0; i < esperado.length; i++) diferenca |= esperado.charCodeAt(i) ^ recebido.charCodeAt(i);
  if (diferenca) throw new Error('Assinatura inválida.');
  const cache = CacheService.getScriptCache(), chave = `painel:${pedido.nonce}`;
  if (cache.get(chave)) throw new Error('Requisição repetida.');
  cache.put(chave, '1', 600);
  return JSON.parse(pedido.payloadJson);
}

function ler_(planilha) {
  const abas = {};
  const oficial = oficialSomenteLeitura_();
  const limites = oficial ? ABAS_OFICIAIS : ABAS;
  Object.keys(limites).forEach(nome => {
    const aba = planilha.getSheetByName(nome);
    if (!aba) throw new Error(`Aba ausente: ${nome}`);
    let largura = limites[nome];
    if (oficial) {
      const limiteColunas = Math.min(aba.getLastColumn(), 80);
      const titulos = limiteColunas ? aba.getRange(1, 1, 1, limiteColunas).getDisplayValues()[0] : [];
      while (titulos.length && !titulos[titulos.length - 1].trim()) titulos.pop();
      largura = Math.max(largura, titulos.length);
    }
    const ultima = Math.min(aba.getLastRow(), 5000);
    let altura = ultima;
    if (ultima) {
      const chaves = aba.getRange(1, COLUNA_CHAVE[nome], ultima, 1).getDisplayValues();
      while (altura > 1 && !String(chaves[altura - 1][0]).trim()) altura--;
    }
    abas[nome] = altura ? aba.getRange(1, 1, altura, largura).getDisplayValues() : [];
  });
  const json = JSON.stringify(abas);
  const revisao = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, json));
  return { abas, revisao };
}

function aplicar_(planilha, payload) {
  if (!Array.isArray(payload.updates) || payload.updates.length > 100)
    throw new Error('Lote inválido.');
  const atual = ler_(planilha);
  if (payload.expectedRevision !== atual.revisao) throw new Error('A planilha mudou. Recarregue o painel.');
  const entradas = payload.updates.map(item => {
    const limite = ABAS[item.sheet], aba = planilha.getSheetByName(item.sheet);
    if (!limite || !aba || !Number.isInteger(item.row) || item.row < 2 || item.row > 5000 ||
        !Number.isInteger(item.col) || item.col < 1 || item.col > limite ||
        !['string', 'number', 'boolean'].includes(typeof item.value) ||
        (typeof item.value === 'string' && item.value.startsWith('=')))
      throw new Error('Célula inválida.');
    const celula = aba.getRange(item.row, item.col);
    if (celula.getFormula()) throw new Error(`A célula ${item.sheet}!${item.row}:${item.col} contém fórmula.`);
    return { celula, value: item.value };
  });
  entradas.forEach(item => item.celula.setValue(item.value));
  SpreadsheetApp.flush();
  return { ok: true, revisao: ler_(planilha).revisao };
}

function doPost(e) {
  try {
    const pedido = JSON.parse(e.postData.contents);
    const payload = conferir_(pedido);
    const idConfigurado = PropertiesService.getScriptProperties().getProperty('PAINEL_PLANILHA_ID');
    if (!idConfigurado) throw new Error('Informe o ID da planilha oficial.');
    const planilha = SpreadsheetApp.openById(idConfigurado);
    if (pedido.action === 'status') return resposta_({ ok: true, title: planilha.getName() });
    if (pedido.action === 'read') return resposta_({ ok: true, ...ler_(planilha) });
    if (oficialSomenteLeitura_()) throw new Error('Planilha oficial configurada somente para leitura.');
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) throw new Error('Planilha ocupada.');
    try { return resposta_(aplicar_(planilha, payload)); }
    finally { lock.releaseLock(); }
  } catch (erro) {
    return resposta_({ ok: false, error: String(erro && erro.message || erro) });
  }
}
