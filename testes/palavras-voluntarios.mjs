import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { build } from "esbuild";

const bundle = await build({ entryPoints: ["nuvem/palavras-voluntarios.ts"], bundle: true, platform: "node", format: "esm", write: false });
const { atenderPalavrasVoluntarios, lerPalavrasVoluntarios, reconhecerVoluntario } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`);
const banco = new DatabaseSync(":memory:");
banco.exec("CREATE TABLE membros(id TEXT PRIMARY KEY); INSERT INTO membros VALUES('v1'), ('v2'); CREATE TABLE auditoria(autor,ip,acao,entidade,registro,campos,resultado,sessao UNIQUE);");
banco.exec(await readFile("migrations/0012_palavras_voluntarios.sql", "utf8"));
banco.exec("INSERT INTO palavras_voluntarios VALUES ('v1','IRI');");
banco.exec(await readFile("migrations/0013_variantes_voluntarios.sql", "utf8"));
const d1 = {
  prepare: sql => ({
    all: async () => ({ results: banco.prepare(sql).all() }),
    bind: (...args) => ({ first: async () => banco.prepare(sql).get(...args), run: () => banco.prepare(sql).run(...args) }),
  }),
  batch: async comandos => {
    banco.exec("BEGIN");
    try {
      const resultados = comandos.map(comando => comando.run());
      banco.exec("COMMIT");
      return resultados;
    } catch (erro) {
      banco.exec("ROLLBACK");
      throw erro;
    }
  },
};

async function salvar(id, palavras) {
  try {
    return await atenderPalavrasVoluntarios(new Request("https://example.invalid/api/palavras-voluntarios", {
      method: "PUT", body: JSON.stringify({ id, palavras }),
    }), d1, { autor: "coord", ip: null });
  } catch (erro) {
    if (erro instanceof Response) return erro;
    throw erro;
  }
}

try {
  assert.deepEqual((await lerPalavrasVoluntarios(d1)).get("v1"), ["IRI"]);
  assert.equal((await salvar("v1", ["íri", "IRI", "Íris"])).status, 200);
  assert.deepEqual((await lerPalavrasVoluntarios(d1)).get("v1"), ["IRI", "IRIS"]);
  assert.equal((await salvar("v2", ["Iris"])).status, 409);
  assert.equal((await salvar("ausente", ["VOL"])).status, 404);
  assert.equal((await salvar("v2", ["Ana"])).status, 200);
  const reconhecer = reconhecerVoluntario(await lerPalavrasVoluntarios(d1));
  assert.equal(reconhecer("Triado por Iri."), "v1");
  assert.equal(reconhecer("Íris"), "v1");
  assert.equal(reconhecer("IRI / ÍRIS"), "v1");
  assert.equal(reconhecer("ÍRIO"), undefined);
  assert.equal(reconhecer("IRI / ANA"), undefined);
  assert.equal((await salvar("v1", [])).status, 200);
  assert.equal((await lerPalavrasVoluntarios(d1)).has("v1"), false);
  assert.equal(banco.prepare("SELECT count(*) AS total FROM auditoria").get().total, 3);
} finally {
  banco.close();
}
