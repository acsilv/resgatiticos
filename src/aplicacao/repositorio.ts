import type { Cadastro } from "@/dominio/modelos";

export interface Sessao {
  id: string;
  perfil: "coordination" | "volunteer";
}
export interface Leitura {
  dados: Cadastro;
  revisao: number;
  sessao?: Sessao;
  resumo?: { dias?: ReturnType<typeof import('../dominio/indicadores').adocoesDiarias>; geral?: {key:string;count:number;gatos:number;caes:number;semEspecie:number}[]; totalAdotados: number; adocoesMes: number; gatosMes: number; caesMes: number; semEspecieMes?: number; triagensAbertas: number; acompanhamentosPendentes: number };
  versaoPlanilha?: string;
  escritaAnimais?: boolean;
  somenteLeitura?: boolean;
}
export interface RepositorioCadastro {
  carregar(): Promise<Leitura>;
  salvar(dados: Cadastro, revisao: number, versaoPlanilha?: string): Promise<Leitura>;
}
export class ConflitoDeEdicao extends Error {}
