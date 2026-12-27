import type { Animal } from "./modelos";

export function proximoCodigoAnimal(animais: Animal[], especie: string) {
  const prefixo = especie === "Gato" ? "RES-G-" : "RES-C-";
  let ultimo = 0;
  for (const animal of animais) {
    if (!animal.code.startsWith(prefixo)) continue;
    const numero = Number(animal.code.slice(prefixo.length));
    if (Number.isSafeInteger(numero)) ultimo = Math.max(ultimo, numero);
  }
  return prefixo + String(ultimo + 1).padStart(4, "0");
}
