import type { Cadastro, Candidatura } from "./modelos";

export const aberta = (a: Candidatura) => ["nova","triagem","ajustes","reformulada"].includes(a.status);
export const chaveAnimal = (nome: string) => nome.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");

// D1 usa UTC e o carimbo do Forms está no horário de Brasília.
export function arquivoVigente(a: Candidatura | undefined, instante: string) {
  if (!a?.createdAt || !a.horaRecebimento) return true;
  const envio = Date.parse(a.createdAt+"T"+a.horaRecebimento+"-03:00");
  const decisao = Date.parse(instante.replace(" ","T")+"Z");
  return !(decisao < envio);
}

export function aplicarArquivos(dados: Cadastro, arquivos: Set<string>) {
  const grupos=new Map<string,Set<string>>();
  for(const d of dados.adoptions) if(d.applicationId && d.adoptedAt && d.petId && d.status==="concluida"){
    const grupo=grupos.get(d.applicationId) ?? new Set<string>();
    grupo.add(d.petId);
    grupos.set(d.applicationId,grupo);
  }
  const concluidas = new Map(dados.adoptions.filter(a => a.applicationId && a.adoptedAt && a.status === "concluida")
    .map(a => [a.applicationId,a]));
  for (const a of dados.applications) {
    if (!a.codigo) continue;
    const adocao = concluidas.get(a.id);
    if (adocao) {
      a.status = "adotada";
      if (adocao.petId) a.petId = adocao.petId;
      const grupo=grupos.get(a.id);
      if (grupo && grupo.size>1) a.animaisVinculados=[...grupo];
    } else if (aberta(a) && arquivos.has(a.codigo)) a.status = "arquivada";
  }
}
