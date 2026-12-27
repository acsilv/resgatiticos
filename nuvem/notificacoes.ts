import { z } from "zod";
import type { Cadastro } from "../src/dominio/modelos";
import { historicoAvisosDaPessoa, criarAvisosDePrazo } from "../src/dominio/notificacoes";
import { inserirEvento, type Origem } from "./auditoria";
import { novoEvento } from "../src/dominio/auditoria";
import { falhar, responder } from "./http";

export async function sincronizarPrazos(banco: D1Database, cadastro: Cadastro) {
  const atualizado = criarAvisosDePrazo(cadastro);
  const antigos = new Set(cadastro.notifications.map((aviso) => aviso.id));
  const novos = atualizado.notifications.filter((aviso) => !antigos.has(aviso.id));
  if (novos.length) await banco.batch(novos.map((aviso, indice) => banco.prepare(
    "INSERT OR IGNORE INTO registros(colecao,id,ordem,conteudo) VALUES('notifications',?,?,?)",
  ).bind(aviso.id, cadastro.notifications.length + indice, JSON.stringify(aviso))));
  return atualizado;
}

export async function atenderNotificacoes(req: Request, banco: D1Database, cadastro: Cadastro, usuarioId: string, origem: Origem) {
  const dados = await sincronizarPrazos(banco, cadastro);
  if (req.method === "GET")
    return responder(historicoAvisosDaPessoa(dados, usuarioId));
  if (req.method !== "PATCH") falhar(405, "Método não permitido.");
  const corpo = z.object({ ids: z.array(z.string().min(1).max(128)).max(100) }).safeParse(await req.json().catch(() => null));
  if (!corpo.success) falhar(422, "Notificações inválidas.");
  const ids = [...new Set(corpo.data.ids)];
  const avisos = historicoAvisosDaPessoa(dados, usuarioId).filter((aviso) => ids.includes(aviso.id));
  if (avisos.length !== ids.length || avisos.some((aviso) => aviso.destinatario !== usuarioId))
    falhar(403, "Notificação não autorizada.");
  const pendentes = avisos.filter((aviso) => !aviso.read);
  if (pendentes.length) await banco.batch([
    ...pendentes.map((aviso) => banco.prepare("UPDATE registros SET conteudo=? WHERE colecao='notifications' AND id=?")
      .bind(JSON.stringify({ ...aviso, read: true }), aviso.id)),
    inserirEvento(banco, origem, novoEvento("Marcou como lidas", "Notificações", usuarioId, `${pendentes.length} avisos`)),
  ]);
  return responder({ atualizadas: pendentes.length });
}
