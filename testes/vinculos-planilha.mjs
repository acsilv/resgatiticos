import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { build } from "esbuild";

const bundle = await build({ entryPoints: ["nuvem/vinculos-planilha.ts"], bundle: true, platform: "node", format: "esm", write: false });
const { aplicarVinculos, atenderVinculos, lerVinculos } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`);
const banco = new DatabaseSync(":memory:");
banco.exec(await readFile("migrations/0011_vinculos_planilha.sql", "utf8"));
banco.exec("CREATE TABLE auditoria(autor,ip,acao,entidade,registro,campos,resultado,sessao UNIQUE);");
const d1 = { prepare: (sql) => ({ bind: (...args) => ({
  first: async () => banco.prepare(sql).get(...args),
  run: async () => ({ meta: { changes: Number(banco.prepare(sql).run(...args).changes) } }),
}) }) };
const ambiente = { BANCO: d1, SHEETS_MODE: "read-only", SHEETS_BRIDGE_URL: "https://example.invalid/exec", SHEETS_SHARED_SECRET: crypto.randomUUID() };
const aba = "GATOS DISPONÍVEIS";
const cabecalho = Array(13).fill("");
cabecalho[0] = "GATO";
cabecalho[8] = "RESPONSÁVEL";
cabecalho[12] = "RESPONSÁVEL ATUALIZADO";
const linha = Array(13).fill("");
linha[0] = "TESTE LUA";
linha[8] = "Casa anterior";
linha[12] = "Casa atual";
const leitura = { abas: { [aba]: [cabecalho, linha] }, revisao: "rev" };
const fetchAnterior = globalThis.fetch;
globalThis.fetch = async () => Response.json({ ok: true, ...leitura });
try {
  const chamar = (dados) => atenderVinculos(new Request("https://example.invalid/api/vinculos-planilha", dados ? {
    method: "PUT", body: JSON.stringify(dados),
  } : {}), ambiente, { autor: "coord", ip: null }).catch(erro => { if (erro instanceof Response) return erro; throw erro; });
  const opcoes = await (await chamar()).json();
  assert(opcoes.abas[aba].some(item => item.letra === "M" && item.exemplos[0] === "Casa atual"));
  assert(!opcoes.abas[aba].some(item => item.letra === "A"));
  const vinculo = { id: "larResponsavel", coluna: 13, cabecalho: "RESPONSÁVEL ATUALIZADO", revisao: 0 };
  assert.equal((await chamar({ ...vinculo, cabecalho: "CABEÇALHO ANTIGO" })).status, 409);
  assert.equal((await chamar({ ...vinculo, coluna: 1, cabecalho: "GATO" })).status, 409);
  assert.equal((await chamar(vinculo)).status, 200);
  const salvo = await lerVinculos(d1, ambiente.SHEETS_BRIDGE_URL);
  assert.equal(aplicarVinculos(leitura, salvo).abas[aba][1][8], "Casa atual");
  assert.equal(leitura.abas[aba][1][8], "Casa anterior");
  assert.equal((await chamar(vinculo)).status, 409);
  cabecalho[12] = "OUTRO CABEÇALHO";
  assert.equal(aplicarVinculos(leitura, salvo).abas[aba][1][8], "");
  assert.equal((await chamar({ ...vinculo, coluna: null, cabecalho: "", revisao: 1 })).status, 200);
  assert.equal(aplicarVinculos(leitura, await lerVinculos(d1, ambiente.SHEETS_BRIDGE_URL)).abas[aba][1][8], "Casa anterior");
  assert.equal(banco.prepare("SELECT count(*) AS total FROM auditoria").get().total, 2);
} finally {
  globalThis.fetch = fetchAnterior;
  banco.close();
}
