import { z } from "zod";
import { atividades } from "../src/dominio/permissoes";
import { novoEvento, type Acesso } from "../src/dominio/auditoria";
import { inserirEvento, type Origem } from "./auditoria";
import { falhar, responder } from "./http";
import type { Ambiente } from "./ambiente";
import { gerarCodigoAcesso, hashCodigoAcesso, validadeCodigoAcesso } from "./codigo-acesso";
export async function administrar(
  req: Request,
  ambiente: Ambiente,
  origem: Origem,
) {
  const banco = ambiente.BANCO;
  const url = new URL(req.url);
  if (url.pathname === "/api/equipe") {
    if (req.method === "GET") {
      return responder(
        (await banco.prepare("SELECT id,nome,email,perfil,ativo,permissoes,primeiro_acesso FROM membros ORDER BY nome").all())
          .results,
      );
    }
    const corpo = await req.json().catch(() => null);
    if (req.method === "POST") {
      const dado = z
        .object({
          nome: z.string().trim().min(2).max(100),
          email: z.email().max(254),
          permissoes: z.array(z.enum(atividades)).default([]),
        })
        .safeParse(corpo);
      if (!dado.success) falhar(422, "Informe nome e e-mail válidos.");
      if (!ambiente.SUPABASE_URL || !ambiente.SUPABASE_CHAVE_SECRETA) falhar(503, "Configure o acesso administrativo do Supabase.");
      if (await banco.prepare("SELECT id FROM membros WHERE email=?").bind(dado.data.email.toLowerCase()).first())
        falhar(409, "Este e-mail já tem cadastro.");
      const criacao = await fetch(`${ambiente.SUPABASE_URL}/auth/v1/admin/users`, {
        method: "POST",
        headers: { apikey: ambiente.SUPABASE_CHAVE_SECRETA, Authorization: `Bearer ${ambiente.SUPABASE_CHAVE_SECRETA}`, "Content-Type": "application/json" },
        body: JSON.stringify({ email: dado.data.email.toLowerCase(), email_confirm: true }),
      });
      if (!criacao.ok) falhar(criacao.status === 422 ? 409 : 502, criacao.status === 422 ? "Este e-mail já tem uma conta de autenticação. Contate o suporte." : "Não foi possível preparar o acesso no Supabase.");
      const conta = await criacao.json<{ id: string }>();
      const id = crypto.randomUUID();
      const codigo = gerarCodigoAcesso();
      const hash = await hashCodigoAcesso(id, codigo);
      const expiraEm = validadeCodigoAcesso();
      try {
        await banco.batch([
          banco
            .prepare(
              "INSERT INTO membros(id,nome,email,perfil,permissoes,primeiro_acesso,auth_user_id,codigo_acesso_hash,codigo_acesso_expira) VALUES(?,?,?,'volunteer',?,1,?,?,?)",
            )
            .bind(id, dado.data.nome, dado.data.email.toLowerCase(), JSON.stringify(dado.data.permissoes), conta.id, hash, expiraEm),
          banco.prepare("UPDATE controle SET revisao=revisao+1 WHERE id=1"),
          inserirEvento(
            banco,
            origem,
            novoEvento("Criou acesso", "Voluntário", id),
          ),
        ]);
      } catch (e) {
        if (conta.id) await fetch(`${ambiente.SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(conta.id)}`, {
          method: "DELETE",
          headers: { apikey: ambiente.SUPABASE_CHAVE_SECRETA, Authorization: `Bearer ${ambiente.SUPABASE_CHAVE_SECRETA}` },
        }).catch(() => undefined);
        if (String(e).includes("UNIQUE"))
          falhar(409, "Este e-mail já tem cadastro.");
        throw e;
      }
      return responder({ id, primeiroAcesso: true, codigo, expiraEm });
    }
    if (req.method === "PATCH") {
      const dado = z
        .object({ id: z.string(), ativo: z.boolean().optional(), permissoes: z.array(z.enum(atividades)).optional() })
        .safeParse(corpo);
      if (!dado.success) falhar(422, "Acesso inválido.");
      const { id, ativo } = dado.data;
      const membro = await banco
        .prepare("SELECT * FROM membros WHERE id=?")
        .bind(id)
        .first<Acesso>();
      if (!membro || membro.perfil !== "volunteer")
        falhar(403, "Escolha um voluntário.");
      const novas = dado.data.permissoes ? JSON.stringify(dado.data.permissoes) : membro.permissoes || "[]";
      const proximoAtivo = ativo === undefined ? membro.ativo : Number(ativo);
      if (membro.ativo !== proximoAtivo || (membro.permissoes || "[]") !== novas)
        await banco.batch([
          banco
            .prepare(
              "UPDATE membros SET ativo=?, permissoes=? WHERE id=? AND perfil='volunteer'",
            )
            .bind(proximoAtivo, novas, id),
          banco.prepare("UPDATE controle SET revisao=revisao+1 WHERE id=1"),
          inserirEvento(
            banco,
            origem,
            novoEvento(
              ativo === undefined ? "Alterou permissões" : ativo ? "Reativou acesso" : "Revogou acesso",
              "Voluntário",
              id,
            ),
          ),
        ]);
      return responder({ id });
    }
  }
  if (url.pathname === "/api/equipe/codigo" && req.method === "POST") {
    const dado = z.object({ id: z.string().uuid() }).safeParse(await req.json().catch(() => null));
    if (!dado.success) falhar(422, "Acesso inválido.");
    const membro = await banco.prepare("SELECT id,nome,email,ativo,perfil,primeiro_acesso,auth_user_id FROM membros WHERE id=?").bind(dado.data.id).first<{id:string;nome:string;email:string;ativo:number;perfil:string;primeiro_acesso:number;auth_user_id:string|null}>();
    if (!membro || membro.perfil !== "volunteer" || !membro.ativo || !membro.primeiro_acesso || !membro.auth_user_id) falhar(403, "Este acesso não está aguardando ativação.");
    const codigo = gerarCodigoAcesso();
    const hash = await hashCodigoAcesso(membro.id, codigo);
    const expiraEm = validadeCodigoAcesso();
    await banco.batch([
      banco.prepare("UPDATE membros SET codigo_acesso_hash=?,codigo_acesso_expira=?,codigo_acesso_tentativas=0 WHERE id=? AND primeiro_acesso=1").bind(hash, expiraEm, membro.id),
      inserirEvento(banco, origem, novoEvento("Renovou código de ativação", "Voluntário", membro.id)),
    ]);
    return responder({ codigo, expiraEm, nome: membro.nome, email: membro.email });
  }
  if (url.pathname === "/api/auditoria" && req.method === "GET") {
    const termos: string[] = ["acao NOT IN ('Consultou','Carregou','Marcou como lidas')"],
      valores: (string | number)[] = [];
    const condicao = (sql: string, valor: string | number) => {
      termos.push(sql);
      valores.push(valor);
    };
    for (const nome of ["autor", "acao", "entidade", "registro"]) {
      const v = url.searchParams.get(nome);
      if (v) condicao(nome + " = ?", v);
    }
    for (const nome of ["inicio", "fim"]) {
      const v = url.searchParams.get(nome);
      if (v) {
        if (!z.iso.date().safeParse(v).success) falhar(422, "Data inválida.");
        condicao(
          "date(instante,'-3 hours') " +
            (nome === "inicio" ? ">=" : "<=") +
            " ?",
          v,
        );
      }
    }
    const cursor = Number(url.searchParams.get("antes"));
    if (cursor > 0) condicao("id < ?", cursor);
    const sql =
      "SELECT id,autor,ip,acao,entidade,registro,campos,resultado,instante FROM auditoria " +
      (termos.length ? "WHERE " + termos.join(" AND ") : "") +
      " ORDER BY id DESC LIMIT 100";
    return responder(
      (
        await banco
          .prepare(sql)
          .bind(...valores)
          .all()
      ).results,
    );
  }
  falhar(405, "Método não permitido.");
}
