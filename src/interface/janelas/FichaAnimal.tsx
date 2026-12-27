import {
  dataDeSaida,
  faixaDoAnimal,
  desconhecido,
} from "@/dominio/catalogoAnimal";
import { formatarData } from "@/dominio/formatacao";
import type { Painel } from "../usarPainel";

import { ArrowRight, Edit3 } from "lucide-react";

import { FotoAnimal, Informacao } from "@/interface/componentes";

import { petStatus, statusColor } from "@/interface/catalogo";
import { InteresseAnimal } from "./InteresseAnimal";

export function FichaAnimal(painel: Painel) {
  const { data, modal, abrirJanela } = painel;
  if (!modal) return null;
  if (modal.type === "petDetail") {
    const p = data.pets.find((x) => x.id === modal.item.id) || modal.item;
    return (
      <>
        <div className="detail-photo">
          <FotoAnimal pet={p} full />
          <span className={`badge ${statusColor[p.status]}`}>
            {petStatus[p.status]}
          </span>
        </div>
        <div className="detail-content">
          <span className="eyebrow">
            {p.code} · {p.species}
          </span>
          <h2>{p.name}</h2>
          <p>{p.notes}</p>
          {painel.somenteLeitura && painel.podeGerenciar("triagens") &&
            (p.status==="disponivel" || p.status==="reservado") &&
            <InteresseAnimal key={p.id} painel={painel} animal={p}/>}
          {[
            {
              titulo: "Identidade",
              campos: [
                ["ID", p.code],
                ["Espécie", p.species],
                ["Raça", p.breed],
                ["Sexo", p.gender],
                ["Cor ou padrão", p.color],
                ["Idade", p.age],
                ["Faixa etária", faixaDoAnimal(p)],
              ],
            },
            {
              titulo: "Saúde",
              campos: [
                ["Castrado", p.castrado],
                ...(p.species === "Gato"
                  ? [
                      ["FIV", p.fiv],
                      ["FeLV", p.felv],
                    ]
                  : []),
                ["Condições", p.conditions],
                ...(p.tests && p.tests!==p.conditions ? [["Outros testes",p.tests]] : []),
              ],
            },
            {
              titulo: "Vacinação",
              campos: [["Vacinas registradas", p.vaccines]],
            },
            {
              titulo: "Acolhimento e adoção",
              campos: [
                ["Situação", p.situacoes?.join(" · ")],
                ["Taxa de adoção", p.adocaoEspecial ? "Dispensada · adoção especial" : "Aplicável"],
                ["Entrada", p.entrada && formatarData(p.entrada)],
                [
                  "Saída por adoção",
                  dataDeSaida(p, painel.completed)
                    ? formatarData(dataDeSaida(p, painel.completed))
                    : p.status === "adotado"
                      ? desconhecido
                      : "—",
                ],
                ["Lar temporário", p.foster],
                ["Responsável", p.responsavel],
                ["Contato do responsável", p.contato],
              ],
            },
          ].map((secao) => (
            <section className="secao-ficha" key={secao.titulo}>
              <h3>{secao.titulo}</h3>
              <div className="detail-grid">
                {secao.campos.map(([rotulo, valor]) => (
                  <Informacao
                    key={rotulo}
                    label={rotulo!}
                    value={valor || desconhecido}
                  />
                ))}
              </div>
            </section>
          ))}
          <div className="modal-footer">
            {(painel.somenteLeitura ? painel.escritaAnimais && /^sheet-[gc]-\d+$/.test(p.id) : painel.podeGerenciar("animais")) && <button
              className="outline-btn"
              onClick={() => abrirJanela({ type: "petEdit", item: p })}
            >
              <Edit3 size={16} /> Editar perfil
            </button>}
            {!painel.somenteLeitura && p.status === "disponivel" && painel.podeGerenciar("triagens") && (
              <button
                className="primary-btn"
                onClick={() =>
                  abrirJanela({ type: "application", petId: p.id })
                }
              >
                Iniciar candidatura <ArrowRight size={16} />
              </button>
            )}
          </div>
        </div>
      </>
    );
  }
  return null;
}
