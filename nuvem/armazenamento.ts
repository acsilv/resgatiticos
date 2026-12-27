import type { Ambiente } from "./ambiente";
import { responder } from "./http";

async function fotos(env: Ambiente) {
  const chave = env.SUPABASE_CHAVE_SECRETA;
  if (!chave || !env.SUPABASE_URL) return null;
  const r = await fetch(env.SUPABASE_URL + "/rest/v1/rpc/uso_fotos_resgatiticos", {
    method:"POST", headers:{apikey:chave,"Content-Type":"application/json",
      ...(chave.startsWith("eyJ") ? {Authorization:"Bearer "+chave} : {})},
    body:"{}", signal:AbortSignal.timeout(8000)
  });
  return r.ok ? r.json<number>() : null;
}

export async function armazenamento(env: Ambiente) {
  const medir = async (db?:D1Database) => db ? (await db.prepare("SELECT 1").all()).meta.size_after : null;
  const leituras = await Promise.allSettled([medir(env.BANCO),medir(env.TERMOS_01),medir(env.TERMOS_02),fotos(env)]);
  const uso = leituras.map(r=>r.status==="fulfilled" && Number.isSafeInteger(r.value) ? r.value : null);
  return responder({uso,instante:Date.now()});
}
