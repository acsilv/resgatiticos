const url = import.meta.env.VITE_SUPABASE_URL;
const chavePublica = import.meta.env.VITE_SUPABASE_CHAVE_PUBLICA;
const chaveSessao = "resgatiticos-sessao";

interface Sessao {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  expires_in?: number;
}

export function sessaoAtual(): Sessao | null {
  try {
    return JSON.parse(localStorage.getItem(chaveSessao) || "null");
  } catch {
    return null;
  }
}

async function requisitarAuth(caminho: string, corpo: object) {
  if (!url || !chavePublica) throw new Error("Configure o acesso ao Supabase antes de entrar.");
  const resposta = await fetch(url + "/auth/v1/" + caminho, {
    method: "POST",
    headers: { apikey: chavePublica, "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  const resultado = await resposta.json();
  if (!resposta.ok)
    throw new Error(
      resultado.msg ||
        resultado.error_description ||
        resultado.message ||
        "Falha na autenticação.",
    );
  return resultado;
}

function salvarSessao(resultado: Sessao) {
  const sessao = {
    ...resultado,
    expires_at: Math.floor(Date.now() / 1000) + (resultado.expires_in ?? 3600),
  };
  localStorage.setItem(chaveSessao, JSON.stringify(sessao));
}

export async function entrar(email: string, senha: string) {
  const resultado = await requisitarAuth("token?grant_type=password", {
    email,
    password: senha,
  });
  salvarSessao(resultado);
}

export function sair() {
  localStorage.removeItem(chaveSessao);
  window.location.reload();
}

export async function tokenAtual() {
  const sessao = sessaoAtual();
  if (!sessao) return null;
  if ((sessao.expires_at ?? 0) > Date.now() / 1000 + 60)
    return sessao.access_token;
  try {
    const resultado = await requisitarAuth("token?grant_type=refresh_token", {
      refresh_token: sessao.refresh_token,
    });
    salvarSessao(resultado);
    return resultado.access_token as string;
  } catch {
    localStorage.removeItem(chaveSessao);
    return null;
  }
}

export async function requisicaoAutorizada(
  caminho: string,
  init: RequestInit = {},
) {
  const token = await tokenAtual();
  if (!token) throw new Error("Entre com sua conta Supabase.");
  const cabecalhos = new Headers(init.headers);
  cabecalhos.set("Authorization", "Bearer " + token);
  return fetch(caminho, { ...init, headers: cabecalhos });
}

const fotos = new Map<string, Promise<string>>();
export function fotoPrivada(caminho: string) {
  if (!fotos.has(caminho))
    fotos.set(
      caminho,
      requisicaoAutorizada(caminho).then(async (resposta) => {
        if (!resposta.ok) throw new Error("Foto indisponível.");
        return URL.createObjectURL(await resposta.blob());
      }),
    );
  return fotos.get(caminho)!;
}
