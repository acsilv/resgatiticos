import { requisicaoAutorizada } from "./autenticacao";

export async function prepararTermo(file:File):Promise<Blob> {
  if(file.size>12_000_000) throw Error("Escolha um arquivo de até 12 MB.");
  let pdf:Blob=file;
  if (file.type==="image/jpeg" || file.type==="image/png" || file.type==="image/webp") {
    const imagem=await createImageBitmap(file);
    try {
      const escala=Math.min(1,1600/Math.max(imagem.width,imagem.height));
      const canvas=document.createElement("canvas");
      canvas.width=Math.round(imagem.width*escala);
      canvas.height=Math.round(imagem.height*escala);
      const ctx=canvas.getContext("2d");
      if(!ctx) throw Error("Não foi possível preparar a imagem.");
      ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(imagem,0,0,canvas.width,canvas.height);
      const {jsPDF}=await import("jspdf");
      const doc=new jsPDF({orientation:canvas.width>canvas.height?"landscape":"portrait",unit:"px",format:[canvas.width,canvas.height]});
      doc.addImage(canvas.toDataURL("image/jpeg",0.85),"JPEG",0,0,canvas.width,canvas.height);
      pdf=doc.output("blob");
    } finally { imagem.close(); }
  } else if(file.type!=="application/pdf") throw Error("Selecione um PDF ou uma imagem.");
  if(pdf.size>4_000_000) throw Error("O PDF final deve ter até 4 MB.");
  const {pdfValido}=await import("../dominio/pdfValido");
  if(!await pdfValido(new Uint8Array(await pdf.arrayBuffer())))
    throw Error("PDF inválido, incompleto ou protegido por senha. Escolha outro arquivo.");
  return pdf;
}

export async function enviarTermo(file:File,codigo:string,pago:string,anterior?:{adocao:string;animal:string;data:string}):Promise<string> {
  const pdf=await prepararTermo(file);
  const r=await requisicaoAutorizada("/api/termos-adocao"+(anterior?"/concluidas":"")+"?"+new URLSearchParams({formulario:codigo,pago,...anterior}),{
    method:"POST",headers:{"Content-Type":"application/pdf"},body:pdf
  });
  const dados=await r.json();
  if(!r.ok || !dados.id) throw Error(dados.erro||"Não foi possível salvar o termo.");
  return dados.id;
}
