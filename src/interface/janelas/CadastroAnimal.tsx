import * as Dialog from "@radix-ui/react-dialog";
import { EyeOff, RotateCcw, Pencil, PanelsTopLeft, Sheet } from "lucide-react";
import "./card-animal.css";
import { requisicaoAutorizada } from "@/infraestrutura/autenticacao";
import { useState } from "react";
import { DadosCatalogo } from "./DadosCatalogo";
import type { Painel } from "../usarPainel";
import { comprimirFoto } from "@/infraestrutura/fotos";
import { ImageUp, PawPrint, Save } from "lucide-react";
import { ehCampoAnimalPlanilha, opcoesDoAnimal, type CampoAnimalPlanilha } from "@/dominio/opcoesAnimalPlanilha";

import {
  CabecalhoDialogo,
  FotoAnimal,
  Campo,
  Seletor,
  CampoTexto,
} from "@/interface/componentes";

export function CadastroAnimal(painel: Painel) {
  const { modal, imageData, abrirJanela, avisar, definirFoto, salvarAnimal } =
    painel;
  const [especie, definirEspecie] = useState<string>(
    modal?.type === "petEdit" ? (modal.item?.species ?? "Gato") : "Gato",
  );
  const [nomeFoto, definirNomeFoto] = useState("");
  if (!modal) return null;
  if (modal.type === "pet" || modal.type === "petEdit") {
    const p = modal.item;
    if (painel.somenteLeitura) return <AnimalOficial {...painel} />;
    return (
      <>
        <CabecalhoDialogo
          icon={PawPrint}
          title={p ? "Editar animal" : "Cadastrar animal"}
          subtitle={p?.code || "Um novo começo merece um registro completo."}
        />
        <form
          className="modal-form"
          onSubmit={(e) => {
            e.preventDefault();
            salvarAnimal(new FormData(e.currentTarget), p);
          }}
        >
          <div className="form-grid">
            <Campo name="name" label="Nome" required defaultValue={p?.name} />
            <label className="field">
              Espécie
              <select
                name="species"
                value={especie}
                onChange={(e) => definirEspecie(e.target.value)}
              >
                <option>Gato</option>
                <option>Cachorro</option>
              </select>
            </label>
            <Campo name="breed" label="Raça" required defaultValue={p?.breed} />
            <Seletor
              name="gender"
              label="Gênero"
              options={["Fêmea", "Macho"]}
              defaultValue={p?.gender}
            />
            <DadosCatalogo animal={p} especie={especie} />
            <Campo
              name="age"
              label="Idade aproximada"
              required
              defaultValue={p?.age}
            />
            <label className="field">Lar temporário
              <select name="larId" required defaultValue={p?.larId || ""}>
                <option value="">Selecione um lar</option>
                {painel.data.lares.filter((lar) => lar.ativo || lar.id === p?.larId).map((lar) =>
                  <option key={lar.id} value={lar.id}>{lar.nome}</option>)}
              </select>
            </label>
            <Seletor
              name="status"
              label="Disponibilidade"
              options={
                p?.status === "adotado"
                  ? ["adotado"]
                  : ["disponivel", "reservado", "indisponivel"]
              }
              labels={
                p?.status === "adotado"
                  ? ["Adotado"]
                  : ["Disponível", "Reservado", "Indisponível"]
              }
              defaultValue={p?.status}
            />
            <label className="field wide" style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <input type="checkbox" name="adocaoEspecial" defaultChecked={p?.adocaoEspecial ?? false} style={{ width: 18, height: 18, padding: 0, margin: 0, accentColor: "#74539b" }} />
              Adoção especial · dispensar taxa de adoção
            </label>
            <label className="field wide upload-field">
              Enviar foto
              <span className="upload-surface"><ImageUp size={25} aria-hidden="true" /><span className="upload-copy"><strong>{nomeFoto || "Escolha uma foto do animal"}</strong><small>JPG, PNG ou WebP · até 30 MB</small></span><span className="upload-browse">Escolher imagem</span><input
                className="upload-input"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const foto = await comprimirFoto(file);
                    definirFoto(foto);
                    definirNomeFoto(file.name);
                    const tamanho = Math.round(
                      ((foto.length - foto.indexOf(",") - 1) * 3) / 4 / 1024,
                    );
                    avisar(`Foto WebP pronta para salvar · ${tamanho} KB.`);
                  } catch (error) {
                    definirNomeFoto("");
                    avisar(
                      error instanceof Error ? error.message : "Falha na foto",
                    );
                    e.target.value = "";
                  }
                }}
              /></span>
              <small>
                Aceita originais de até 30 MB. A foto é convertida para WebP e
                fica abaixo de 1 MB.
              </small>
            </label>
            {imageData && (
              <div className="photo-preview">
                <img src={imageData} alt="Prévia da foto enviada" />
                <span>Prévia da foto otimizada</span>
              </div>
            )}
            <Campo
              name="image"
              label="Ou URL da foto (opcional)"
              defaultValue={p?.image?.startsWith("data:") ? "" : p?.image}
              wide
            />
            <Campo
              name="conditions"
              label="Doenças / condições"
              defaultValue={p?.conditions}
              wide
            />
            <Campo
              name="tests"
              label="Testes (FIV/FeLV etc.)"
              defaultValue={p?.tests}
              wide
            />
            <Campo
              name="vaccines"
              label="Vacinação"
              defaultValue={p?.vaccines}
              wide
            />
            <CampoTexto
              name="notes"
              label="Observações"
              defaultValue={p?.notes}
            />
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="outline-btn"
              onClick={() => abrirJanela(null)}
            >
              Cancelar
            </button>
            <button className="primary-btn" type="submit">
              <Save size={16} /> {p ? "Salvar alterações" : "Cadastrar animal"}
            </button>
          </div>
        </form>
      </>
    );
  }
  return null;
}

