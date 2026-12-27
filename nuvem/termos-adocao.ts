import { pdfValido } from "../src/dominio/pdfValido";
import type { Ambiente } from "./ambiente";
import type { Acesso } from "../src/dominio/auditoria";
import { permitido } from "./permissoes";
import { falhar, responder } from "./http";

export async function escolherBanco(bancos:D1Database[], tamanho:number) {
  for (const db of bancos) {
    const {meta} = await db.prepare("SELECT 1").all();
    if (!Number.isFinite(meta.size_after)) falhar(503,"Não foi possível medir o espaço para o termo.");
    if (meta.size_after + tamanho <= 450_000_000) return db;
  }
  falhar(507,"Sem espaço para o termo. Avise a coordenação antes de continuar.");
}

export async function atenderTermo(req:Request, env:Ambiente, usuario:Acesso, concluida=false) {
  if (!permitido(usuario,"adocoes")) falhar(403,"Sem permissão para termos de adoção.");
  const url=new URL(req.url), banco=env.BANCO;
  const bancos = [env.TERMOS_01, env.TERMOS_02].filter((db): db is D1Database => !!db);
  if (req.method==="POST") {
    const codigo=url.searchParams.get("formulario"), pago=url.searchParams.get("pago");
    if (!codigo || !/^FORM-\d{4,}$/.test(codigo) || !["Sim","Não"].includes(pago??"") ||
        req.headers.get("Content-Type")!=="application/pdf") falhar(422,"Confira o formulário, a taxa e o PDF.");
    if (concluida && await banco.prepare("SELECT 1 FROM termos_adocao WHERE ponte=? AND formulario=? AND estado='concluido'")
      .bind(env.SHEETS_BRIDGE_URL!,codigo).first()) falhar(409,"Já existe um termo para este formulário. Atualize a lista.");
    const tamanho=Number(req.headers.get("Content-Length")??0);
    if (tamanho>4_000_000) falhar(413,"O PDF deve ter até 4 MB.");
    const bytes=new Uint8Array(await req.arrayBuffer());
    if (!await pdfValido(bytes))
      falhar(422,"Envie um PDF válido de até 4 MB.");
    const id=crypto.randomUUID();
    const fluxo = new Response(bytes).body!.pipeThrough(new CompressionStream("gzip"));
    const comprimido = new Uint8Array(await new Response(fluxo).arrayBuffer());
    const arquivo = comprimido.length < bytes.length ? comprimido : bytes;
    const partes=[];
    for(let i=0;i<arquivo.length;i+=24000) {
      const pedaco=arquivo.slice(i,i+24000);
      partes.push(btoa(String.fromCharCode(...pedaco)));
    }
    const destino = bancos.length ? await escolherBanco(bancos, Math.ceil(arquivo.length/3)*4) : banco;
    const blocos=[];
    for(let i=0;i<partes.length;i+=20) blocos.push(destino.prepare(
      "INSERT INTO termos_partes(termo,ordem,base64) SELECT ?1,CAST(key AS INTEGER)+?3,value FROM json_each(?2)")
      .bind(id,JSON.stringify(partes.slice(i,i+20)),i));
    const registro = concluida ? banco.prepare("INSERT INTO termos_adocao(id,ponte,formulario,pago,autor,estado) SELECT ?1,?2,?3,?4,?5,'concluido' WHERE NOT EXISTS (SELECT 1 FROM termos_adocao WHERE ponte=?2 AND formulario=?3 AND estado='concluido')")
      .bind(id,env.SHEETS_BRIDGE_URL!,codigo,pago,usuario.id)
      : banco.prepare("INSERT INTO termos_adocao(id,ponte,formulario,pago,autor) VALUES(?,?,?,?,?)")
        .bind(id,env.SHEETS_BRIDGE_URL!,codigo,pago,usuario.id);
    let gravado;
    if (destino === banco) [gravado] = await banco.batch([registro,...blocos]);
    else {
      await destino.batch(blocos);
      // O termo só pode ser usado depois que todas as partes foram gravadas.
      gravado=await registro.run();
    }
    if (concluida && !gravado?.meta.changes) {
      await destino.prepare("DELETE FROM termos_partes WHERE termo=?").bind(id).run();
      falhar(409,"Este formulário já recebeu um termo.");
    }
    return responder({id});
  }
  if (req.method==="GET") {
    const id=url.searchParams.get("id");
    const formulario=url.searchParams.get("formulario");
    if (!id && formulario) {
      const {results}=await banco.prepare("SELECT id,pago FROM termos_adocao WHERE ponte=? AND formulario=? AND estado='concluido' ORDER BY criado DESC")
        .bind(env.SHEETS_BRIDGE_URL!,formulario).all<{id:string;pago:string}>();
      return responder({termos:results});
    }
    const termo=await banco.prepare("SELECT id FROM termos_adocao WHERE id=? AND ponte=? AND estado='concluido'")
      .bind(id,env.SHEETS_BRIDGE_URL!).first();
    if(!termo) falhar(404,"Termo não encontrado.");
    let linhas: {base64:string}[] = [];
    for (const db of [banco,...bancos]) {
      const {results}=await db.prepare("SELECT base64 FROM termos_partes WHERE termo=? ORDER BY ordem")
        .bind(id).all<{base64:string}>();
      if (results.length) { linhas=results; break; }
    }
    if (!linhas.length) falhar(503,"Arquivo do termo indisponível.");
    const partes=linhas.map(r=>Uint8Array.from(atob(r.base64),c=>c.charCodeAt(0)));
    // Os termos anteriores começam com %PDF-. Apenas GZIP usa 1F 8B.
    const fluxo = new Blob(partes).stream();
    const gzip = partes[0]?.[0] === 0x1f && partes[0][1] === 0x8b;
    const original = gzip ? fluxo.pipeThrough(new DecompressionStream("gzip")) : fluxo;
    return new Response(original,{headers:{"Content-Type":"application/pdf",
      "Content-Disposition":"attachment; filename=termo-adocao.pdf","Cache-Control":"private, no-store"}});
  }
  falhar(405,"Método inválido.");
}
