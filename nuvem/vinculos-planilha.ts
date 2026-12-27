import { z } from "zod";
import type { Ambiente } from "./ambiente";
import { lerAbas, type LeituraAbas } from "./apps-script";
import { inserirEvento, type Origem } from "./auditoria";
import { falhar, responder } from "./http";
import { novoEvento } from "../src/dominio/auditoria";
import type { VinculoColuna } from "../src/dominio/vinculosPlanilha";

const GATOS = "GATOS DISPONÍVEIS", CAES = "CÃES", TRIAGEM = "TRIAGENS";
const FORM = " FORMS | RESGATITICOS", POS = "PÓS-ADOÇÃO", REPROVADOS = "REPROVADOS";
type Tipo = "texto" | "data" | "telefone" | "simNao";

function campo(id: string, nome: string, grupo: string, aba: string, padrao: number, tipo: Tipo = "texto") {
  return { id, nome, grupo, aba, padrao, tipo };
}

const campos = [
  campo("larResponsavel", "Responsável pelo lar", "lares", GATOS, 9),
  campo("larContato", "Contato do lar do gato", "lares", GATOS, 10, "telefone"),
  campo("caoContato", "Contato do cão", "lares", CAES, 9, "telefone"),
  campo("gatoDisponibilidade", "Disponibilidade do gato", "animais", GATOS, 2),
  campo("gatoEntrada", "Data de entrada do gato", "animais", GATOS, 3, "data"),
  campo("gatoSituacao", "Situação do gato", "animais", GATOS, 4),
  campo("gatoCor", "Cor do gato", "animais", GATOS, 5),
  campo("gatoIdade", "Idade do gato", "animais", GATOS, 6),
  campo("gatoSexo", "Sexo do gato", "animais", GATOS, 7),
  campo("gatoSaude", "Saúde do gato", "animais", GATOS, 8),
  campo("gatoFaixa", "Faixa etária do gato", "animais", GATOS, 11),
  campo("gatoIsencao", "Adoção especial do gato", "animais", GATOS, 12, "simNao"),
  campo("caoDisponibilidade", "Disponibilidade do cão", "animais", CAES, 3),
  campo("caoSituacao", "Situação do cão", "animais", CAES, 4),
  campo("caoCor", "Cor do cão", "animais", CAES, 5),
  campo("caoIdade", "Idade do cão", "animais", CAES, 6),
  campo("caoSexo", "Sexo do cão", "animais", CAES, 7),
  campo("caoSaude", "Saúde do cão", "animais", CAES, 8),
  campo("caoIsencao", "Adoção especial do cão", "animais", CAES, 11, "simNao"),
  campo("triagemNome", "Nome da pessoa adotante", "triagem", TRIAGEM, 3),
  campo("triagemCidade", "Cidade na triagem", "triagem", TRIAGEM, 4),
  campo("triagemTelefone", "Telefone na triagem", "triagem", TRIAGEM, 5, "telefone"),
  campo("triagemTelas", "Telas na triagem", "triagem", TRIAGEM, 6),
  campo("triagemTemGato", "Já tem gato?", "triagem", TRIAGEM, 7),
  campo("triagemStatus", "Status da triagem", "triagem", TRIAGEM, 8),
  campo("triagemResponsavel", "Quem triou", "triagem", TRIAGEM, 9),
  campo("triagemObs", "Observações da triagem", "triagem", TRIAGEM, 10),
  campo("triagemMotivo", "Motivo da triagem", "triagem", TRIAGEM, 11),
  campo("formData", "Data de envio do formulário", "triagem", FORM, 1, "data"),
  campo("formNome", "Nome no formulário", "triagem", FORM, 7),
  campo("formTelefone", "Telefone no formulário", "triagem", FORM, 11, "telefone"),
  campo("formCidade", "Cidade no formulário", "triagem", FORM, 15),
  campo("formEmail", "E-mail no formulário", "triagem", FORM, 47),
  campo("reprovadoHistorico", "Histórico da reprovação", "triagem", REPROVADOS, 7),
  campo("adocaoData", "Data da adoção", "adocoes", POS, 5, "data"),
  campo("adocaoIsencao", "Isenção da taxa", "adocoes", POS, 22, "simNao"),
  campo("posPrimeiraData", "Primeiro controle", "pos-adocao", POS, 10),
  campo("posPrimeiroContato", "Primeiro contato realizado?", "pos-adocao", POS, 11, "simNao"),
  campo("posPrimeiroResponsavel", "Quem realizou o primeiro contato", "pos-adocao", POS, 12),
  campo("posPrimeiraObs", "Observação do primeiro contato", "pos-adocao", POS, 13),
  campo("posSegundaData", "Segundo controle", "pos-adocao", POS, 15),
  campo("posSegundoContato", "Segundo contato realizado?", "pos-adocao", POS, 16, "simNao"),
  campo("posSegundaObs", "Observação do segundo contato", "pos-adocao", POS, 17),
  campo("posTerceiraData", "Terceiro controle", "pos-adocao", POS, 18),
  campo("posTerceiroContato", "Terceiro contato realizado?", "pos-adocao", POS, 19, "simNao"),
  campo("posTerceiraObs", "Observação do terceiro contato", "pos-adocao", POS, 20),
  campo("posQuartaData", "Quarto controle", "pos-adocao", POS, 21),
];

