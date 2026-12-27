import { novoEvento, type Acesso } from "../src/dominio/auditoria";
import { inserirEvento, type Origem } from "./auditoria";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import type { Ambiente } from "./ambiente";
import { lerPermissoes } from "../src/dominio/permissoes";
import { atividades } from "../src/dominio/permissoes";
import { falhar } from "./http";
const membro = z.object({
  email: z.email(),
  id: z.string().min(1),
  nome: z.string().min(1),
  perfil: z.enum(["coordination", "volunteer"]),
  permissoes: z.array(z.enum(atividades)).optional(),
});
const chaves = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
export async function identificar(
  requisicao: Request,
  ambiente: Ambiente,
  origem: Origem,
) {
  if (ambiente.SUPABASE_URL && ambiente.SUPABASE_CHAVE_PUBLICA) {
    const token = requisicao.headers
      .get("Authorization")
      ?.match(/^Bearer (.+)$/)?.[1];
    if (!token) falhar(401, "Entre com sua conta Supabase.");
    const resposta = await fetch(ambiente.SUPABASE_URL + "/auth/v1/user", {
      headers: {
        apikey: ambiente.SUPABASE_CHAVE_PUBLICA,
        Authorization: "Bearer " + token,
      },
    });
    if (!resposta.ok) falhar(401, "Sessão inválida.");
    const identidade = z
      .object({ id: z.string(), email: z.email() })
      .parse(await resposta.json());
    const equipe = (
      await ambiente.BANCO.prepare(
        "SELECT * FROM membros ORDER BY rowid",
      ).all<Acesso>()
    ).results;
    const usuario = equipe.find(
      (m) => m.email.toLowerCase() === identidade.email.toLowerCase(),
    );
    origem.autor = usuario?.id ?? identidade.id;
    if (!usuario?.ativo) falhar(403, "Acesso não autorizado ou revogado.");
    if (usuario.primeiro_acesso) await ambiente.BANCO.prepare("UPDATE membros SET primeiro_acesso=0 WHERE id=?").bind(usuario.id).run();
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(token),
    );
    const sessao = Array.from(new Uint8Array(bytes), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    await inserirEvento(
      ambiente.BANCO,
      origem,
      novoEvento("Iniciou sessão", "Acesso", usuario.id),
      "Sucesso",
      sessao,
    ).run();
    return {
      usuario,
      voluntarios: equipe.map((m) => ({
        id: m.id,
        ativo: Boolean(m.ativo),
        name: m.nome,
        role: m.perfil === "coordination" ? "Coordenação" : "Voluntário",
        initials: m.nome
          .split(/\s+/)
          .slice(0, 2)
          .map((n) => n[0])
          .join("")
          .toUpperCase(),
        color: "#d4c4f2",
        permissoes: lerPermissoes(m.permissoes),
      })),
    };
  }
  const emissor = ambiente.EMISSOR_ACCESS;
  if (
    !emissor ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(emissor) ||
    !ambiente.AUDIENCIA_ACCESS
  )
    falhar(503, "Configure o Cloudflare Access e a equipe do painel.");
  const token = requisicao.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) falhar(401, "Entre pelo Cloudflare Access.");

  const chave =
    chaves.get(emissor) ??
    createRemoteJWKSet(new URL("/cdn-cgi/access/certs", emissor));
  chaves.set(emissor, chave);
  const { payload } = await jwtVerify(token, chave, {
    issuer: emissor,
    audience: ambiente.AUDIENCIA_ACCESS,
    algorithms: ["RS256"],
  }).catch(() => falhar(401, "Sessão inválida."));
  const banco = ambiente.BANCO;
  if (!(await banco.prepare("SELECT id FROM membros LIMIT 1").first())) {
    if (!ambiente.EQUIPE) falhar(503, "Configure a equipe inicial.");
    const inicial = z.array(membro).min(1).parse(JSON.parse(ambiente.EQUIPE));
    await banco.batch(
      inicial.map((m) =>
        banco
          .prepare(
            "INSERT OR IGNORE INTO membros(id,nome,email,perfil,permissoes) VALUES(?,?,?,?,?)",
          )
          .bind(m.id, m.nome, m.email.toLowerCase(), m.perfil, JSON.stringify(m.permissoes ?? [])),
      ),
    );
  }
  const equipe = (
    await banco.prepare("SELECT * FROM membros ORDER BY rowid").all<Acesso>()
  ).results;
  const usuario = equipe.find(
    (m) => m.email.toLowerCase() === String(payload.email).toLowerCase(),
  );
  origem.autor =
    usuario?.id ?? String(payload.email ?? "Identidade sem acesso");
  if (!usuario?.ativo) falhar(403, "Acesso não autorizado ou revogado.");
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  const sessao = Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  await inserirEvento(
    banco,
    origem,
    novoEvento("Iniciou sessão", "Acesso", usuario.id),
    "Sucesso",
    sessao,
  ).run();
  return {
    usuario,
    voluntarios: equipe.map((m) => ({
      id: m.id,
      ativo: Boolean(m.ativo),
      name: m.nome,
      role: m.perfil === "coordination" ? "Coordenação" : "Voluntário",
      initials: m.nome
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase(),
      color: "#d4c4f2",
      permissoes: lerPermissoes(m.permissoes),
    })),
  };
}
