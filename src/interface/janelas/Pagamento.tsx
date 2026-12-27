import type { Painel } from "../usarPainel";
import { useState } from "react";
import { centavosDoValor, digitarCentavos, formatarCentavos } from "@/dominio/moeda";

import { HeartHandshake, Save } from "lucide-react";
import { dataRelativa } from "@/dominio/formatacao";

import { CabecalhoDialogo, Campo, Seletor } from "@/interface/componentes";

export function Pagamento(painel: Painel) {
  const {
    modal,
    abrirJanela,
    buscarAnimal,
    buscarCandidatura,
    buscarAdocao,
    registrarTaxa,
  } = painel;
  const [centavos, definirCentavos] = useState(() =>
    modal?.type === "fee" ? centavosDoValor(modal.item.fee) : 0,
  );
  if (!modal) return null;
  if (modal.type === "fee") {
    const a = buscarAdocao(modal.item.id) || modal.item;
    return (
      <>
        <CabecalhoDialogo
          icon={HeartHandshake}
          title="Taxa de adoção"
          subtitle={`${buscarAnimal(a.petId)?.name} · ${buscarCandidatura(a.applicationId)?.name}`}
        />
        <form
          className="modal-form"
          onSubmit={(e) => {
            e.preventDefault();
            registrarTaxa(new FormData(e.currentTarget), a);
          }}
        >
          <div className="form-grid">
            <label className="field">
              Valor em reais
              <input
                aria-label="Valor da taxa em reais"
                inputMode="numeric"
                autoComplete="off"
                value={formatarCentavos(centavos)}
                onKeyDown={(e) => {
                  if (/^\d$/.test(e.key)) {
                    e.preventDefault();
                    const selecionado = e.currentTarget.selectionStart === 0 && e.currentTarget.selectionEnd === e.currentTarget.value.length;
                    definirCentavos((atual) => Math.min(99999999999, (selecionado ? 0 : atual) * 10 + Number(e.key)));
                  } else if (e.key === "Backspace") {
                    e.preventDefault();
                    definirCentavos((atual) => Math.floor(atual / 10));
                  }
                }}
                onPaste={(e) => {
                  e.preventDefault();
                  definirCentavos(digitarCentavos(e.clipboardData.getData("text")));
                }}
                onChange={(e) => {
                  const evento = e.nativeEvent as InputEvent;
                  if (evento.inputType === "insertText" && /^\d$/.test(evento.data ?? ""))
                    definirCentavos((atual) => Math.min(99999999999, atual * 10 + Number(evento.data)));
                  else if (evento.inputType === "deleteContentBackward")
                    definirCentavos((atual) => Math.floor(atual / 10));
                }}
                required
              />
              <input type="hidden" name="fee" value={(centavos / 100).toFixed(2)} />
            </label>
            <Seletor
              name="feeStatus"
              label="Status"
              options={["pendente", "paga"]}
              labels={["Pendente", "Paga"]}
              defaultValue={a.feeStatus}
            />
            <Campo
              name="feeDate"
              label="Data do pagamento"
              type="date"
              defaultValue={a.feeDate || dataRelativa()}
              wide
            />
          </div>
          <p className="form-hint">
            Registro manual demonstrativo. Nenhum pagamento será cobrado.
          </p>
          <div className="modal-footer">
            <button
              type="button"
              className="outline-btn"
              onClick={() => abrirJanela(null)}
            >
              Cancelar
            </button>
            <button className="primary-btn">
              <Save size={16} /> Salvar taxa
            </button>
          </div>
        </form>
      </>
    );
  }
  return null;
}
