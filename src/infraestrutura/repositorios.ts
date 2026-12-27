import { z } from "zod";
import { cadastro } from "@/dominio/modelos";
import type { Cadastro } from "@/dominio/modelos";
import { normalizarLares } from "@/dominio/lares";
import { normalizarConquistas } from "@/dominio/gamificacao";
import { criarAvisosDePrazo } from "@/dominio/notificacoes";
import { completarCodigosFormulario } from "@/dominio/codigoFormulario";
import {
  ConflitoDeEdicao,
  type RepositorioCadastro,
} from "@/aplicacao/repositorio";
import { criarExemplo } from "./exemplo";
import { completarRespostasExemplo } from "./respostasExemplo";
import { requisicaoAutorizada } from "./autenticacao";

// Nova versão dos exemplos; a versão anterior fica guardada como cópia local.
const chave = "resgaticos-demo-v3";
function completarAcessosDemo(dados: Cadastro): Cadastro {
  return { ...dados, volunteers: dados.volunteers.map((v) => ({
    ...v,
    permissoes: v.permissoes ?? (v.id === "v2" ? ["animais"] : v.id === "v3" ? ["triagens"] : v.id === "v4" ? ["acompanhamentos"] : []),
  })) };
}
export const repositorioLocal: RepositorioCadastro = {
  async carregar() {
    const salvo = localStorage.getItem(chave);
    if (!salvo) {
      const dados = criarAvisosDePrazo(completarCodigosFormulario(completarAcessosDemo(normalizarConquistas(criarExemplo()))));
      localStorage.setItem(chave, JSON.stringify(dados));
      return { dados, revisao: 0 };
    }
    try {
      const dados = criarAvisosDePrazo(completarRespostasExemplo(completarCodigosFormulario(completarAcessosDemo(normalizarConquistas(normalizarLares(cadastro.parse(JSON.parse(salvo))))))));
      if (JSON.stringify(dados) !== salvo) localStorage.setItem(chave, JSON.stringify(dados));
      return { dados, revisao: 0 };
    } catch {
      throw new Error(
        "Não foi possível ler o cadastro deste navegador. Os dados originais foram preservados.",
      );
    }
  },
  async salvar(dados) {
    localStorage.setItem(chave, JSON.stringify(dados));
    return { dados, revisao: 0 };
  },
};
const leituraServidor = z.object({
  dados: cadastro,
  revisao: z.number().int(),
  versaoPlanilha: z.string().optional(),
  escritaAnimais: z.boolean().optional(),
  somenteLeitura: z.boolean().optional(),
  resumo: z.object({ dias:z.array(z.object({key:z.string(),count:z.number(),gatos:z.number(),caes:z.number(),semEspecie:z.number()})).optional(), geral:z.array(z.object({key:z.string(),count:z.number(),gatos:z.number(),caes:z.number(),semEspecie:z.number()})).optional(), totalAdotados: z.number(), adocoesMes: z.number(), gatosMes: z.number(), caesMes: z.number(), semEspecieMes: z.number().optional(), triagensAbertas: z.number(), acompanhamentosPendentes: z.number() }).optional(),
  sessao: z.object({
    id: z.string(),
    perfil: z.enum(["coordination", "volunteer"]),
  }),
});
async function lerResposta(resposta: Response) {
  if (resposta.status === 409)
    throw new ConflitoDeEdicao(
      "Outra pessoa atualizou o cadastro. Confira os dados e tente novamente.",
    );
  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => ({}));
    throw new Error(corpo.erro ?? "Não foi possível acessar o cadastro.");
  }
  return resposta.json();
}
async function hospedarFoto(imagem: string) {
  if (!/^data:image\/(webp|jpeg);base64,/.test(imagem)) return imagem;
  const foto = await (await fetch(imagem)).blob();
  const resposta = await requisicaoAutorizada("/api/fotos", {
    method: "POST",
    headers: { "Content-Type": foto.type },
    body: foto,
  });
  return z.object({ url: z.string() }).parse(await lerResposta(resposta)).url;
}
export const repositorioCompartilhado: RepositorioCadastro = {
  async carregar() {
    const signal = AbortSignal.timeout(25_000);
    const buscar = () => requisicaoAutorizada("/api/cadastro", { cache: "no-store", signal });
    let resposta = await buscar();
    if (resposta.status >= 500 && !signal.aborted) resposta = await buscar();
    if (resposta.status >= 500)
      throw new Error("Não foi possível atualizar os dados. Tente novamente em instantes.");
    return leituraServidor.parse(await lerResposta(resposta));
  },
  async salvar(cadastroAlterado, revisao, versaoPlanilha) {
    const dados = structuredClone(cadastroAlterado);
    for (const animal of dados.pets)
      animal.image = await hospedarFoto(animal.image);
    const resposta = await requisicaoAutorizada("/api/cadastro", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "If-Match": String(revisao),
        ...(versaoPlanilha ? { "If-Sheet-Match": versaoPlanilha } : {}),
      },
      body: JSON.stringify(dados),
    });
    return {
      dados,
      ...z
        .object({ revisao: z.number().int() })
        .parse(await lerResposta(resposta)),
    };
  },
};
