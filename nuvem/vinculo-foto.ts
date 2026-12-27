import type { Animal } from "../src/dominio/modelos";
import { normalizar } from "../src/dominio/catalogoAnimal";

// O código exibido depende da linha e pode mudar depois de uma ordenação.
export function chaveFoto(p: Animal) {
  return JSON.stringify([p.species,p.name,p.entrada,p.gender,p.color,p.responsavel]
    .map(v=>normalizar(v || "").replace(/\s+/g," ")));
}

export function fotosPorFicha(pets: Animal[], registros: {ficha:string;foto:string}[]) {
  const fotos = new Map(registros.map(r=>[r.ficha,r.foto]));
  const unicos = new Map<string,Animal|null>();
  for (const p of pets) {
    const id = chaveFoto(p);
    unicos.set(id,unicos.has(id)?null:p);
  }
  for (const [id,p] of unicos) {
    const foto = fotos.get(id);
    if (p && foto) p.image = "/api/fotos/"+foto;
  }
}
