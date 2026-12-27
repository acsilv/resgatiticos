import type { Animal, Candidatura } from "./modelos";
import { aberta } from "./triagemLote";
import { normalizar } from "./catalogoAnimal";

export function aceitaInteresse(a:Candidatura, p:Animal) {
  const especie = normalizar(String(a.respostas?.especie || ""));
  return !!a.codigo && !a.arquivadaPainel && !a.nomeDivergente &&
    (aberta(a) || a.status==="aprovada") &&
    (p.status==="disponivel" || p.status==="reservado") &&
    !(["gato","gatos"].includes(especie) && p.species!=="Gato") &&
    !(["cao","caes","cachorro","cachorros"].includes(especie) && p.species==="Gato");
}
