import { Download,FileText } from "lucide-react";
import { useState,useEffect,useCallback } from "react";
import { requisicaoAutorizada } from "@/infraestrutura/autenticacao";

export function TermosAdocao({codigo,automatico=false}:{codigo:string;automatico?:boolean}) {
  const [lista,definir]=useState<{id:string;pago:string}[]>();
  const [erro,avisar]=useState("");
  const [ocupado,carregar]=useState(false);
  const consultar=useCallback(async()=>{
    carregar(true);avisar("");
    try {
      const r=await requisicaoAutorizada("/api/termos-adocao?"+new URLSearchParams({formulario:codigo}));
      if(!r.ok) throw Error();
      definir((await r.json()).termos);
    } catch {avisar("Não foi possível consultar os termos.");}
    finally {carregar(false);}
  },[codigo]);
  useEffect(()=>{if(automatico)void consultar()},[automatico,consultar]);
  async function baixar(id:string) {
    try {
      const r=await requisicaoAutorizada("/api/termos-adocao?id="+encodeURIComponent(id));
      if(!r.ok) throw Error();
      const url=URL.createObjectURL(await r.blob());
      const link=document.createElement("a");
      link.href=url;link.download="termo-adocao.pdf";link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),30000);
    } catch {avisar("Não foi possível baixar o termo.");}
  }
  return <section className="historico-triagem">
    <h3>Termo de adoção</h3>
    {ocupado && <small role="status">Consultando termo…</small>}
    {!lista && !ocupado && (!automatico || erro) && <button type="button" className="outline-btn" disabled={ocupado} onClick={consultar}>Consultar termo</button>}
    {lista?.length===0 && <small>Nenhum termo registrado no painel.</small>}
    {lista?.map(t=><div key={t.id} className="termo-consulta">
      <div className="termo-pagamento">
        <span>Taxa de adoção</span>
        <strong data-paga={t.pago==="Sim"}>{t.pago==="Sim"?"Paga":"Não paga"}</strong>
      </div>
      <div className="termo-documento">
        <span><FileText size={18} aria-hidden="true"/>Termo em PDF</span>
        <button type="button" className="outline-btn" onClick={()=>baixar(t.id)}>
          <Download size={16} aria-hidden="true"/>Baixar PDF
        </button>
      </div>
    </div>)}
    {erro && <small role="alert">{erro}</small>}
  </section>;
}
