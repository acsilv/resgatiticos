import { useState, useRef } from "react";
import { FileUp } from "lucide-react";
import { CabecalhoDialogo, Dialogo } from "./componentes";
import { enviarTermo } from "@/infraestrutura/termoAdocao";
import { TermosAdocao } from "./TermosAdocao";

export function TermoAnterior({
  codigo,
  animal,
  adocao,
  data,
  existente,
  salvo,
}: {
  codigo: string;
  animal: string;
  adocao: string;
  data: string;
  existente: boolean;
  salvo: (pago: string) => void;
}) {
  const [aberto, abrir] = useState(false),
    [pago, pagar] = useState(""),
    [arquivo, escolher] = useState<File>(),
    [ocupado, enviando] = useState(false),
    [erro, avisar] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const titulo = existente ? "Consultar termo" : "Anexar termo";
  function fechar() {
    if (!ocupado) {
      abrir(false);
      pagar("");
      escolher(undefined);
      avisar("");
    }
  }
  async function salvar() {
    if (!pago || !arquivo || ocupado) return;
    enviando(true);
    avisar("");
    try {
      await enviarTermo(arquivo, codigo, pago, { adocao, animal, data });
      salvo(pago);
      abrir(false);
      escolher(undefined);
      pagar("");
    } catch (e) {
      avisar(
        e instanceof Error ? e.message : "Não foi possível anexar o termo.",
      );
    } finally {
      enviando(false);
    }
  }
  return (
    <>
      <button type="button" className="outline-btn" onClick={() => abrir(true)}>
        <FileUp size={15} />
        {titulo}
      </button>
      {aberto && (
        <Dialogo titulo={titulo} onClose={fechar}>
          <CabecalhoDialogo
            title={titulo}
            subtitle={animal + " · " + codigo}
            icon={FileUp}
          />
          <div className="modal-form">
            {existente ? (
              <TermosAdocao codigo={codigo} automatico />
            ) : (
              <>
                <p>
                  O termo vale para todos os animais deste formulário. A data da
                  adoção e a planilha permanecem iguais.
                </p>
                <label className="field">
                  Taxa paga?
                  <select
                    disabled={ocupado}
                    value={pago}
                    onChange={(e) => pagar(e.target.value)}
                  >
                    <option value="">Selecione</option>
                    <option>Sim</option>
                    <option>Não</option>
                  </select>
                </label>
                <input
                  hidden
                  style={{ display: "none" }}
                  type="file"
                  ref={input}
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => escolher(e.target.files?.[0])}
                />
                <button
                  className="outline-btn"
                  disabled={ocupado}
                  type="button"
                  onClick={() => input.current?.click()}
                >
                  <FileUp size={16} />
                  {arquivo ? "Trocar arquivo" : "Anexar PDF ou foto"}
                </button>
                <small style={{ overflowWrap: "anywhere" }}>
                  {arquivo?.name ??
                    "PDF final de até 4 MB. Para assinaturas digitais, use o PDF original."}
                </small>
                {erro && <p role="alert">{erro}</p>}
              </>
            )}
          </div>
          <div className="modal-footer">
            <button className="outline-btn" disabled={ocupado} onClick={fechar}>
              {existente ? "Fechar" : "Cancelar"}
            </button>
            {!existente && (
              <button
                className="primary-btn"
                disabled={ocupado || !arquivo || !pago}
                onClick={salvar}
              >
                {ocupado ? "Salvando…" : "Salvar termo"}
              </button>
            )}
          </div>
        </Dialogo>
      )}
    </>
  );
}
