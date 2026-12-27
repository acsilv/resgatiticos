export type VinculoColuna = { coluna: number; cabecalho: string };

export type EditorDeVinculos = {
  revisao: number;
  campos: Array<{ id: string; nome: string; grupo: string; aba: string; padrao: number; salvo?: VinculoColuna; valido: boolean }>;
  abas: Record<string, Array<{ coluna: number; titulo: string; letra: string; exemplos: string[] }>>;
};