// Colunas que identificam registros ou fazem cruzamentos entre abas.
const protegidas: Record<string, number[]> = {
  [GATOS]: [1], [CAES]: [2], [TRIAGEM]: [1, 2], [FORM]: [2, 3, 4], [REPROVADOS]: [1], [POS]: [1, 2],
};
const porId = new Map(campos.map(item => [item.id, item]));
const entrada = z.object({ id: z.string().max(60), coluna: z.number().int().min(1).max(702).nullable(),
  cabecalho: z.string().max(1000), revisao: z.number().int().nonnegative() });
type Configuracao = { revisao: number; campos: Record<string, VinculoColuna> };

export async function lerVinculos(banco: D1Database, ponte: string): Promise<Configuracao> {
  const linha = await banco.prepare("SELECT revisao, campos FROM vinculos_planilha WHERE ponte = ?").bind(ponte)
    .first<{ revisao: number; campos: string }>();
  return linha ? { revisao: linha.revisao, campos: JSON.parse(linha.campos) } : { revisao: 0, campos: {} };
}

const cabecalhoDa = (aba: string[][] | undefined, coluna: number) => aba?.[0]?.[coluna - 1]?.trim() ?? "";

export function aplicarVinculos(leitura: LeituraAbas, config: Configuracao): LeituraAbas {
  const porAba = new Map<string, Array<{ origem: number; destino: number; vazio: string }>>();
  for (const [id, vinculo] of Object.entries(config.campos)) {
    const definicao = porId.get(id);
    if (!definicao) continue;
    const edicoes = porAba.get(definicao.aba) ?? [];
    const origem = cabecalhoDa(leitura.abas[definicao.aba], vinculo.coluna) === vinculo.cabecalho ? vinculo.coluna - 1 : -1;
    const vazio = origem === -1 && (id === "gatoDisponibilidade" || id === "caoDisponibilidade") ? "INDISPONÍVEL" : "";
    edicoes.push({ origem, destino: definicao.padrao - 1, vazio });
    porAba.set(definicao.aba, edicoes);
  }
  if (!porAba.size) return leitura;
  const abas = { ...leitura.abas };
  for (const [aba, edicoes] of porAba) {
    abas[aba] = abas[aba].map(linha => {
      const copia = linha.slice();
      for (const { origem, destino, vazio } of edicoes) copia[destino] = linha[origem] ?? vazio;
      return copia;
    });
  }
  return { abas, revisao: `${leitura.revisao}.${config.revisao}` };
}

function letraDaColuna(numero: number) {
  let letra = "";
  for (let indice = numero; indice > 0; indice = Math.floor((indice - 1) / 26))
    letra = String.fromCharCode(65 + (indice - 1) % 26) + letra;
  return letra;
}

