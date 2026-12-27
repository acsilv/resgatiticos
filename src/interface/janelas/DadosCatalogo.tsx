import type { Animal } from "@/dominio/modelos";
import {
  cores,
  desconhecido,
  faixaDoAnimal,
  faixas,
  listarCores,
  opcoesBinarias,
  situacoes,
  testes,
} from "@/dominio/catalogoAnimal";
import { Campo, Seletor } from "../componentes";
import { dataRelativa } from "@/dominio/formatacao";
export function DadosCatalogo({
  animal,
  especie,
}: {
  animal?: Animal;
  especie: string;
}) {
  const existentes = listarCores(animal);
  return (
    <>
      <fieldset className="escolhas">
        <legend>Situação</legend>
        {situacoes.map((s) => (
          <label key={s}>
            <input
              type="checkbox"
              name="situacoes"
              value={s}
              defaultChecked={
                animal ? animal.situacoes?.includes(s) : s === "Procurando lar"
              }
            />
            {s}
          </label>
        ))}
      </fieldset>
      <fieldset className="escolhas">
        <legend>Cores e padrões</legend>
        {cores.map((c) => (
          <label key={c}>
            <input
              type="checkbox"
              name="cores"
              value={c}
              defaultChecked={existentes.includes(c)}
            />
            {c}
          </label>
        ))}
        <Campo
          name="outraCor"
          label="Outras cores (separadas por vírgula)"
          defaultValue={existentes.filter((c) => !cores.includes(c)).join(", ")}
        />
      </fieldset>
      <Seletor
        name="faixa"
        label="Faixa etária"
        options={[desconhecido, ...faixas]}
        defaultValue={animal ? faixaDoAnimal(animal) : desconhecido}
      />
      <Seletor
        name="castrado"
        label="Castrado?"
        options={[desconhecido, ...opcoesBinarias]}
        defaultValue={animal?.castrado}
      />
      {especie === "Gato" &&
        (["fiv", "felv"] as const).map((c) => (
          <Seletor
            key={c}
            name={c}
            label={c === "fiv" ? "FIV" : "FeLV"}
            options={[desconhecido, ...testes]}
            defaultValue={animal?.[c]}
          />
        ))}
      <Campo
        name="responsavel"
        label="Pessoa responsável"
        defaultValue={animal?.responsavel}
      />
      <Campo
        name="contato"
        type="tel"
        label="Contato do responsável"
        defaultValue={animal?.contato}
      />
      <Campo
        name="entrada"
        type="date"
        label="Data de entrada"
        required={!animal}
        defaultValue={animal ? animal.entrada : dataRelativa()}
      />
    </>
  );
}