function AnimalOficial(painel: Painel) {
  const [revision] = useState(painel.versaoPlanilha);
  const [ocupado, ocupar] = useState(false);
  const [erro, informar] = useState("");
  const p = painel.modal?.type === "petEdit" ? painel.modal.item : undefined;
  const [previa, mostrar] = useState("");
  const [imagem, atualizarImagem] = useState(p?.image || "");
  const [avisoFoto, avisarFoto] = useState("");
  const [nomeCard,renomear]=useState(p?.name||"");
  const [acaoCard,confirmar]=useState<"nome"|"visibilidade"|null>(null);
  const [falhaCard,falharCard]=useState("");
  const remover=acaoCard==="visibilidade" && !p?.cardOculto;
  const Icone=acaoCard==="nome"?Pencil:remover?EyeOff:RotateCcw;
  const rotulo=acaoCard==="nome"?"Salvar nome":remover?"Remover card":"Restaurar card";
  async function ajustarCard(acao:"nome"|"visibilidade") {
    if (!p || ocupado || !revision) return;
    falharCard("");
    ocupar(true);
    try {
      const resposta=await requisicaoAutorizada("/api/card-animal",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({id:p.id,revision,...(acao==="nome"?{nome:nomeCard.trim()}:{oculto:!p.cardOculto})})});
      const retorno=await resposta.json();
      if (!resposta.ok || !retorno.ok) throw Error(retorno.erro||"Não foi possível atualizar o card.");
      painel.abrirJanela(null);
      painel.avisar(acao==="nome"?"Nome atualizado no painel.":p.cardOculto?"Card restaurado.":"Card movido para Cards removidos.");
      await painel.recarregar().catch(()=>painel.avisar("Alteração salva. Atualize a página."));
    } catch(e) {falharCard(e instanceof Error?e.message:"Confira o card antes de repetir.");ocupar(false);}
  }
  const somenteFoto = p?.status === "adotado";
  async function salvarFoto() {
    if (!p || !revision || ocupado || !previa) return;
    ocupar(true);
    avisarFoto("Enviando foto…");
    try {
      const [tipo, dados] = previa.split(",");
      const arquivo = new Blob([Uint8Array.from(atob(dados), c=>c.charCodeAt(0))],
        {type:tipo.slice(5).split(";")[0]});
      const resposta = await requisicaoAutorizada("/api/fotos?animal="+encodeURIComponent(p.id), {
        method:"POST", body:arquivo,
        headers:{"Content-Type":arquivo.type,"If-Sheet-Match":revision,"X-Foto-Anterior":imagem}
      });
      const resultado = await resposta.json();
      if (!resposta.ok || !resultado.url) throw new Error(resultado.erro || "Não foi possível salvar a foto.");
      atualizarImagem(resultado.url);
      mostrar("");
      avisarFoto("Foto salva.");
      await painel.recarregar().catch(()=>avisarFoto("Foto salva. Atualize o painel para vê-la na lista."));
    } catch (e) {
      avisarFoto(e instanceof Error ? e.message : "Não foi possível salvar a foto.");
    } finally { ocupar(false); }
  }
  const [species, especie] = useState(p?.species ?? "Gato");
  const gato = species === "Gato";
  const campos: Record<string,[string,string | undefined]> = {
    color:["Cor",p?.color], age:["Idade",p?.age], gender:["Sexo",p?.gender],
    conditions:["Saúde",p?.conditions], notes:["Situação",p?.notes],
    contato:["Contato",gato ? p?.contato : p?.responsavel],
    ...(gato ? {responsavel:["Responsável",p?.responsavel] as [string,string|undefined]} : {})
  };
  return <>
    <CabecalhoDialogo icon={PawPrint} title={p ? "Editar animal" : "Cadastrar animal"}
      subtitle={p ? p.name+" · "+p.code : "Planilha oficial"} />
    <form className="modal-form ficha-oficial" onSubmit={async e=>{
      e.preventDefault();
      if (ocupado || somenteFoto || previa) return;
      const validar = (e.nativeEvent as SubmitEvent).submitter?.id !== "salvar-animal";
      if (p && revision !== painel.versaoPlanilha)
        return informar("A planilha mudou. Feche e abra a ficha novamente.");
      const fields = Object.fromEntries(Array.from(new FormData(e.currentTarget),([k,v])=>[k,String(v).trim()])
        .filter(([k,v])=>v !== (campos[k]?.[1] ?? "").trim().replace(/\r\n?/g,"\n")));
      if (!Object.keys(fields).length) return informar("Nenhuma alteração.");
      if (Object.values(fields).includes("")) return informar("Não é permitido apagar dados existentes.");
      ocupar(true);
      try {
        const resposta = await requisicaoAutorizada(validar ? "/api/validar-animal" : "/api/animais",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({species,id:p?.id ?? "",revision:p ? revision : painel.versaoPlanilha || revision,fields})});
        const resultado = await resposta.json();
        if (!resposta.ok || !resultado.row) throw new Error(resultado.erro || "Confira a planilha antes de repetir.");
        if (validar) {
          ocupar(false);
          return informar(resultado.simulado ? "Linha e colunas conferidas com a planilha. Nada foi salvo." : "Validação não confirmada.");
        }
        painel.abrirJanela(null);
        painel.avisar("Animal salvo na planilha.");
        await painel.recarregar().catch(()=>painel.avisar("Salvo. Atualize o painel para ver a ficha."));
      } catch (e) { informar(e instanceof Error ? e.message : "Confira a planilha antes de repetir."); ocupar(false); }
    }}>
      {p && <section style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:16,padding:16,borderRadius:16,background:"#f0f7f4"}}>
        <div style={{width:96,height:96,overflow:"hidden",borderRadius:12,display:"grid",placeItems:"center",background:"white"}}>
          {previa ? <img src={previa} alt="Prévia da foto" style={{width:96,height:96,objectFit:"cover"}}/> : <FotoAnimal pet={{...p,image:imagem}}/>}
        </div>
        <div style={{flex:"1 1 210px",display:"grid",gap:8}}>
          <strong>Foto de {p.name}</strong>
          <small>JPG, PNG ou WebP · A foto fica só no painel.</small>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <input hidden id="foto-oficial" type="file" accept="image/jpeg,image/png,image/webp" disabled={ocupado}
              onChange={async e=>{
                const arquivo=e.target.files?.[0];
                e.target.value="";
                if (!arquivo) return;
                ocupar(true);
                mostrar("");
                avisarFoto("Preparando foto…");
                try { mostrar(await comprimirFoto(arquivo)); avisarFoto(""); }
                catch(e) { avisarFoto(e instanceof Error ? e.message : "Escolha outra imagem."); }
                finally { ocupar(false); }
              }}/>
            <button type="button" className="outline-btn" disabled={ocupado || !revision}
              onClick={()=>document.getElementById("foto-oficial")?.click()}>
              <ImageUp size={16}/>{previa ? "Escolher outra" : imagem ? "Trocar foto" : "Adicionar foto"}
            </button>
            {previa && <>
              <button type="button" disabled={ocupado} className="primary-btn" onClick={salvarFoto}>Salvar foto</button>
              <button type="button" disabled={ocupado} className="outline-btn" onClick={()=>{mostrar("");avisarFoto("");}}>Cancelar foto</button>
            </>}
          </div>
          <small role="status">{avisoFoto}</small>
        </div>
      </section>}
      {!somenteFoto && <>
      <div className="aba-animal"><Sheet size={18}/><div><strong>Dados da planilha</strong><small>Aba {gato ? "GATOS DISPONÍVEIS" : "CÃES"}</small></div></div><p className="dica-animal">Cor, idade, saúde e situação aceitam mais de uma opção.</p>
      <div className="form-grid">
        {!p && <>
          <label className="field">Espécie<select value={species} onChange={e=>especie(e.target.value as typeof species)}>
            <option>Gato</option><option>Cachorro</option></select></label>
          <Campo required name="name" label={gato ? "Nome" : "Nome / porte"} />
          <label className="field">Disponibilidade<select name="status" defaultValue="NA FILA">
            <option>NA FILA</option><option>IMEDIATO</option><option>INDISPONÍVEL</option></select></label>
        </>}
        {Object.entries(campos).map(([k,[label,v]])=>ehCampoAnimalPlanilha(k)
          ? <CampoDaPlanilha key={k+species} campo={k} label={label} valor={v} gato={gato}/>
          : <label key={k} className="field">{label}
            <textarea rows={1} name={k} defaultValue={v} maxLength={3000}/></label>)}
      </div>

      <div className="modal-footer">
        <button type="submit" id="validar-animal" disabled={!!previa || ocupado || !painel.escritaAnimais || !revision} className="outline-btn">Validar sem salvar</button>
        <button id="salvar-animal" disabled={!!previa || ocupado || !painel.escritaAnimais || !revision} className="primary-btn">
        <Save size={16}/>Salvar na planilha</button></div>
      </>}
      {erro && <p role="alert">{erro}</p>}
    </form>
    {p && painel.escritaAnimais && <section className="ajuste-card">
      <header><PanelsTopLeft size={19}/><strong>Card do animal</strong><span>Só no painel</span></header>
      <div className="origem-card"><Sheet size={15}/><span>Nome na planilha</span><strong>{p.nomeOriginal||p.name}</strong></div>
      <label className="field">Nome de exibição
        <input value={nomeCard} maxLength={150} onChange={e=>renomear(e.target.value)}/>
      </label>
      <div className="acoes-card">
        <button type="button" className="outline-btn" data-remover={!p.cardOculto} disabled={ocupado}
          onClick={()=>confirmar("visibilidade")}>{p.cardOculto?<RotateCcw size={15}/>:<EyeOff size={15}/>}{p.cardOculto?"Restaurar card":"Remover card"}</button>
        <button type="button" className="primary-btn" disabled={ocupado||!nomeCard.trim()||nomeCard.trim()===p.name}
          onClick={()=>confirmar("nome")}><Pencil size={15}/>Salvar nome</button>
      </div>
      <Dialog.Root open={!!acaoCard} onOpenChange={aberto=>{if(!aberto&&!ocupado){confirmar(null);falharCard("");}}}>
        <Dialog.Portal>
          <Dialog.Overlay className="fundo-card"/>
          <Dialog.Content className="confirmar-card" onEscapeKeyDown={e=>{if(ocupado)e.preventDefault();}}>
            <span data-remover={remover}><Icone size={22}/></span>
            <Dialog.Title>{acaoCard==="nome"?"Alterar nome de exibição?":remover?"Remover card da lista?":"Restaurar card?"}</Dialog.Title>
            <Dialog.Description asChild><div>
              <strong>{p.name} · {p.code}</strong>
              <p>{acaoCard==="nome"?<>O nome no painel passará a ser <b>{nomeCard.trim()}</b>.</>:remover?<>O card sairá de <b>Nossos animais</b>. Você pode restaurá-lo em <b>Cards removidos</b>.</>:"O card voltará a aparecer em Nossos animais."}</p>
              <p>A planilha, os vínculos e o histórico serão mantidos.</p>
              <small>Ao confirmar, você perderá outras alterações que ainda não salvou nesta ficha.</small>
            </div></Dialog.Description>
            {falhaCard && <p role="alert">{falhaCard}</p>}
            <div className="acoes-card">
              <Dialog.Close asChild><button type="button" disabled={ocupado} className="outline-btn">Cancelar</button></Dialog.Close>
              <button type="button" className="primary-btn" data-remover={remover} disabled={ocupado}
                onClick={()=>acaoCard && ajustarCard(acaoCard)}>{ocupado?"Salvando…":rotulo}</button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>}
  </>;
}

