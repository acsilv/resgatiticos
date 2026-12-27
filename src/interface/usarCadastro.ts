import { useCallback, useEffect, useRef, useState } from "react";
import type { Cadastro } from "@/dominio/modelos";
import { ConflitoDeEdicao, type Leitura } from "@/aplicacao/repositorio";
import { criarExemplo } from "@/infraestrutura/exemplo";
import {
  repositorioLocal,
  repositorioCompartilhado,
} from "@/infraestrutura/repositorios";

const compartilhado = import.meta.env.MODE === "nuvem";
const repositorio = compartilhado ? repositorioCompartilhado : repositorioLocal;
export function usarCadastro() {
  const [leitura, definirLeitura] = useState<Leitura>(() => ({
    dados: criarExemplo(),
    revisao: 0,
  }));
  const [ocupado, definirOcupado] = useState(true);
  const [falha, definirFalha] = useState("");
  const salvando = useRef(false);
  const atualizacao = useRef<Promise<void> | null>(null);
  const versaoAtualizacao = useRef(0);
  const recarregar = useCallback(async () => {
    if (salvando.current) return;
    if (!atualizacao.current) {
      const versao = versaoAtualizacao.current;
      atualizacao.current = repositorio.carregar()
        .then((dados) => { if (versao === versaoAtualizacao.current) definirLeitura(dados); })
        .finally(() => { atualizacao.current = null; });
    }
    return atualizacao.current;
  }, []);
  useEffect(() => {
    let ativo = true;
    repositorio
      .carregar()
      .then((dados) => {
        if (ativo) {
          definirLeitura(dados);
          definirOcupado(false);
        }
      })
      .catch((erro) => {
        if (ativo) definirFalha(erro.message);
      });
    return () => {
      ativo = false;
    };
  }, []);
  async function salvar(dados: Cadastro) {
    if (salvando.current) throw new Error("Aguarde o salvamento em andamento.");
    salvando.current = true;
    versaoAtualizacao.current++;
    try {
      const proxima = await repositorio.salvar(dados, leitura.revisao, leitura.versaoPlanilha);
      definirLeitura(compartilhado ? await repositorio.carregar() : { ...leitura, ...proxima });
    } catch (erro) {
      if (erro instanceof ConflitoDeEdicao)
        definirLeitura(await repositorio.carregar());
      throw erro;
    } finally {
      salvando.current = false;
    }
  }
  return {
    recarregar,
    data: leitura.dados,
    salvar,
    compartilhado,
    escritaAnimais: leitura.escritaAnimais,
    versaoPlanilha: leitura.versaoPlanilha,
    somenteLeitura: leitura.somenteLeitura ?? false,
    ocupado,
    falha,
    perfilServidor: leitura.sessao?.perfil,
    idServidor: leitura.sessao?.id,
    resumoServidor: leitura.resumo,
  };
}
