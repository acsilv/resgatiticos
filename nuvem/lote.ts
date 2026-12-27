import { z } from "zod";
import { diaBrasilia, novoEvento, type Acesso } from "../src/dominio/auditoria";
import { permitido } from "./permissoes";
import type { Cadastro } from "../src/dominio/modelos";
import { aberta, chaveAnimal } from "../src/dominio/triagemLote";
import { lerCadastro } from "./repositorio-d1";
import { inserirEvento, type Origem } from "./auditoria";
import { enviarAdocoes } from "./apps-script";
import { lerVinculos } from "./vinculos-planilha";
import type { Ambiente } from "./ambiente";
import { falhar, responder } from "./http";

const esquema = z.object({
  acao:z.enum(["arquivar","restaurar","adotar","validar"]),
  versao:z.string().max(100),
  itens:z.array(z.object({
    codigo:z.string().regex(/^(FORM-\d+|FICHA-[a-f0-9]{64}-\d+)$/),
    animal:z.string().max(100).optional(),
    adicionais:z.array(z.string().min(1).max(100)).max(24).optional(),
    data:z.iso.date().optional(),
    isencao:z.enum(["Sim","Não",""]).optional(),
    termo:z.string().uuid().optional(),
    pago:z.enum(["Sim","Não"]).optional(),
    nota:z.string().trim().max(500).optional()
  })).min(1).max(10000)
});

export async function atenderLote(req: Request, ambiente: Ambiente, origem: Origem, equipe: Cadastro["volunteers"], usuario: Acesso) {
  const pedido = esquema.safeParse(await req.json().catch(()=>null));
  if (!pedido.success) falhar(422,"Confira os campos do lote.");
  const {acao,versao,itens} = pedido.data;
  const adotar = acao==="adotar" || acao==="validar";
  if (!permitido(usuario, adotar ? "adocoes" : "triagens"))
    falhar(403,"Sem permissão para esta ação.");
  const banco = ambiente.BANCO, ponte = ambiente.SHEETS_BRIDGE_URL!;
  const codigos = itens.map(i=>i.codigo);
  if (new Set(codigos).size !== itens.length) falhar(422,"Formulário repetido.");
  if (adotar && (itens.length>25 || ambiente.ANIMAIS_ESCRITA!=="sim")) falhar(422,"Confira a permissão de escrita e o limite de 25 adoções.");
  const {contextoPlanilha:ctx,versaoPlanilha} = await lerCadastro(banco,equipe,ambiente);
  if (!ctx || versaoPlanilha!==versao) falhar(409,"A planilha mudou. Atualize e refaça a seleção.");
  const porCodigo = new Map(ctx.triagens.map(t=>[t.application.codigo ?? t.application.chaveFila,t]));
  const selecionadas = itens.map(item=>{
    const ficha = porCodigo.get(item.codigo);
    if (!ficha) falhar(409,"Formulário ausente ou duplicado.");
    const a = ficha.application;
    if (adotar && a.nomeDivergente) falhar(409,"Confira o nome em TRIAGENS e no Forms antes de concluir a adoção de "+item.codigo+".");
    const arquivada = !!a.arquivadaPainel || a.status==="arquivada";
    if (adotar && (!a.codigo || (!aberta(a) && a.status!=="aprovada"))) falhar(409,"Triagem indisponível para adoção.");
    if ((acao==="restaurar") !== arquivada)
      falhar(409,"A situação de "+item.codigo+" mudou. Confira a seleção.");
    return {item,ficha};
  });
  const eventos = (acaoEvento:string) => {
    const grupos = [];
    for (let i=0;i<codigos.length;i+=50) grupos.push(inserirEvento(banco,origem,
      novoEvento(acaoEvento,"Triagem",codigos.slice(i,i+50).join(", "))));
    return grupos;
  };
  if (!adotar) {
    const arquivar = acao==="arquivar";
    const registros = eventos(arquivar?"Arquivou":"Desarquivou");
    registros.push(banco.prepare(`INSERT OR REPLACE INTO fila_triagens(ponte,formulario,arquivada,autor)
      SELECT ?1,value,?3,?4 FROM json_each(?2)`)
      .bind(ponte,JSON.stringify(codigos),Number(arquivar),usuario.id));
    await banco.batch(registros);
    return responder({total:itens.length});
  }
  const config = await lerVinculos(banco,ponte);
  if (Object.keys(config.campos).some(k=>/^(triagem|adocao|pos|cao|gato)/.test(k)))
    falhar(409,"Confira os vínculos personalizados antes de concluir adoções.");
  for (const {item} of selecionadas) {
    if (acao==="validar" && item.pago && !item.termo) continue;
    if (!item.termo || !item.pago) falhar(422,"Informe o pagamento e envie o termo de cada formulário.");
    const termo=await banco.prepare("SELECT id FROM termos_adocao WHERE id=? AND ponte=? AND formulario=? AND pago=? AND autor=? AND estado='pendente'")
      .bind(item.termo,ponte,item.codigo,item.pago,usuario.id).first();
    if (!termo) falhar(422,"Termo não encontrado para este formulário.");
  }
  const usados = new Set<string>();
  const grupo=selecionadas.flatMap(({item,ficha})=>{
    const animais=[item.animal,...(item.adicionais??[])];
    if (ficha.application.animaisVinculados?.some(id=>!animais.includes(id)))
      falhar(409,"Há animais vinculados fora da seleção. Confira os vínculos de "+item.codigo+".");
    return animais.map((animal,i)=>({item:{...item,animal,nota:i===0?item.nota:""},ficha}));
  });
  if (grupo.length>25) falhar(422,"Selecione até 25 animais por vez.");
  const lote = grupo.map(({item,ficha})=>{
    const pet = ctx.fichas.find(f=>f.pet.id===item.animal);
    if (!pet || !["disponivel","reservado"].includes(pet.pet.status) || usados.has(pet.pet.id))
      falhar(409,"Escolha um animal disponível ou reservado diferente para cada triagem.");
    const nome = chaveAnimal(pet.pet.name);
    if (!nome || ctx.fichas.filter(f=>chaveAnimal(f.pet.name)===nome).length!==1 ||
        ctx.dados.adoptions.some(a=>a.petId===pet.pet.id || a.applicationId===ficha.application.id))
      falhar(409,"Animal com nome repetido ou adoção já registrada. Confira "+item.codigo+".");
    if (!item.data || item.data>diaBrasilia() || item.data<"1900-01-01") falhar(422,"Confira a data da adoção.");
    usados.add(pet.pet.id);
    return {n:Number(item.codigo.slice(5)),tri:ficha.row,aba:pet.sheet,linha:pet.row,
      data:item.data,isencao:item.isencao??"",nota:item.nota??""};
  });
  await enviarAdocoes(ambiente,versao.split(".")[0],lote,acao==="validar").catch((e:unknown)=>{
    if (e instanceof Error && e.message.startsWith("Lote: ")) falhar(409,e.message.slice(6));
    falhar(502,"Operação não confirmada. Atualize e consulte a planilha antes de repetir.");
  });
  if (acao==="adotar") await banco.batch([
    ...selecionadas.map(({item})=>banco.prepare("UPDATE termos_adocao SET estado='concluido' WHERE id=? AND ponte=?").bind(item.termo,ponte)),
    ...eventos("Concluiu adoção")
  ]);
  return responder({total:itens.length});
}
