import type { Painel } from "../usarPainel";

import { CalendarCheck2, Save } from "lucide-react";
import { dataRelativa } from "@/dominio/formatacao";
import { marcosAcompanhamento, rotuloMarco } from "@/dominio/notificacoes";
import { useEffect, useState } from "react";

import {
  CabecalhoDialogo,
  Campo,
  Seletor,
  CampoTexto,
} from "@/interface/componentes";

export function RegistroMensal(painel: Painel) {
  const {
    data,
    modal,
    abrirJanela,
    buscarAnimal,
    buscarCandidatura,
    completed,
    salvarAcompanhamento,
  } = painel;
  const elegiveis = completed.filter((adocao) => marcosAcompanhamento(adocao.adoptedAt, data.followups.filter((item) => item.adoptionId === adocao.id)).some((marco) => !marco.registro && marco.data <= dataRelativa()));
  const [adocaoId, escolherAdocao] = useState(modal?.type === "followup" ? modal.item?.adoptionId || modal.adoptionId || elegiveis[0]?.id || "" : "");
  useEffect(() => { if (modal?.type === "followup") escolherAdocao(modal.item?.adoptionId || modal.adoptionId || elegiveis[0]?.id || ""); }, [modal?.type, modal?.type === "followup" ? modal.item?.id : undefined, modal?.type === "followup" ? modal.adoptionId : undefined]);
  if (!modal) return null;
  if (modal.type === "followup") {
    const f = modal.item;
    const adocao = completed.find((item) => item.id === adocaoId);
    const marcos = marcosAcompanhamento(adocao?.adoptedAt ?? "", data.followups.filter((item) => item.adoptionId === adocaoId));
    const disponiveis = marcos.filter((item) => (item.registro?.id === f?.id) || (!item.registro && item.data <= dataRelativa()));
    return (
      <>
        <CabecalhoDialogo
          icon={CalendarCheck2}
          title={f ? "Editar acompanhamento" : "Registrar acompanhamento"}
          subtitle="Conte como está a adaptação do animal no novo lar."
        />
        <form
          className="modal-form"
          onSubmit={(e) => {
            e.preventDefault();
            salvarAcompanhamento(new FormData(e.currentTarget), f);
          }}
        >
          <div className="form-grid">
            <label className="field wide">Adoção<select name="adoptionId" value={adocaoId} onChange={(e) => escolherAdocao(e.target.value)} disabled={Boolean(f)} required>{(f ? completed : elegiveis).map((a) => <option key={a.id} value={a.id}>{buscarAnimal(a.petId)?.name} · {buscarCandidatura(a.applicationId)?.name}</option>)}</select>{f && <input type="hidden" name="adoptionId" value={adocaoId} />}</label>
            <Seletor key={adocaoId} name="marcoMeses" label="Etapa do acompanhamento" options={disponiveis.map((item) => String(item.meses))} labels={disponiveis.map((item) => `${rotuloMarco(item.meses)} · ${item.data.split("-").reverse().join("/")}`)} defaultValue={String(f?.marcoMeses ?? disponiveis[0]?.meses ?? "")} wide />
            <Campo
              name="date"
              label="Data do contato"
              type="date"
              required
              defaultValue={f?.date || dataRelativa()}
            />
            <input type="hidden" name="volunteerId" value={adocao?.followupVolunteerId ?? painel.activeUser.id} />
            <Seletor
              name="contact"
              label="Canal"
              options={["Mensagem", "Ligação", "Visita", "Vídeo"]}
              defaultValue={f?.contact}
            />
            <Campo
              name="wellbeing"
              label="Como está o animal?"
              required
              defaultValue={f?.wellbeing}
              wide
            />
            <Campo
              name="issues"
              label="Problemas ou pendências"
              defaultValue={f?.issues}
              wide
            />
            <CampoTexto
              name="notes"
              label="Observações"
              defaultValue={f?.notes}
            />
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="outline-btn"
              onClick={() => abrirJanela(null)}
            >
              Cancelar
            </button>
            <button className="primary-btn">
              <Save size={16} /> Salvar acompanhamento
            </button>
          </div>
        </form>
      </>
    );
  }
  return null;
}
