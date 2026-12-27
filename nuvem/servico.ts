import { armazenamento } from "./armazenamento";
import { atenderLote } from "./lote";
import { atenderTermo } from "./termos-adocao";
import { z as esquemaAnalise } from "zod";
import { statusTriagem, statusOficiais } from "./planilha-operacional";
import { enviarStatus } from "./apps-script";
import { aberta } from "../src/dominio/triagemLote";
import { alteracoes, consultas, diaBrasilia, novoEvento } from "../src/dominio/auditoria";
import { inserirEvento, ipDaRequisicao, type Origem } from "./auditoria";
import { administrar } from "./administracao";
import { gerarPlanilha, selecaoExcelValida, type SelecaoExcel } from "../src/infraestrutura/planilha";
import type { Ambiente } from "./ambiente";
import { falhar, responder } from "./http";
import { identificar } from "./acesso";
import { lerCadastro, gravar, verificarVinculos } from "./repositorio-d1";
import { cadastro } from "../src/dominio/modelos";
import { armazenarFoto, lerFoto } from "./fotos-supabase";
import { chaveFoto } from "./vinculo-foto";
import { identidade } from "./interesses";
import { aceitaInteresse } from "../src/dominio/interesse";
import { concordanciaTaxa } from "../src/dominio/taxaAdocao";
import { filtrarCadastro, permitido, validarAtualizacao } from "./permissoes";
import { pontuarAlteracoes } from "../src/dominio/gamificacao";
import { registrarHistoricoTriagens } from "../src/dominio/historicoTriagem";
import { criarAvisosDeAlteracoes, prazoDoAcompanhamento } from "../src/dominio/notificacoes";
import { atenderNotificacoes, sincronizarPrazos } from "./notificacoes";
import { limparHistoricos } from "./retencao";
import { codigoIgual, hashCodigoAcesso, normalizarCodigoAcesso } from "./codigo-acesso";
import { gravarCelulas, integracaoAtiva, testarAcesso } from "./apps-script";
import { alteracoesNaPlanilha } from "./planilha-operacional";
import { origemDosDados } from "./origem-dos-dados";
import { z as schemaAnimal } from "zod";
import { escreverAnimal, lerAbas } from "./apps-script";
import { detalhesAnimal } from "../src/dominio/auditoriaAnimal";
import { atenderVinculos, lerVinculos } from "./vinculos-planilha";
import { atenderPalavrasVoluntarios } from "./palavras-voluntarios";
import { adocoesDiarias, mesesDeAdocao } from "../src/dominio/indicadores";
async function atender(
  requisicao: Request,
  ambiente: Ambiente,
  origem: Origem,
) {
  const url = new URL(requisicao.url),
    rota = url.pathname;
  if (!rota.startsWith("/api/")) return ambiente.ASSETS.fetch(requisicao);
  if (rota === "/api/primeiro-acesso") {
    if (!['GET', 'POST'].includes(requisicao.method)) falhar(405, "Método inválido.");
    if (requisicao.method === 'POST' && requisicao.headers.get('Origin') !== url.origin) falhar(403, 'Origem inválida.');
    const corpoAcesso: { email?: string; codigo?: string; senha?: string } | null = requisicao.method === "POST" ? await requisicao.json<{ email?: string; codigo?: string; senha?: string }>().catch(() => ({})) : null;
    const email = (requisicao.method === "GET" ? url.searchParams.get("email") : corpoAcesso?.email)?.trim().toLowerCase() ?? "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) falhar(422, "Informe um e-mail válido.");
    const membro = await ambiente.BANCO.prepare("SELECT id,perfil,primeiro_acesso,auth_user_id,codigo_acesso_hash,codigo_acesso_expira,codigo_acesso_tentativas FROM membros WHERE email=? AND ativo=1").bind(email).first<{id:string;perfil:string;primeiro_acesso:number;auth_user_id:string|null;codigo_acesso_hash:string|null;codigo_acesso_expira:string|null;codigo_acesso_tentativas:number}>();
    if (requisicao.method === 'GET') return new Response(JSON.stringify({ autorizado: Boolean(membro), primeiroAcesso: membro?.primeiro_acesso === 1 }), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    const codigo = normalizarCodigoAcesso(corpoAcesso?.codigo ?? "");
    if (!/^[A-HJ-NP-Z2-9]{16}$/.test(codigo) || typeof corpoAcesso?.senha !== "string" || corpoAcesso.senha.length < 8 || corpoAcesso.senha.length > 72) falhar(422, "Informe o código de 16 caracteres e uma senha de 8 a 72 caracteres.");
    if (!membro?.primeiro_acesso || !membro.codigo_acesso_hash || !membro.codigo_acesso_expira || membro.codigo_acesso_expira <= new Date().toISOString() || membro.codigo_acesso_tentativas >= 5) falhar(403, "Código indisponível. Solicite um novo à coordenação.");
    const hash = await hashCodigoAcesso(membro.id, codigo);
    if (!codigoIgual(hash, membro.codigo_acesso_hash)) {
      await ambiente.BANCO.prepare("UPDATE membros SET codigo_acesso_tentativas=codigo_acesso_tentativas+1 WHERE id=? AND primeiro_acesso=1").bind(membro.id).run();
      falhar(403, "Código incorreto. Confira com a coordenação.");
    }
    if (!ambiente.SUPABASE_URL || !ambiente.SUPABASE_CHAVE_SECRETA) falhar(503, "Autenticação indisponível.");
    const ativacao = await fetch(`${ambiente.SUPABASE_URL}/auth/v1/admin/users${membro.auth_user_id ? `/${encodeURIComponent(membro.auth_user_id)}` : ""}`, {
      method: membro.auth_user_id ? 'PUT' : 'POST', headers: { apikey: ambiente.SUPABASE_CHAVE_SECRETA, Authorization: `Bearer ${ambiente.SUPABASE_CHAVE_SECRETA}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(!membro.auth_user_id && { email }), password: corpoAcesso.senha, email_confirm: true }),
    });
    if (!ativacao.ok) falhar(502, "Não foi possível ativar o acesso. Tente novamente.");
    const conta = await ativacao.json<{ id: string }>();
    if (!membro.auth_user_id && !conta.id) falhar(502, "Não foi possível ativar o acesso. Tente novamente.");
    origem.autor = membro.id;
    await ambiente.BANCO.batch([
      ambiente.BANCO.prepare("UPDATE membros SET primeiro_acesso=0,auth_user_id=?,codigo_acesso_hash=NULL,codigo_acesso_expira=NULL,codigo_acesso_tentativas=0 WHERE id=? AND primeiro_acesso=1").bind(membro.auth_user_id ?? conta.id, membro.id),
      ambiente.BANCO.prepare("UPDATE controle SET revisao=revisao+1 WHERE id=1"),
      inserirEvento(ambiente.BANCO, origem, novoEvento("Ativou acesso", membro.perfil === "coordination" ? "Coordenação" : "Voluntário", membro.id)),
    ]);
    return responder({ ativado: true });
  }
  if (rota === "/api/formulario-adocao") falhar(410, "Formulario publico encerrado.");
  const { usuario, voluntarios } = await identificar(
    requisicao,
    ambiente,
    origem,
  );
  if (
    requisicao.method !== "GET" &&
    requisicao.headers.get("Origin") !== url.origin
  )
    falhar(403, "Origem inválida.");
  const banco = ambiente.BANCO;
  if (rota === "/api/armazenamento") {
    if (usuario.perfil !== "coordination") falhar(403,"Apenas a coordenação tem acesso.");
    if (requisicao.method !== "GET") falhar(405,"Método inválido.");
    return armazenamento(ambiente);
  }
  if (rota === "/api/termos-adocao/concluidas") {
    if (!permitido(usuario,"adocoes")) falhar(403,"Sem permissão para adoções.");
    if (requisicao.method === "GET") {
      const {results}=await banco.prepare("SELECT formulario,pago FROM termos_adocao WHERE ponte=? AND estado='concluido' ORDER BY criado")
        .bind(ambiente.SHEETS_BRIDGE_URL!).all();
      return responder({termos:results});
    }
    if (requisicao.method !== "POST") falhar(405,"Método inválido.");
    const codigo=url.searchParams.get("formulario");
    const {dados}=await lerCadastro(banco,voluntarios,ambiente);
    const alvo=dados.adoptions.find(a=>a.id===url.searchParams.get("adocao"));
    if (!codigo || alvo?.status!=="concluida" || alvo.registroPosAdocao?.formulario!==codigo ||
        alvo.registroPosAdocao.animal!==url.searchParams.get("animal") || alvo.adoptedAt!==url.searchParams.get("data"))
      falhar(409,"A adoção mudou. Atualize a lista e confira o formulário.");
    if (dados.adoptions.some(a=>a.registroPosAdocao?.formulario===codigo && a.registroPosAdocao.tutor!==alvo.registroPosAdocao?.tutor))
      falhar(409,"Há tutores diferentes para o mesmo formulário. Confira a planilha.");
    return atenderTermo(requisicao,ambiente,usuario,true);
  }
  if (rota === "/api/termos-adocao") return atenderTermo(requisicao,ambiente,usuario);
  if (rota === "/api/triagens/interesse" && requisicao.method === "POST") {
    if (!permitido(usuario,"triagens") || ambiente.SHEETS_MODE!=="read-only" || !integracaoAtiva(ambiente))
      falhar(403,"Sem acesso à triagem.");
    const z = esquemaAnalise;
    const pedido = z.object({codigo:z.string().regex(/^FORM-\d+$/),animal:z.string().min(1),
      versao:z.string().min(1),remover:z.boolean()}).safeParse(await requisicao.json().catch(()=>null));
    if (!pedido.success) falhar(422,"Confira o formulário.");
    const {codigo,animal,versao,remover}=pedido.data;
    const {dados,versaoPlanilha}=await lerCadastro(banco,voluntarios,ambiente);
    const candidatos=dados.applications.filter(a=>a.codigo===codigo);
    const a=candidatos[0], p=dados.pets.find(p=>p.id===animal);
    if (!p || !a || candidatos.length!==1 || versaoPlanilha!==versao || !aceitaInteresse(a,p) ||
        dados.adoptions.some(d=>d.applicationId===a.id) || (remover && !a.animaisVinculados?.includes(animal)))
      falhar(409,"Atualize o painel e confira o animal e o formulário.");
    const chave=chaveFoto(p);
    if (dados.pets.filter(p=>chaveFoto(p)===chave).length!==1)
      falhar(409,"Há animais com fichas idênticas. Diferencie as fichas primeiro.");
    const ponte=ambiente.SHEETS_BRIDGE_URL!;
    if (!remover && (a.animaisVinculados?.length ?? 0)>=25) falhar(422,"Limite de 25 animais por adoção.");
    const gravar=remover
      ? banco.prepare("DELETE FROM interesses WHERE ponte=? AND formulario=? AND candidato=? AND ficha=?")
          .bind(ponte,codigo,identidade(a),chave)
      : banco.prepare("INSERT OR IGNORE INTO interesses(ponte,formulario,candidato,ficha) VALUES(?,?,?,?)")
            .bind(ponte,codigo,identidade(a),chave);
    const resultado=await gravar.run();
    if (!resultado.meta.changes) falhar(409,"Já existe um vínculo ou a ficha mudou. Confira o formulário antes de continuar.");
    await inserirEvento(banco,origem,novoEvento(remover?"Desvinculou interesse":"Vinculou interesse","Triagem",codigo,p.name)).run();
    return responder({salvo:true});
  }
  if (rota === "/api/triagens/analise" && requisicao.method === "POST") {
    if (!permitido(usuario,"triagens") || ambiente.SHEETS_MODE !== "read-only" || !integracaoAtiva(ambiente))
      falhar(403,"Sem acesso à triagem.");
    const z = esquemaAnalise;
    const pedido = z.object({
      codigo:z.string().regex(/^FORM-\d+$/), versao:z.string(), acao:z.enum(["triagem","ajustes","reformulada","aprovada","etapa"]),
      etapa:z.enum(["Aguardando retirada","Aguardando taxa","Termo assinado","Desistiu"]).optional(),
      animal:z.string().optional(), anterior:z.string().optional(),
      nota:z.string().trim().max(16000), criterios:z.object({home:z.boolean(),safety:z.boolean(),care:z.boolean(),fit:z.boolean()})
    }).safeParse(await requisicao.json().catch(()=>null));
    if (!pedido.success) falhar(422,"Confira os dados da análise.");
    const {codigo,versao,acao,nota,criterios,etapa,animal,anterior}=pedido.data;
    const {contextoPlanilha:ctx,versaoPlanilha}=await lerCadastro(banco,voluntarios,ambiente);
    const ficha=ctx?.triagens.find(t=>t.application.codigo===codigo);
    if (!ctx || !ficha || ficha.application.nomeDivergente || ficha.application.arquivadaPainel ||
        (!aberta(ficha.application) && !(acao==="etapa" && ficha.application.status==="aprovada")) ||
        versao!==versaoPlanilha || ctx.dados.adoptions.some(d=>d.applicationId===ficha.application.id))
      falhar(409,"Confira o formulário e atualize a triagem.");
    const a=ficha.application;
    if (acao==="etapa" && (!etapa || anterior!==(a.etapaAprovacao ?? a.status) || etapa===a.etapaAprovacao ||
        (etapa!=="Desistiu" && a.status!=="aprovada")))
      falhar(409,"Confira a aprovação e atualize a ficha antes de alterar o status.");
    const vinculos:D1PreparedStatement[]=[];
    if (acao==="aprovada") {
      const pet=ctx.dados.pets.find(p=>p.id===animal);
      if (!pet || !aceitaInteresse(a,pet) || (a.petId && a.petId!==animal))
        falhar(422,"Selecione um animal disponível ou reservado para esta triagem.");
      if (!Object.values(criterios).every(Boolean)) falhar(422,"Marque os critérios de avaliação antes de aprovar.");
      if (!concordanciaTaxa(pet,a) || a.animaisVinculados?.some(id=>!concordanciaTaxa(ctx.dados.pets.find(p=>p.id===id)!,a))) falhar(422,"Confira a concordância com a taxa de adoção.");
      if (!a.interesseConfirmado) {
        const chave=chaveFoto(pet);
        if (ctx.dados.pets.filter(p=>chaveFoto(p)===chave).length!==1) falhar(409,"Há animais com fichas idênticas.");
        if (await banco.prepare("SELECT 1 FROM interesses WHERE ponte=? AND formulario=?")
          .bind(ambiente.SHEETS_BRIDGE_URL!,codigo).first()) falhar(409,"Confira o vínculo anterior do animal antes de aprovar.");
        vinculos.push(banco.prepare("INSERT INTO interesses(ponte,formulario,candidato,ficha) VALUES(?,?,?,?)")
          .bind(ambiente.SHEETS_BRIDGE_URL!,codigo,identidade(a),chave));
      }
    }
    if (acao==="reformulada" && a.status!=="ajustes") falhar(409,"Não há ajustes pendentes.");
    const statusPlanilha = acao==="aprovada" ? "APROVADO" : acao==="etapa" && etapa ? statusOficiais[etapa] : undefined;
    if (statusPlanilha) {
      if (ambiente.ANIMAIS_ESCRITA!=="sim" || !versao) falhar(403,"Gravação indisponível.");
      const pedidoStatus={revision:versao.split(".")[0],n:Number(codigo.slice(5)),row:ficha.row,anterior:ficha.raw[7]??"",status:statusPlanilha,simular:false};
      await enviarStatus(ambiente,pedidoStatus).catch(()=>falhar(409,"Status não confirmado. Atualize o painel e confira a coluna H de TRIAGENS antes de repetir."));
    }
    const evento={id:crypto.randomUUID(), applicationId:a.id, autor:usuario.id, instante:new Date().toISOString(),statusPlanilha,
      statusAnterior:a.status, statusNovo:acao==="etapa" ? (etapa==="Desistiu"?"rejeitada":"aprovada") :
        acao==="triagem" && a.status!=="nova"?a.status:acao,
      ...(acao==="etapa"?{etapa}:{}), observacao:acao==="etapa"?[etapa,nota].filter(Boolean).join(" · "):nota};
    await banco.batch([
      ...vinculos,
      banco.prepare("INSERT INTO analises_triagem(ponte,formulario,evento,criterios,estado_origem) VALUES(?,?,?,?,?)")
        .bind(ambiente.SHEETS_BRIDGE_URL!,codigo,JSON.stringify(evento),JSON.stringify(a.status==="aprovada"?a.checklist:criterios),statusTriagem(ficha.raw[7]??"")),
      inserirEvento(banco,origem,novoEvento("Salvou análise","Triagem",codigo,acao==="etapa"?etapa!:"Avaliação, observação e status"))
    ]).catch((erro:unknown)=>{
      if (statusPlanilha) falhar(503,"Status salvo na planilha. O histórico do painel não foi confirmado. Atualize antes de continuar.");
      throw erro;
    });
    return responder({salvo:true});
  }
  if (rota === "/api/triagens/fotos-telas" && requisicao.method === "POST") {
    if (!permitido(usuario,"triagens") || ambiente.SHEETS_MODE !== "read-only" || !integracaoAtiva(ambiente))
      falhar(403,"Sem acesso à triagem.");
    const pedido = await requisicao.json<{codigo:string;recebidas:boolean;versao:string}>().catch(()=>null);
    if (!pedido || typeof pedido.recebidas !== "boolean" || !/^FORM-\d+$/.test(pedido.codigo))
      falhar(422,"Confira o formulário.");
    const {dados,versaoPlanilha} = await lerCadastro(banco,voluntarios,ambiente);
    const ficha = dados.applications.find(a=>a.codigo===pedido.codigo);
    if (!ficha || ficha.nomeDivergente || !aberta(ficha) || !versaoPlanilha || versaoPlanilha!==pedido.versao)
      falhar(409,"Atualize o painel e confira o formulário antes de confirmar as fotos.");
    const sql = pedido.recebidas ? "INSERT OR IGNORE INTO fotos_telas(ponte,formulario) VALUES(?,?)"
      : "DELETE FROM fotos_telas WHERE ponte=? AND formulario=?";
    await banco.batch([banco.prepare(sql).bind(ambiente.SHEETS_BRIDGE_URL!,pedido.codigo),
      inserirEvento(banco,origem,novoEvento(pedido.recebidas?"Confirmou fotos das telas":"Desmarcou fotos das telas","Triagem",pedido.codigo))]);
    return responder({recebidas:pedido.recebidas});
  }
  if (rota === "/api/adocoes/candidatos" && requisicao.method === "GET") {
    if (!permitido(usuario,"adocoes")) falhar(403,"Sem acesso às adoções.");
    if (ambiente.SHEETS_MODE !== "read-only" || !integracaoAtiva(ambiente)) falhar(403,"Planilha oficial indisponível.");
    const {contextoPlanilha:ctx,versaoPlanilha} = await lerCadastro(banco,voluntarios,ambiente);
    if (!ctx) falhar(409,"Atualize a planilha.");
    const vinculadas = new Set(ctx.dados.adoptions.map(a=>a.applicationId));
    const candidatos = ctx.triagens.map(t=>t.application)
      .filter(a=>a.codigo && !a.arquivadaPainel && !a.nomeDivergente && !vinculadas.has(a.id) && (aberta(a) || a.status==="aprovada"))
      .map(({codigo,name,checklist,animaisVinculados})=>({codigo,name,animaisVinculados,fotosTelas:!!checklist.fotosTelas}));
    return responder({candidatos,versaoPlanilha});
  }
  if (rota === "/api/triagens/lote" && requisicao.method === "POST") {
    if (ambiente.SHEETS_MODE !== "read-only" || !integracaoAtiva(ambiente)) falhar(403,"Planilha oficial indisponível.");
    return atenderLote(requisicao,ambiente,origem,voluntarios,usuario);
  }
  if (rota === "/api/palavras-voluntarios") {
    if (usuario.perfil !== "coordination") falhar(403, "Apenas a coordenação tem acesso.");
    if (ambiente.SHEETS_MODE !== "read-only") falhar(404, "O vínculo com a planilha está indisponível.");
    return atenderPalavrasVoluntarios(requisicao, banco, origem);
  }
  if (rota === "/api/origem-dos-dados" && requisicao.method === "GET") {
    if (usuario.perfil !== "coordination") falhar(403, "Apenas a coordenação tem acesso.");
    if (ambiente.SHEETS_MODE !== "read-only") falhar(404, "O guia do modelo oficial está indisponível.");
    return responder(origemDosDados);
  }
  if (rota === "/api/vinculos-planilha") {
    if (usuario.perfil !== "coordination") falhar(403, "Apenas a coordenação tem acesso.");
    if (!integracaoAtiva(ambiente) || ambiente.SHEETS_MODE !== "read-only") falhar(404, "A edição de vínculos está indisponível.");
    if (requisicao.method !== "GET" && requisicao.method !== "PUT") falhar(405, "Método inválido.");
    return atenderVinculos(requisicao, ambiente, origem);
  }
  if (rota === "/api/integracao-google" && requisicao.method === "GET") {
    if (usuario.perfil !== "coordination") falhar(403, "Apenas a coordenação tem acesso.");
    if (!integracaoAtiva(ambiente)) return responder({ configurada: false });
    const acesso = await testarAcesso(ambiente);
    return responder({ configurada: true, planilha: acesso.title });
  }
  if (rota === "/api/notificacoes") {
    const { dados } = await lerCadastro(banco, voluntarios, ambiente);
    return atenderNotificacoes(requisicao, banco, dados, usuario.id, origem);
  }
  if (["/api/equipe", "/api/equipe/codigo", "/api/auditoria", "/api/planilha"].includes(rota)) {
    if (usuario.perfil !== "coordination")
      falhar(403, "Apenas a coordenação tem acesso.");
    if (rota !== "/api/planilha") return administrar(requisicao, ambiente, origem);
    if (!["GET", "POST"].includes(requisicao.method)) falhar(405, "Método inválido.");
    let selecao: SelecaoExcel | undefined;
    if (requisicao.method === "POST") {
      const corpo = await requisicao.text();
      if (corpo.length > 16_384) falhar(413, "Seleção de exportação muito grande.");
      let valor: unknown;
      try { valor = JSON.parse(corpo); } catch { falhar(422, "Seleção de exportação inválida."); }
      if (!selecaoExcelValida(valor)) falhar(422, "Selecione abas e colunas válidas.");
      selecao = valor;
    }
    const { dados } = await lerCadastro(banco, voluntarios, ambiente);
    const arquivo = gerarPlanilha(dados, selecao);
    await inserirEvento(
      banco,
      origem,
      novoEvento("Exportou", "Planilha Excel"),
    ).run();
    return new Response(arquivo, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": "attachment; filename=resgatiticos.xlsx",
        "Cache-Control": "no-store",
      },
    });
  }
  if (rota === "/api/consulta" && requisicao.method === "POST") {
    const consulta = await requisicao.json<{
      tipo: (typeof consultas)[number];
      id?: string;
    }>();
    if (
      !consulta ||
      !consultas.includes(consulta.tipo) ||
      typeof (consulta.id ?? "") !== "string" ||
      !/^[\w-]{0,128}$/.test(consulta.id ?? "")
    )
      falhar(422, "Consulta inválida.");
    if (
      usuario.perfil !== "coordination" &&
      (["Desempenho", "Voluntários", "Configurações", "Origem dos dados"].includes(
        consulta.tipo,
      ) ||
        (consulta.tipo === "Relatório PDF" && consulta.id !== usuario.id))
    )
      falhar(403, "Consulta restrita.");
    const secaoDaConsulta: Record<string, Parameters<typeof permitido>[1]> = {
      "Triagens": "triagens", "Ficha de triagem": "triagens", "Adoções": "adocoes",
      "Acompanhamentos": "acompanhamentos", "Histórico": "acompanhamentos", "Lares temporários": "lares",
    };
    const secao = secaoDaConsulta[consulta.tipo];
    if (secao && !permitido(usuario, secao)) falhar(403, "Consulta restrita.");
    if (consulta.tipo === "Relatório PDF")
      await inserirEvento(banco, origem, novoEvento("Exportou", consulta.tipo, consulta.id ?? "")).run();
    return responder({ ok: true });
  }
  if (rota === "/api/card-animal" && requisicao.method === "POST") {
    if (!permitido(usuario,"animais") || ambiente.SHEETS_MODE!=="read-only" ||
        !integracaoAtiva(ambiente) || ambiente.ANIMAIS_ESCRITA!=="sim") falhar(403,"Sem permissão.");
    const pedido=schemaAnimal.object({
      id:schemaAnimal.string().regex(/^sheet-[gc]-\d+$/), revision:schemaAnimal.string(),
      nome:schemaAnimal.string().trim().min(1).max(150).optional(), oculto:schemaAnimal.boolean().optional()
    }).strict().safeParse(await requisicao.json().catch(()=>null));
    if (!pedido.success || !!pedido.data.nome === (pedido.data.oculto!==undefined)) falhar(422,"Escolha uma alteração.");
    const {id,revision,nome,oculto}=pedido.data;
    const {dados,versaoPlanilha}=await lerCadastro(banco,voluntarios,ambiente);
    const animal=dados.pets.find(p=>p.id===id);
    if (!animal || revision!==versaoPlanilha) falhar(409,"Atualize o painel e confira a ficha.");
    const ficha=chaveFoto(animal);
    if (dados.pets.filter(p=>chaveFoto(p)===ficha).length!==1) falhar(409,"Há fichas idênticas. Confira a planilha.");
    const sql="INSERT INTO cards_animais(ponte,ficha,nome,oculto) VALUES(?,?,?,?) ON CONFLICT(ponte,ficha) DO UPDATE SET "+
      (nome ? "nome=excluded.nome" : "oculto=excluded.oculto");
    await banco.batch([banco.prepare(sql).bind(ambiente.SHEETS_BRIDGE_URL!,ficha,nome===animal.name?"":nome||"",Number(!!oculto)),
      inserirEvento(banco,origem,novoEvento(nome?"Renomeou card":oculto?"Ocultou card":"Restaurou card","Animal",animal.name+(nome?" → "+nome:"")))]);
    return responder({ok:true});
  }
  if ((rota === "/api/animais" || rota === "/api/validar-animal") && requisicao.method === "POST") {
    if (!permitido(usuario, "animais") || !integracaoAtiva(ambiente) ||
        ambiente.SHEETS_MODE !== "read-only" || ambiente.ANIMAIS_ESCRITA !== "sim")
      falhar(403, "Cadastro de animais indisponível.");
    const entrada = schemaAnimal.object({
      species: schemaAnimal.enum(["Gato","Cachorro"]),
      id: schemaAnimal.string().max(50),
      revision: schemaAnimal.string().regex(/^[a-f0-9]{64}(?:\.\d+)?$/),
      fields: schemaAnimal.record(schemaAnimal.string(), schemaAnimal.string().trim().min(1).max(3000))
    }).strict().safeParse(await requisicao.json().catch(() => null));
    if (!entrada.success) falhar(422, "Confira os campos preenchidos.");
    const { species, id, revision, fields } = entrada.data;
    const gato = species === "Gato";
    const config = await lerVinculos(banco, ambiente.SHEETS_BRIDGE_URL!);
    if (Object.keys(config.campos).some(k => gato ? /^(lar|gato)/.test(k) : k.startsWith("cao")))
      falhar(409, "Confira os vínculos personalizados de animais antes de gravar.");
    if (id && !(gato ? /^sheet-g-\d+$/ : /^sheet-c-\d+$/).test(id))
      falhar(422, "Animal sem linha de origem.");
    const row = id ? Number(id.slice(8)) : 0;
    if (id && (!Number.isSafeInteger(row) || row < 2)) falhar(422,"Linha inválida.");
    const sheet = gato ? "GATOS DISPONÍVEIS" : "CÃES";
    const colunas: Record<string,number> = { notes:4,color:5,age:6,gender:7,conditions:8,contato:gato?10:9 };
    if (gato) colunas.responsavel = 9;
    if (!id) {
      if (!fields.name || !["IMEDIATO","NA FILA","INDISPONÍVEL"].includes(fields.status))
        falhar(422,"Informe o nome e a disponibilidade.");
      colunas.name = gato ? 1 : 2;
      colunas.status = gato ? 2 : 3;
    }
    const values: Record<string,string> = {};
    for (const [campo, valor] of Object.entries(fields)) {
      if (!Object.hasOwn(colunas,campo) || /^adotados$/i.test(valor)) falhar(422,"Campo inválido.");
      values[colunas[campo]] = valor;
    }
    if (!Object.keys(values).length) falhar(422,"Nenhuma alteração.");
    const simular = rota === "/api/validar-animal";
    const versao = revision.split(".")[0];
    let linha: string[] | undefined;
    if (id && !simular) {
      const leitura = await lerAbas(ambiente).catch(() =>
        falhar(503,"Não foi possível conferir os dados anteriores. Nada foi enviado para gravação."));
      linha = leitura.abas[sheet]?.[row-1];
      if (leitura.revisao !== versao || !linha?.[gato ? 0 : 1]?.trim())
        falhar(409,"A planilha mudou. Atualize o painel e reabra a ficha.");
    }
    const detalhes = detalhesAnimal(linha ? linha[gato ? 0 : 1] : fields.name, linha, fields, colunas);
    if (linha && !detalhes.mudancas.length) falhar(422,"Nenhuma alteração.");
    const destino = await escreverAnimal(ambiente,{sheet,row,values,revision:versao},simular)
      .catch(async erro=>{
        // A ponte recusa a revisão antes de inserir a linha. Nunca repetir em caso de resposta incerta.
        if (id || !(erro instanceof Error) || !/^(?:Error: )?Recarregue a planilha$/.test(erro.message)) throw erro;
        const atual=await lerAbas(ambiente);
        return escreverAnimal(ambiente,{sheet,row,values,revision:atual.revisao},simular);
      })
      .catch((erro: unknown) => {
        const msg = erro instanceof Error ? erro.message : "";
        if (/Recarregue a planilha|Linha alterada/.test(msg)) falhar(409,id?"A planilha mudou. Atualize o painel e reabra a ficha.":"A planilha mudou de novo. Os campos foram mantidos. Clique em salvar novamente.");
        if (/Linha protegida|Coluna protegida|Cadastro inválido/.test(msg)) falhar(422,msg);
        if (/permission|protected|forbidden|permissão|protegida|scope/i.test(msg)) falhar(403,"O Google bloqueou a alteração. Confira a autorização da ponte e as proteções da aba.");
        if (/validation|validação/i.test(msg)) falhar(422,"Confira as opções permitidas na lista da planilha.");
        if (/Operação inválida/.test(msg)) falhar(503,"A versão publicada no Google não aceita esta operação.");
        if (/Ponte desatualizada/.test(msg)) falhar(503,"A ponte de animais não confirmou o modo de validação.");
        if (/Assinatura inválida/.test(msg)) falhar(503,"A assinatura da solicitação não foi reconhecida pelo Google.");
        falhar(502,simular ? "Falha ao validar com o Google. Nenhuma alteração enviada para gravação." : "Gravação não confirmada. Atualize e confira a ficha antes de repetir.");
      });
    if (simular) return responder({row:destino,simulado:true});
    await inserirEvento(banco,origem,novoEvento(id ? "Alterou" : "Cadastrou","Animal",sheet+" "+destino,JSON.stringify(detalhes))).run();
    return responder({row:destino});
  }
  if (rota === "/api/cadastro") {
    if (requisicao.method === "PUT" && ambiente.SHEETS_MODE === "read-only")
      falhar(403, "Planilha oficial conectada somente para leitura.");
    const { dados: cadastroLido, revisao, versaoPlanilha, contextoPlanilha } = await lerCadastro(ambiente.BANCO, voluntarios, ambiente);
    const dados = requisicao.method === "GET" ? await sincronizarPrazos(banco, cadastroLido) : cadastroLido;
    if (requisicao.method === "GET") {
      if (ambiente.SHEETS_MODE==="read-only" && ambiente.SHEETS_BRIDGE_URL) {
        const cards=await banco.prepare("SELECT ficha,nome,oculto FROM cards_animais WHERE ponte=?")
          .bind(ambiente.SHEETS_BRIDGE_URL).all<{ficha:string;nome:string;oculto:number}>();
        if (cards.results.length) {
          const ajustes=new Map(cards.results.map(c=>[c.ficha,c]));
          const chaves=dados.pets.map(chaveFoto);
          const vistos=new Set<string>();
          for (const k of chaves) {
            if (vistos.has(k)) ajustes.delete(k);
            vistos.add(k);
          }
          dados.pets=dados.pets.map((p,i)=>{
            const c=ajustes.get(chaves[i]);
            return c ? {...p,nomeOriginal:p.name,name:c.nome||p.name,cardOculto:!!c.oculto} : p;
          });
        }
      }
      const concluidas = dados.adoptions.filter((a) => a.status === "concluida");
      const hoje = diaBrasilia();
      const geral = mesesDeAdocao(dados, hoje);
      const mes = geral[5];
      const limite = new Date(hoje + "T00:00:00Z");
      limite.setUTCDate(limite.getUTCDate() + 14);
      const limiteAcompanhamento = limite.toISOString().slice(0, 10);
      const pendentes = dados.applications.filter((a) => !["rejeitada", "adotada", "aprovada", "arquivada"].includes(a.status));
      const acompanhamentosPendentes = concluidas.filter((a) => {
        const prazo = prazoDoAcompanhamento(a, dados.followups.filter((f) => f.adoptionId === a.id));
        return Boolean(prazo && prazo <= limiteAcompanhamento);
      });
      return responder({
        dados: filtrarCadastro(dados, usuario),
        resumo: { dias:adocoesDiarias(dados), geral, totalAdotados: concluidas.filter(a => !a.registroPosAdocao || a.adoptedAt).length, adocoesMes: mes.count,
          gatosMes: mes.gatos, caesMes: mes.caes, semEspecieMes: mes.semEspecie,
          triagensAbertas: pendentes.length, acompanhamentosPendentes: acompanhamentosPendentes.length },
        revisao,
        versaoPlanilha,
        escritaAnimais: ambiente.SHEETS_MODE === "read-only" && ambiente.ANIMAIS_ESCRITA === "sim" && permitido(usuario,"animais"),
        somenteLeitura: ambiente.SHEETS_MODE === "read-only",
        sessao: { id: usuario.id, perfil: usuario.perfil },
      });
    }
    if (requisicao.method === "PUT") {
      if (requisicao.headers.get("If-Match") !== String(revisao))
        falhar(409, "O cadastro mudou.");
      if (integracaoAtiva(ambiente) && requisicao.headers.get("If-Sheet-Match") !== versaoPlanilha)
        falhar(409, "A planilha mudou. Recarregue o painel.");
      const resultado = cadastro.safeParse(
        await requisicao.json().catch(() => null),
      );
      if (!resultado.success) falhar(422, "Cadastro inválido.");
      const autorizado = validarAtualizacao(dados, resultado.data, usuario);
      const comHistorico = registrarHistoricoTriagens(dados, autorizado, usuario.id);
      const comAvisos = criarAvisosDeAlteracoes(dados, comHistorico);
      const novo = integracaoAtiva(ambiente) ? comAvisos : pontuarAlteracoes(dados, comAvisos, usuario.id);
      verificarVinculos(novo, dados);
      if (
        novo.pets.some(
          (a) =>
            a.image &&
            !/^(https:\/\/|\/api\/fotos\/[a-f0-9]{64}$)/.test(a.image),
        )
      )
        falhar(422, "Use uma foto enviada ou HTTPS.");
      if (integracaoAtiva(ambiente) && contextoPlanilha && versaoPlanilha) {
        const updates = alteracoesNaPlanilha(contextoPlanilha, novo);
        await gravarCelulas(ambiente, versaoPlanilha, updates);
        await banco.batch([
          banco.prepare("UPDATE controle SET revisao=revisao+1 WHERE id=1"),
          ...alteracoes(dados, novo).map(e => inserirEvento(banco, origem, e)),
        ]);
      } else await gravar(ambiente.BANCO, dados, novo, revisao, origem);
      return responder({ revisao: revisao + 1 });
    }
  }
  if (rota === "/api/fotos" && requisicao.method === "POST") {
    if (!permitido(usuario, "animais")) falhar(403, "Sem permissão para enviar fotos.");
    const limite = 1024 * 1024;
    const formato = requisicao.headers.get("Content-Type");
    if (
      !["image/webp", "image/jpeg"].includes(formato ?? "") ||
      Number(requisicao.headers.get("Content-Length")) > limite
    )
      falhar(415, "Envie WebP ou JPEG otimizado de até 1 MB.");
    const foto = await requisicao.arrayBuffer(),
      bytes = new Uint8Array(foto);
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const webp =
      [82, 73, 70, 70].every((valor, indice) => bytes[indice] === valor) &&
      [87, 69, 66, 80].every((valor, indice) => bytes[indice + 8] === valor);
    if (foto.byteLength > limite || !(formato === "image/jpeg" ? jpeg : webp))
      falhar(422, "Foto inválida.");
    const hash = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", foto)),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
    const animalId = url.searchParams.get("animal");
    let vinculo: {chave:string;nome:string;anterior:string} | undefined;
    if (animalId !== null) {
      if (!animalId || ambiente.SHEETS_MODE!=="read-only" || !integracaoAtiva(ambiente))
        falhar(403,"Cadastro oficial indisponível.");
      const {dados,versaoPlanilha}=await lerCadastro(banco,voluntarios,ambiente);
      const pet=dados.pets.find(p=>p.id===animalId);
      if (!pet || !versaoPlanilha || requisicao.headers.get("If-Sheet-Match")!==versaoPlanilha ||
        (requisicao.headers.get("X-Foto-Anterior") || "")!==pet.image)
        falhar(409,"Ficha alterada. Atualize o painel e confira o animal novamente.");
      const chave=chaveFoto(pet);
      if (dados.pets.filter(p=>chaveFoto(p)===chave).length!==1)
        falhar(409,"Há fichas indistinguíveis. Diferencie os animais pela cor, sexo ou responsável antes de enviar a foto.");
      vinculo={chave,nome:pet.name,anterior:pet.image};
    }
    await armazenarFoto(
      ambiente,
      hash,
      foto,
      formato as "image/webp" | "image/jpeg",
    );
    if (vinculo) {
      const gravar=banco.prepare("INSERT OR REPLACE INTO fotos_animais(ponte,ficha,foto) VALUES(?,?,?)")
        .bind(ambiente.SHEETS_BRIDGE_URL!,vinculo.chave,hash);
      await banco.batch([gravar,inserirEvento(banco,origem,novoEvento(vinculo.anterior?"Trocou foto":"Adicionou foto","Animal",vinculo.nome))]);
      return responder({url:"/api/fotos/"+hash});
    }
    await inserirEvento(
      banco,
      origem,
      novoEvento("Enviou", "Foto", hash),
    ).run();
    return responder({ url: "/api/fotos/" + hash });
  }
  const chave = rota.match(/^\/api\/fotos\/([a-f0-9]{64})$/)?.[1];
  if (chave && requisicao.method === "GET") {
    const foto = await lerFoto(ambiente, chave);
    if (foto)
      return new Response(foto.body, {
        headers: {
          "Content-Type":
            foto.headers.get("Content-Type") || "application/octet-stream",
          "Cache-Control": "private, max-age=300",
          "X-Content-Type-Options": "nosniff",
        },
      });
  }
  falhar(404, "Recurso não encontrado.");
}
// A conversão completa do Sheets excede o orçamento de CPU do Worker de entrada.
// O objeto recebe a requisição original e não persiste dados nem sessões.
export class ProcessadorCadastro {
  constructor(_estado: DurableObjectState, private ambiente: Ambiente) {}
  fetch(requisicao: Request) {
    return servico.fetch(requisicao, this.ambiente);
  }
}

const servico = {
  async scheduled(evento: ScheduledEvent, ambiente: Ambiente) {
    if (evento.cron === "0 5 * * *") await limparHistoricos(ambiente.BANCO);
    if (!ambiente.SUPABASE_URL || !ambiente.SUPABASE_CHAVE_SECRETA)
      throw new Error("Monitoramento do Supabase sem configuração.");
    const resposta = await fetch(
      `${ambiente.SUPABASE_URL}/rest/v1/atividade_monitoramento_projeto?select=id&limit=1`,
      {
        headers: { apikey: ambiente.SUPABASE_CHAVE_SECRETA },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!resposta.ok || (await resposta.json<{ id: number }[]>()).length !== 1)
      throw new Error(`Falha no monitoramento do Supabase: HTTP ${resposta.status}.`);
  },
  async fetch(requisicao: Request, ambiente: Ambiente) {
    const origem: Origem = {
      autor: "Não identificado",
      ip: ipDaRequisicao(requisicao),
    };
    try {
      return await atender(requisicao, ambiente, origem);
    } catch (erro) {
      const status = erro instanceof Response ? erro.status : 500;
      if (new URL(requisicao.url).pathname.startsWith("/api/"))
        await inserirEvento(
          ambiente.BANCO,
          origem,
          novoEvento(
            status === 401 || status === 403 ? "Acesso negado" : "Falha",
            new URL(requisicao.url).pathname.slice(0, 180),
          ),
          String(status),
        ).run();
      if (erro instanceof Response) return erro;
      return Response.json(
        { erro: "Falha interna ao acessar o cadastro." },
        { status: 500 },
      );
    }
  },
};

export default {
  scheduled: servico.scheduled,
  async fetch(requisicao: Request, ambiente: Ambiente) {
    const rota = new URL(requisicao.url).pathname;
    const processador = ambiente.PROCESSADOR;
    if (processador && rota.startsWith("/api/") && !rota.startsWith("/api/fotos/")) {
      return processador.get(processador.idFromName("cadastro")).fetch(requisicao);
    }
    return servico.fetch(requisicao, ambiente);
  }
};
