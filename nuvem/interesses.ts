import type { Cadastro, Candidatura, Animal } from "../src/dominio/modelos";
import { aceitaInteresse } from "../src/dominio/interesse";
import { normalizar } from "../src/dominio/catalogoAnimal";
import { chaveFoto } from "./vinculo-foto";

export function identidade(a:Candidatura) {
  return JSON.stringify([normalizar(a.name),a.createdAt,normalizar(a.email)]);
}

export function aplicarInteresses(dados:Cadastro, registros:{formulario:string;candidato:string;ficha:string}[]) {
  if (!registros.length) return;
  const animais = new Map<string,Animal|null>();
  for (const p of dados.pets) {
    const chave = chaveFoto(p);
    animais.set(chave, animais.has(chave) ? null : p);
  }
  const interesses = new Map<string,typeof registros>();
  for(const r of registros) {
    const grupo=interesses.get(r.formulario) ?? [];
    grupo.push(r);
    interesses.set(r.formulario,grupo);
  }
  const adocoes = new Set(dados.adoptions.map(d=>d.applicationId));
  for (const a of dados.applications) {
    const grupo = a.codigo && interesses.get(a.codigo);
    if (!grupo || adocoes.has(a.id)) continue;
    const chave=identidade(a);
    const ids=grupo.flatMap(r=>{
      const p=animais.get(r.ficha);
      return p && r.candidato===chave && aceitaInteresse(a,p) ? [p.id] : [];
    });
    if (ids.length) {
      a.animaisVinculados = ids;
      a.petId = ids[0];
      a.interesseConfirmado = true;
    }
  }
}
