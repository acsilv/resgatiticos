import { z } from "zod";
import { novoEvento } from "../src/dominio/auditoria";
import { inserirEvento, type Origem } from "./auditoria";
import { falhar, responder } from "./http";

function normalizarPalavra(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
}

export type PalavrasVoluntarios = ReadonlyMap<string, readonly string[]>;

export function reconhecerVoluntario(palavras: PalavrasVoluntarios) {
  const porPalavra = new Map<string, string>();
  for (const [id, variantes] of palavras) for (const palavra of variantes) porPalavra.set(` ${palavra} `, id);
  return (texto: string) => {
    if (!texto || !porPalavra.size) return undefined;
    const origem = ` ${normalizarPalavra(texto)} `;
    let encontrado: string | undefined;
    for (const [palavra, voluntario] of porPalavra) {
      if (!origem.includes(palavra)) continue;
      if (encontrado && encontrado !== voluntario) return undefined;
      encontrado = voluntario;
    }
    return encontrado;
  };
}

export async function lerPalavrasVoluntarios(banco: D1Database) {
  const { results } = await banco.prepare("SELECT voluntario,palavra FROM variantes_voluntarios ORDER BY voluntario,posicao").all<{ voluntario: string; palavra: string }>();
  const grupos = new Map<string, string[]>();
  for (const { voluntario, palavra } of results) {
    const palavras = grupos.get(voluntario) ?? [];
    palavras.push(palavra);
    grupos.set(voluntario, palavras);
  }
  return grupos;
}

export async function atenderPalavrasVoluntarios(req: Request, banco: D1Database, origem: Origem) {
  if (req.method === "GET") return responder(Object.fromEntries(await lerPalavrasVoluntarios(banco)));
  if (req.method !== "PUT") falhar(405, "Método inválido.");
  const recebido = z.object({ id: z.string().min(1).max(128), palavras: z.array(z.string().trim().max(48)).max(8) })
    .safeParse(await req.json().catch(() => null));
  if (!recebido.success) falhar(422, "Informe uma palavra-chave válida.");
  const { id, palavras: textos } = recebido.data;
  const normalizadas = textos.map(normalizarPalavra);
  if (textos.some(texto => !/^[\p{L}\p{N} _-]+$/u.test(texto)) || normalizadas.some(palavra => palavra.length < 2 || !/[A-Z]/.test(palavra)))
    falhar(422, "Use letras, números, espaços ou hífen, com pelo menos duas posições e uma letra.");
  const palavras = [...new Set(normalizadas)];
  if (!await banco.prepare("SELECT id FROM membros WHERE id=?").bind(id).first()) falhar(404, "Pessoa não encontrada na equipe.");
  try {
    await banco.batch([
      banco.prepare("DELETE FROM variantes_voluntarios WHERE voluntario=?").bind(id),
      ...palavras.map((palavra, i) => banco.prepare("INSERT INTO variantes_voluntarios(palavra,voluntario,posicao) VALUES(?,?,?)").bind(palavra, id, i)),
      palavras.length ? banco.prepare("INSERT INTO palavras_voluntarios(voluntario,palavra) VALUES(?,?) ON CONFLICT(voluntario) DO UPDATE SET palavra=excluded.palavra").bind(id, palavras[0])
        : banco.prepare("DELETE FROM palavras_voluntarios WHERE voluntario=?").bind(id),
      inserirEvento(banco, origem, novoEvento(palavras.length ? "Alterou palavras-chave" : "Removeu palavras-chave", "Voluntário", id)),
    ]);
  } catch (erro) {
    if (String(erro).includes("UNIQUE")) falhar(409, "Esta palavra-chave já está vinculada a outra pessoa.");
    throw erro;
  }
  return responder({ id, palavras });
}
