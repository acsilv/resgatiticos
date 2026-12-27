import type { Animal, Cadastro } from "./modelos";
import { diaBrasilia } from "./auditoria";
export function mesesDeAdocao(d: Cadastro, hoje = diaBrasilia()) {
  const [ano, mes] = hoje.split("-").map(Number);
  const especies = new Map(d.pets.map((p) => [p.id, p.species]));
  return Array.from({ length: 6 }, (_, i) => {
    const inicio = new Date(Date.UTC(ano, mes - 6 + i, 1)),
      key = inicio.toISOString().slice(0, 7);
    const concluidas = d.adoptions.filter(
      (a) => a.status === "concluida" && a.adoptedAt.slice(0, 7) === key,
    );
    return {
      key,
      label: inicio.toLocaleDateString("pt-BR", {
        month: "short",
        timeZone: "UTC",
      }),
      count: concluidas.length,
      gatos: concluidas.filter((a) => (a.registroPosAdocao?.especie ?? especies.get(a.petId)) === "Gato").length,
      caes: concluidas.filter((a) => (a.registroPosAdocao?.especie ?? especies.get(a.petId)) === "Cachorro").length,
      semEspecie: concluidas.filter((a) => !(a.registroPosAdocao?.especie ?? especies.get(a.petId))).length,
    };
  });
}
export function esperaPorAdocao(d: Cadastro, hoje = diaBrasilia()) {
  const disponiveis = d.pets.filter((p) => p.status === "disponivel");
  const animais = disponiveis
    .filter((p) => esperaLonga(p, hoje))
    .map((p) => ({
      animal: p,
      dias: (Date.parse(hoje) - Date.parse(p.entrada!)) / 86400000,
    }))
    .sort((a, b) => b.dias - a.dias);
  return { animais, semData: disponiveis.filter((p) => !p.entrada).length };
}

export function esperaLonga(animal: Animal, hoje = diaBrasilia()) {
  return animal.status === "disponivel" && Boolean(animal.entrada) &&
    (Date.parse(hoje) - Date.parse(animal.entrada!)) / 86400000 > 30;
}

type Contagem = {key:string;count:number;gatos:number;caes:number;semEspecie:number};
const vazio=(key:string):Contagem=>({key,count:0,gatos:0,caes:0,semEspecie:0});
export function adocoesDiarias(d:Cadastro){
  const especies=new Map(d.pets.map(p=>[p.id,p.species]));
  const dias=new Map<string,Contagem>();
  for(const a of d.adoptions){
    const key=a.adoptedAt?.slice(0,10);
    if(a.status!=="concluida" || !key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    const dia=dias.get(key)??vazio(key);
    const especie=a.registroPosAdocao?.especie??especies.get(a.petId);
    dia.count++;
    dia[especie==="Gato"?"gatos":especie==="Cachorro"?"caes":"semEspecie"]++;
    dias.set(key,dia);
  }
  return [...dias.values()];
}

export function relatorioEntre(dias:Contagem[],inicio:string,fim:string,hoje:string){
  const meses=new Map<string,Contagem>();
  const cursor=new Date(inicio.slice(0,7)+"-01T00:00:00Z");
  while(cursor.toISOString().slice(0,7)<=fim.slice(0,7)){
    const key=cursor.toISOString().slice(0,7);
    meses.set(key,vazio(key));
    cursor.setUTCMonth(cursor.getUTCMonth()+1);
  }
  for(const d of dias){
    if(d.key<inicio || d.key>fim) continue;
    const m=meses.get(d.key.slice(0,7));
    if(m) for(const campo of ["count","gatos","caes","semEspecie"] as const)m[campo]+=d[campo];
  }
  return [...meses.values()].map(m=>{
    const ultimo=new Date(m.key+"-01T00:00:00Z");
    ultimo.setUTCMonth(ultimo.getUTCMonth()+1,0);
    return {...m,parcial:inicio>m.key+"-01" || fim<ultimo.toISOString().slice(0,10) || m.key===hoje.slice(0,7)};
  });
}
