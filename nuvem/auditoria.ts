import type { Evento } from "../src/dominio/auditoria";
export interface Origem {
  autor: string;
  ip: string | null;
}
function ipv4Valido(valor: string | null): boolean {
  if (!valor || !/^\d{1,3}(\.\d{1,3}){3}$/.test(valor)) return false;
  return valor.split(".").every((parte) => Number(parte) <= 255);
}
export function ipDaRequisicao(requisicao: Request): string | null {
  const conectado = requisicao.headers.get("CF-Connecting-IP");
  if (ipv4Valido(conectado)) return conectado;
  const mapeado = conectado?.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i)?.[1] ?? null;
  if (ipv4Valido(mapeado)) return mapeado;
  const virtual = requisicao.headers.get("CF-Pseudo-IPv4");
  if (ipv4Valido(virtual)) return virtual;
  return conectado;
}
export function inserirEvento(
  banco: D1Database,
  origem: Origem,
  evento: Evento,
  resultado = "Sucesso",
  sessao: string | null = null,
) {
  return banco
    .prepare(
      "INSERT INTO auditoria(autor,ip,acao,entidade,registro,campos,resultado,sessao) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(sessao) DO NOTHING",
    )
    .bind(
      origem.autor,
      origem.ip,
      evento.acao,
      evento.entidade,
      evento.registro,
      evento.campos,
      resultado,
      sessao,
    );
}