function verificarAmostra(tipo: Tipo, amostras: string[]) {
  if (!amostras.length) return false;
  if (tipo === "texto") return true;
  const validas = amostras.filter(texto => tipo === "data" ? /^(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})/.test(texto) :
    tipo === "telefone" ? /\d{10,13}/.test(texto.replace(/\D/g, "")) : /^(sim|n[aã]o|true|false)$/i.test(texto));
  return validas.length >= Math.ceil(amostras.length * .7);
}

function amostrar(aba: string[][], coluna: number) {
  const amostras: string[] = [];
  for (let i = 1; i < aba.length && amostras.length < 12; i++) {
    const valor = aba[i][coluna - 1]?.trim();
    if (valor && !valor.startsWith("#")) amostras.push(valor);
  }
  return amostras;
}

export async function atenderVinculos(req: Request, ambiente: Ambiente, origem: Origem) {
  const banco = ambiente.BANCO, ponte = ambiente.SHEETS_BRIDGE_URL!;
  const [config, leitura] = await Promise.all([lerVinculos(banco, ponte), lerAbas(ambiente)]);
  if (req.method === "GET") {
    const abas = Object.fromEntries(Object.entries(leitura.abas).map(([aba, linhas]) => [aba, (linhas[0] ?? [])
      .map((titulo, i) => ({ coluna: i + 1, titulo: titulo.trim(), letra: letraDaColuna(i + 1), protegida: protegidas[aba]?.includes(i + 1) ?? true }))
      .filter(item => item.titulo && !item.protegida)
      .map(item => ({ ...item, exemplos: amostrar(linhas, item.coluna).slice(0, 3).map(valor => valor.slice(0, 140)) }))]));
    return responder({ revisao: config.revisao, campos: campos.map(item => {
      const salvo = config.campos[item.id];
      return { ...item, salvo, valido: !salvo || cabecalhoDa(leitura.abas[item.aba], salvo.coluna) === salvo.cabecalho };
    }), abas });
  }

  const corpo = entrada.safeParse(await req.json().catch(() => null));
  if (!corpo.success) falhar(422, "Selecione um campo e uma coluna válidos.");
  const { id, coluna, cabecalho, revisao } = corpo.data;
  const definicao = porId.get(id);
  if (!definicao) falhar(422, "Este campo não está disponível para edição.");
  if (config.revisao !== revisao) falhar(409, "Outro vínculo foi alterado. Reabra o editor e confira a configuração.");
  if (coluna !== null) {
    const aba = leitura.abas[definicao.aba];
    if (!aba || coluna === definicao.padrao || protegidas[definicao.aba].includes(coluna) || !cabecalho || cabecalhoDa(aba, coluna) !== cabecalho)
      falhar(409, "A coluna mudou ou é protegida. Abra o editor e confira o cabeçalho.");
    if (!verificarAmostra(definicao.tipo, amostrar(aba, coluna)))
      falhar(422, "Os exemplos da coluna não são compatíveis com este campo. Confira os valores na planilha.");
  }
  const vinculos = { ...config.campos };
  if (coluna === null) delete vinculos[id];
  else vinculos[id] = { coluna, cabecalho };
  const gravar = revisao === 0 ?
    banco.prepare("INSERT OR IGNORE INTO vinculos_planilha (ponte,revisao,campos) VALUES (?,1,?)").bind(ponte, JSON.stringify(vinculos)) :
    banco.prepare("UPDATE vinculos_planilha SET revisao = revisao + 1, campos = ? WHERE ponte = ? AND revisao = ?")
      .bind(JSON.stringify(vinculos), ponte, revisao);
  const gravado = await gravar.run();
  if (!gravado.meta.changes) falhar(409, "Outro vínculo foi alterado. Reabra o editor e confira a configuração.");
  await inserirEvento(banco, origem, novoEvento(coluna === null ? "Restaurou" : "Alterou", "Vínculo da planilha", id,
    coluna === null ? "Coluna padrão" : `${definicao.aba.trim()} · ${letraDaColuna(coluna)}`)).run();
  return responder({ revisao: revisao + 1 });
}