function CampoDaPlanilha({campo,label,valor,gato}: {
  campo: CampoAnimalPlanilha; label: string; valor?: string; gato: boolean;
}) {
  const opcoes = opcoesDoAnimal(campo,gato);
  const inicial = (valor ?? "").trim();
  const partes = inicial.split(/[,;\n]+/).map(v=>v.trim()).filter(Boolean);
  const [selecionadas, selecionar] = useState<string[]>(partes);
  const [alterado, marcarAlteracao] = useState(false);
  const disponiveis = [...opcoes, ...partes.filter(v=>!opcoes.includes(v))];
  if (campo === "gender") return <label className="field">{label}
    <select name={campo} defaultValue={inicial}>
      <option value="">Selecione</option>
      {[...new Set([...opcoes,...(inicial ? [inicial] : [])])].map(v=><option key={v}>{v}</option>)}
    </select>
  </label>;
  return <div className="field animal-opcoes">
    <span>{label}</span>
    <input type="hidden" name={campo} value={alterado ? selecionadas.join(", ") : inicial}/>
    <details>
      <summary aria-label={label + ": selecionar opções"}>
        {selecionadas.length ? <span title={selecionadas.join(", ")} className="animal-opcoes-resumo">{selecionadas.join(", ")}</span> : "Selecione uma ou mais opções"}
      </summary>
      <div className="animal-opcoes-lista" role="group" aria-label={label}>
        {disponiveis.map(v=><label key={v}>
          <input type="checkbox" checked={selecionadas.includes(v)} onChange={e=>{
            const marcado = e.target.checked;
            marcarAlteracao(true);
            selecionar(anterior=>marcado ? [...anterior,v] : anterior.filter(item=>item!==v));
          }}/><span>{v}</span>
        </label>)}
      </div>
    </details>

  </div>;
}
