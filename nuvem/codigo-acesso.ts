const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function gerarCodigoAcesso() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const codigo = Array.from(bytes, (byte) => alfabeto[byte & 31]).join("");
  return codigo.match(/.{4}/g)!.join("-");
}

export function normalizarCodigoAcesso(codigo: string) {
  return codigo.toUpperCase().replace(/[\s-]/g, "");
}

export async function hashCodigoAcesso(id: string, codigo: string) {
  const entrada = new TextEncoder().encode(`${id}:${normalizarCodigoAcesso(codigo)}`);
  const digest = await crypto.subtle.digest("SHA-256", entrada);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function codigoIgual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}

export function validadeCodigoAcesso() {
  return new Date(Date.now() + 7 * 86400000).toISOString();
}
