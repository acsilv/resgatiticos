import { aplicarArquivos, aberta, arquivoVigente } from "../src/dominio/triagemLote";
import { aplicarInteresses } from "./interesses";
import { fotosPorFicha } from "./vinculo-foto";
import { alteracoes } from "../src/dominio/auditoria";
import { inserirEvento, type Origem } from "./auditoria";
import { cadastro, type Cadastro } from "../src/dominio/modelos";
import { normalizarConquistas } from "../src/dominio/gamificacao";
import { normalizarLares, validarCapacidade } from "../src/dominio/lares";
import { falhar } from "./http";
import type { Ambiente } from "./ambiente";
import { integracaoAtiva, lerAbas } from "./apps-script";
import { converterPlanilha, converterPlanilhaOficial } from "./planilha-operacional";
import { aplicarVinculos, lerVinculos } from "./vinculos-planilha";
import { lerPalavrasVoluntarios } from "./palavras-voluntarios";
const colecoes = [
  "pets",
  "lares",
  "conquistas",
  "applications",
  "adoptions",
  "followups",
  "triageEvents",
  "notifications",
] as const;
type Colecao = (typeof colecoes)[number];
type Linha = { colecao: Colecao; conteudo: string };
export async function lerCadastro(
  banco: D1Database,
  voluntarios: Cadastro["volunteers"],
  ambiente?: Ambiente,
) {
  const atual = await banco.prepare("SELECT revisao,taxa FROM controle WHERE id=1").first<{ revisao: number; taxa: number }>();
  if (!atual) throw new Error("Controle do cadastro ausente.");
  if (ambiente && integracaoAtiva(ambiente)) {
    const base = cadastro.parse({ pets: [], lares: [], applications: [], adoptions: [], followups: [],
      triageEvents: [], notifications: [], conquistas: [], volunteers: voluntarios,
      settings: { feeDefault: atual.taxa } });
    const oficial = ambiente.SHEETS_MODE === "read-only";
    const [leitura, vinculos, palavras] = await Promise.all([lerAbas(ambiente),
      oficial ? lerVinculos(banco, ambiente.SHEETS_BRIDGE_URL!) : null,
      oficial ? lerPalavrasVoluntarios(banco) : undefined]);
    const contextoPlanilha = vinculos
      ? converterPlanilhaOficial(aplicarVinculos(leitura, vinculos), base, palavras)
      : converterPlanilha(leitura, base);
    if (oficial) {
      const imagens = await banco.prepare("SELECT ficha,foto FROM fotos_animais WHERE ponte=?")
        .bind(ambiente.SHEETS_BRIDGE_URL!).all<{ficha:string;foto:string}>();
      fotosPorFicha(contextoPlanilha.dados.pets, imagens.results);
      const analises = await banco.prepare("SELECT formulario,evento,criterios,estado_origem FROM analises_triagem WHERE ponte=? ORDER BY seq")
        .bind(ambiente.SHEETS_BRIDGE_URL!).all<{formulario:string;evento:string;criterios:string;estado_origem:string}>();
      const fichas = new Map(contextoPlanilha.dados.applications.map(a=>[a.codigo,a]));
      const ultimas = new Map<string,typeof analises.results[number]>();
      for (const linha of analises.results) {
        const a = fichas.get(linha.formulario);
        if (!a || a.nomeDivergente) continue;
        contextoPlanilha.dados.triageEvents.push(JSON.parse(linha.evento));
        ultimas.set(linha.formulario,linha);
      }
      for (const [codigo,linha] of ultimas) {
        const a = fichas.get(codigo)!;
        a.checklist = JSON.parse(linha.criterios);
        if (!a.etapaAprovacao && !JSON.parse(linha.evento).statusPlanilha && (aberta(a) || a.status==="aprovada") && a.status===linha.estado_origem) {
          const evento = JSON.parse(linha.evento);
          a.status = evento.statusNovo;
          if (evento.etapa) a.etapaAprovacao = evento.etapa;
          if (evento.etapa==="Desistiu") a.motivoReprovacao="Desistiu";
        }
      }
      // A decisão salva e os estados explícitos têm prioridade sobre a atribuição.
      for (const a of contextoPlanilha.dados.applications) {
        if (a.status === "nova" && a.quemTriou) a.status = "triagem";
      }
      const arquivos = await banco.prepare("SELECT formulario,instante FROM triagens_arquivadas WHERE ponte=?")
        .bind(ambiente.SHEETS_BRIDGE_URL!).all<{formulario:string;instante:string}>();
      const numeros = new Set(arquivos.results.filter(r=>arquivoVigente(fichas.get(r.formulario),r.instante)).map(r=>r.formulario));
      for (const n of leitura.arquivadas ?? []) numeros.add("FORM-"+String(n).padStart(4,"0"));
      // Uma decisão explícita do painel prevalece sobre marcadores antigos, sem editar o Sheets.
      const fila = await banco.prepare("SELECT formulario,arquivada,instante FROM fila_triagens WHERE ponte=?")
        .bind(ambiente.SHEETS_BRIDGE_URL!).all<{formulario:string;arquivada:number;instante:string}>();
      const explicitas = new Set<string>();
      for (const item of fila.results) {
        if (item.arquivada && arquivoVigente(fichas.get(item.formulario),item.instante)) {
          numeros.add(item.formulario);
          explicitas.add(item.formulario);
        }
        else numeros.delete(item.formulario);
      }
      aplicarArquivos(contextoPlanilha.dados, numeros);
      // Sem número único, identificar pelo conteúdo e desempatar cópias idênticas.
      const repeticoes = new Map<string,number>();
      await Promise.all(contextoPlanilha.triagens.map(async ({application:a,raw})=>{
        if (!a.codigo) {
          const identidade = JSON.stringify(raw.slice(0,5));
          const ordem = (repeticoes.get(identidade) ?? 0)+1;
          repeticoes.set(identidade,ordem);
          const hash = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(identidade));
          a.chaveFila = "FICHA-"+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("")+"-"+ordem;
        }
        if (explicitas.has(a.codigo ?? a.chaveFila!)) {
          a.arquivadaPainel = true;
          if (aberta(a)) a.status="arquivada";
        }
      }));
      const fotos = await banco.prepare("SELECT formulario FROM fotos_telas WHERE ponte=?")
        .bind(ambiente.SHEETS_BRIDGE_URL!).all<{formulario:string}>();
      const confirmadas = new Set(fotos.results.map(r=>r.formulario));
      const interesses = await banco.prepare("SELECT formulario,candidato,ficha FROM interesses WHERE ponte=?")
        .bind(ambiente.SHEETS_BRIDGE_URL!).all<{formulario:string;candidato:string;ficha:string}>();
      aplicarInteresses(contextoPlanilha.dados, interesses.results);
      for (const a of contextoPlanilha.dados.applications)
        if (a.codigo && confirmadas.has(a.codigo)) a.checklist.fotosTelas = true;
    }
    return { dados: contextoPlanilha.dados, revisao: atual.revisao,
      versaoPlanilha: contextoPlanilha.revisaoPlanilha, contextoPlanilha };
  }
  const linhas = await banco.prepare("SELECT colecao,conteudo FROM registros ORDER BY ordem").all<Linha>();
  const dados = normalizarConquistas(normalizarLares(cadastro.parse({
    ...Object.fromEntries(
      colecoes.map((c) => [
        c,
        linhas.results
          .filter((l) => l.colecao === c)
          .map((l) => JSON.parse(l.conteudo)),
      ]),
    ),
    volunteers: voluntarios,
    settings: { feeDefault: atual.taxa },
  })));
  return { dados, revisao: atual.revisao, versaoPlanilha: undefined as string | undefined,
    contextoPlanilha: undefined as ReturnType<typeof converterPlanilha> | undefined };
}
export function verificarVinculos(dados: Cadastro, antes?: Cadastro) {
  validarCapacidade(dados, antes);
  for (const lista of colecoes.map((c) => dados[c]))
    if (new Set(lista.map((r) => r.id)).size !== lista.length)
      falhar(422, "Identificador duplicado.");
  const animais = new Set(dados.pets.map((a) => a.id)),
    lares = new Set(dados.lares.map((a) => a.id)),
    candidaturas = new Map(dados.applications.map((c) => [c.id, c.petId])),
    adocoes = new Set(dados.adoptions.map((a) => a.id));
  if (
    new Set(dados.pets.map((a) => a.code)).size !== animais.size ||
    new Set(dados.applications.map((a) => a.codigo).filter(Boolean)).size !== dados.applications.filter((a) => a.codigo).length ||
    dados.pets.some((a) => a.larId && !lares.has(a.larId)) ||
    dados.applications.some((c) => c.petId && !animais.has(c.petId)) ||
    dados.triageEvents.some((e) => !candidaturas.has(e.applicationId)) ||
    dados.adoptions.some(
      (a) => candidaturas.get(a.applicationId) !== a.petId,
    ) ||
    dados.followups.some((a) => !adocoes.has(a.adoptionId))
  )
    falhar(422, "Confira os vínculos e códigos dos animais.");
}
export async function gravar(
  banco: D1Database,
  antes: Cadastro,
  depois: Cadastro,
  revisao: number,
  origem: Origem,
) {
  // O gatilho rejeita a revisão vencida e o D1 desfaz o lote inteiro.
  const lote = [
    banco
      .prepare("UPDATE controle SET revisao=?, taxa=? WHERE id=1")
      .bind(revisao + 1, depois.settings.feeDefault),
  ];
  for (const colecao of colecoes) {
    const anteriores = new Map(
      antes[colecao].map((r, i) => [
        r.id,
        { texto: JSON.stringify(r), ordem: i },
      ]),
    );
    for (const [ordem, registro] of depois[colecao].entries()) {
      const anterior = anteriores.get(registro.id),
        texto = JSON.stringify(registro);
      anteriores.delete(registro.id);
      if (anterior?.texto === texto && anterior.ordem === ordem) continue;
      lote.push(
        banco
          .prepare(
            "INSERT INTO registros(colecao,id,ordem,conteudo) VALUES(?,?,?,?) ON CONFLICT(colecao,id) DO UPDATE SET ordem=excluded.ordem,conteudo=excluded.conteudo",
          )
          .bind(colecao, registro.id, ordem, texto),
      );
    }
    if (anteriores.size)
      falhar(422, "A atualização não pode remover registros existentes.");
  }
  try {
    lote.push(
      ...alteracoes(antes, depois).map((e) => inserirEvento(banco, origem, e)),
    );
    await banco.batch(lote);
  } catch (erro) {
    if (String(erro).includes("conflito_revisao"))
      falhar(409, "O cadastro mudou.");
    throw erro;
  }
}
