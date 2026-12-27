import type { Ambiente } from "./ambiente";

export type AlteracaoCelula = { sheet: string; row: number; col: number; value: string | number | boolean };
export type LeituraAbas = { abas: Record<string, string[][]>; revisao: string; arquivadas?: number[] };

export function integracaoAtiva(ambiente: Ambiente) {
  return ["enabled", "read-only"].includes(ambiente.SHEETS_MODE ?? "") &&
    Boolean(ambiente.SHEETS_BRIDGE_URL && ambiente.SHEETS_SHARED_SECRET);
}

async function assinar(texto: string, segredo: string) {
  const bytes = new TextEncoder();
  const chave = await crypto.subtle.importKey("raw", bytes.encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const assinatura = new Uint8Array(await crypto.subtle.sign("HMAC", chave, bytes.encode(texto)));
  return Array.from(assinatura, b => b.toString(16).padStart(2, "0")).join("");
}

async function chamar<T>(ambiente: Ambiente, action: "read" | "patch" | "status" | "animal" | "validarAnimal" | "adotar" | "validarAdocao" | "statusTriagem", payload: unknown): Promise<T> {
  if (!integracaoAtiva(ambiente)) throw new Error("Integração com Google Sheets não configurada.");
  // Apps Script calcula HMAC de strings com caracteres não ASCII de forma diferente
  // do Web Crypto. Escapes JSON mantêm a assinatura estável sem alterar os dados.
  const timestamp = Date.now(), nonce = crypto.randomUUID(), payloadJson = JSON.stringify(payload)
    .replace(/[^\x00-\x7F]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);
  const signature = await assinar(`${timestamp}.${nonce}.${action}.${payloadJson}`, ambiente.SHEETS_SHARED_SECRET!);
  const animal = ["adotar","validarAdocao","validarAnimal","animal","statusTriagem"].includes(action);
  const destino = animal ? ambiente.ANIMAIS_PONTE_URL : ambiente.SHEETS_BRIDGE_URL;
  if (!destino || animal && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(destino))
    throw new Error("Ponte desatualizada.");
  const resposta = await fetch(destino, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ timestamp, nonce, action, payloadJson, signature }),
    redirect: "follow",
  });
  if (!resposta.ok) throw new Error(`Google Sheets indisponível (${resposta.status}).`);
  const dados = await resposta.json<{ ok: boolean; error?: string }>();
  if (!dados.ok) throw new Error(dados.error || "Google Sheets recusou a operação.");
  return dados as T;
}

export async function lerAbas(ambiente: Ambiente) {
  const dados = await chamar<LeituraAbas & { ok: true }>(ambiente, "read", {});
  return { abas: dados.abas, revisao: dados.revisao, arquivadas: dados.arquivadas };
}

export async function enviarStatus(ambiente:Ambiente, pedido:{revision:string;n:number;row:number;anterior:string;status:string;simular:boolean}) {
  const resposta=await chamar<{n:number;row:number;status:string;gravado:boolean}>(ambiente,"statusTriagem",pedido);
  if (resposta.n!==pedido.n || resposta.row!==pedido.row || resposta.status!==pedido.status || resposta.gravado!==!pedido.simular)
    throw Error("Gravação não confirmada.");
}


export async function gravarCelulas(ambiente: Ambiente, expectedRevision: string, updates: AlteracaoCelula[]) {
  if (ambiente.SHEETS_MODE === "read-only") throw new Error("Planilha configurada somente para leitura.");
  if (!updates.length) return;
  if (updates.length > 100) throw new Error("Alteração grande demais para uma gravação. Salve em partes.");
  await chamar<{ ok: true; revisao: string }>(ambiente, "patch", { expectedRevision, updates });
}

export async function testarAcesso(ambiente: Ambiente) {
  return chamar<{ ok: true; title: string }>(ambiente, "status", {});
}
export async function escreverAnimal(ambiente: Ambiente, payload: unknown, simular = false) {
  const resposta = await chamar<{row?: number; simulado?: boolean}>(ambiente, simular ? "validarAnimal" : "animal", payload);
  if (simular && !resposta.simulado) throw new Error("Ponte desatualizada.");
  if (!resposta.row) throw new Error("Escrita não confirmada.");
  return resposta.row;
}
export async function enviarAdocoes(ambiente: Ambiente, revision: string, itens: unknown[], validar: boolean) {
  const resultado = await chamar<{total:number;simulado:boolean}>(ambiente, validar ? "validarAdocao" : "adotar", {revision,itens});
  if (resultado.total !== itens.length || resultado.simulado !== validar) throw Error("Resposta inesperada");
}
