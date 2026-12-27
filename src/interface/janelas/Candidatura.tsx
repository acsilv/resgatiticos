import type { Painel } from "../usarPainel";

import { Heart, Send } from "lucide-react";

import {
  CabecalhoDialogo,
  Campo,
  Seletor,
  CampoTexto,
} from "@/interface/componentes";

export function Candidatura(painel: Painel) {
  const { data, modal, abrirJanela, cadastrarCandidatura } = painel;
  if (!modal) return null;
  if (modal.type === "application") {
    return (
      <>
        <CabecalhoDialogo
          icon={Heart}
          title="Quero adotar"
          subtitle="Conte à equipe sobre você e o lar que pode oferecer."
        />
        <form
          className="modal-form"
          onSubmit={(e) => {
            e.preventDefault();
            cadastrarCandidatura(new FormData(e.currentTarget));
          }}
        >
          <div className="form-grid">
            <Seletor
              name="petId"
              label="Animal escolhido"
              options={data.pets
                .filter((p) => p.status === "disponivel")
                .map((p) => p.id)}
              labels={data.pets
                .filter((p) => p.status === "disponivel")
                .map((p) => `${p.name} · ${p.code}`)}
              defaultValue={modal.petId}
              wide
            />
            <Campo name="name" label="Nome completo" required />
            <Campo name="email" label="E-mail" type="email" required />
            <Campo name="cidade" label="Cidade do adotante" required />
            <Seletor
              name="temGato"
              label="Já tem gato?"
              options={["Não informado", "Sim", "Não"]}
            />
            <Campo name="phone" label="Telefone" required />
            <Seletor
              name="home"
              label="Tipo de moradia"
              options={["Casa", "Apartamento", "Outro"]}
            />
            <Seletor
              name="screens"
              label="Janelas e acessos protegidos?"
              options={["sim", "nao"]}
              labels={["Sim", "Ainda não"]}
            />
            <Campo
              name="experience"
              label="Experiência com animais"
              required
              wide
            />
            <CampoTexto
              name="motivation"
              label="Por que você quer adotar?"
              required
            />
          </div>
          <p className="form-hint">
            Esta é uma simulação. Não use informações pessoais reais.
          </p>
          <div className="modal-footer">
            <button
              type="button"
              className="outline-btn"
              onClick={() => abrirJanela(null)}
            >
              Cancelar
            </button>
            <button type="submit" className="primary-btn">
              <Send size={16} /> Enviar candidatura
            </button>
          </div>
        </form>
      </>
    );
  }
  return null;
}
