import type { Ambiente } from "./ambiente";
import { falhar } from "./http";

const balde = "resgatiticos-fotos";

export async function armazenarFoto(
  ambiente: Ambiente,
  chave: string,
  foto: ArrayBuffer,
  formato: "image/webp" | "image/jpeg",
) {
  if (!ambiente.SUPABASE_URL || !ambiente.SUPABASE_CHAVE_SECRETA)
    falhar(503, "Configure a chave privada do Supabase no Worker.");
  const resposta = await fetch(
    `${ambiente.SUPABASE_URL}/storage/v1/object/${balde}/${chave}`,
    {
      method: "POST",
      headers: {
        apikey: ambiente.SUPABASE_CHAVE_SECRETA,
        "Content-Type": formato,
        "x-upsert": "true",
      },
      body: foto,
    },
  );
  if (!resposta.ok) falhar(502, "Falha ao salvar a foto.");
}

export async function lerFoto(ambiente: Ambiente, chave: string) {
  if (!ambiente.SUPABASE_URL || !ambiente.SUPABASE_CHAVE_SECRETA)
    falhar(503, "Configure a chave privada do Supabase no Worker.");
  const resposta = await fetch(
    `${ambiente.SUPABASE_URL}/storage/v1/object/authenticated/${balde}/${chave}`,
    {
      headers: {
        apikey: ambiente.SUPABASE_CHAVE_SECRETA,
      },
    },
  );
  if (resposta.status === 404) return null;
  if (!resposta.ok) falhar(502, "Falha ao ler a foto.");
  return resposta;
}
