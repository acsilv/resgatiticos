import { diaBrasilia } from "@/dominio/auditoria";
import { adocoesDiarias, relatorioEntre } from "@/dominio/indicadores";
import { useState } from "react";
import type { Painel } from "./usarPainel";
import { Download, Cat, Dog, PawPrint, HeartHandshake } from "lucide-react";
import "./relatorio-geral.css";

const mes = (key: string) =>
  new Date(key + "-01T12:00:00Z")
    .toLocaleDateString("pt-BR", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    })
    .replace(". de ", " ");
export function RelatorioGeral({ painel }: { painel: Painel }) {
  const hoje = diaBrasilia();
  const [inicio, definirInicio] = useState(() => painel.monthly[0].key + "-01");
  const [fim, definirFim] = useState(hoje);
  const [ocupado, aguardar] = useState(false);
  const dias =
    painel.resumoServidor?.dias ??
    (!painel.compartilhado ? adocoesDiarias(painel.data) : undefined);
  if (!dias) return <p>Relatório geral indisponível. Atualize o painel.</p>;
  const erro =
    !inicio || !fim
      ? "Preencha as duas datas."
      : inicio < "1900-01-01" || inicio.length !== 10 || fim.length !== 10
        ? "Confira o ano das datas."
        : inicio > fim
          ? "A data inicial deve ser anterior ou igual à final."
          : fim > hoje
            ? "Escolha uma data final até hoje."
            : "";
  const meses = erro ? [] : relatorioEntre(dias, inicio, fim, hoje);
  const intervalo = [inicio, fim]
    .map((d) => d.split("-").reverse().join("/"))
    .join(" a ");
  const soma = (campo: "count" | "gatos" | "caes" | "semEspecie") =>
    meses.reduce((s, m) => s + m[campo], 0);
  const total = soma("count");
  const indicadores = [
    { nome: "Adoções", valor: total, Icone: HeartHandshake },
    { nome: "Gatos", valor: soma("gatos"), Icone: Cat },
    { nome: "Cães", valor: soma("caes"), Icone: Dog },
    {
      nome: "Sem espécie informada",
      valor: soma("semEspecie"),
      Icone: PawPrint,
    },
  ];
  const fechados = meses.filter((m) => !m.parcial);
  const media = fechados.length
    ? (
        fechados.reduce((s, m) => s + m.count, 0) / fechados.length
      ).toLocaleString("pt-BR", {
        maximumFractionDigits: 1,
      })
    : "—";
  const pico = Math.max(...meses.map((m) => m.count), 1);
  const nota =
    "Mês parcial. A média considera apenas meses completos e encerrados. Registros sem data de adoção ficam fora do relatório.";
  async function baixar() {
    aguardar(true);
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF();
      pdf.setFillColor("#115c5e").rect(0, 0, 210, 50, "F");
      pdf.setTextColor("#ffffff").setFontSize(12).text("RESGATITICOS", 16, 15);
      pdf.setFontSize(21).text("Relatório geral de adoções", 16, 30);
      pdf.setFontSize(11).text(intervalo, 16, 41);
      indicadores.forEach(({ nome, valor }, i) => {
        const x = 16 + i * 45;
        pdf.setFillColor("#e8f4f0").roundedRect(x, 59, 43, 26, 2, 2, "F");
        pdf
          .setTextColor("#155959")
          .setFontSize(9)
          .text(nome, x + 3, 67);
        pdf.setFontSize(17).text(String(valor), x + 3, 79);
      });
      pdf
        .setFontSize(12)
        .text("Média mensal nos meses encerrados: " + media, 16, 99);
      const cabecalho = () =>
        pdf
          .setTextColor("#155959")
          .setFontSize(10)
          .text("Mês", 16, 115)
          .text("Gatos", 120, 115)
          .text("Cães", 140, 115)
          .text("Sem espécie", 156, 115)
          .text("Total", 185, 115);
      cabecalho();
      meses.forEach((m, i) => {
        if (i && i % 10 === 0) {
          pdf.addPage();
          pdf.setFontSize(17).text("Resgatiticos · Adoções", 16, 25);
          pdf.setFontSize(11).text(intervalo, 16, 38);
          cabecalho();
        }
        const y = 128 + 14 * (i % 10);
        pdf
          .setTextColor("#213b3e")
          .text(mes(m.key) + (m.parcial ? " *" : ""), 16, y);
        pdf.setFillColor("#ebece8").rect(43, y - 4, 68, 4, "F");
        if (m.count)
          pdf
            .setFillColor("#19827d")
            .rect(43, y - 4, (68 * m.count) / pico, 4, "F");
        [m.gatos, m.caes, m.semEspecie, m.count].forEach((valor, j) =>
          pdf.text(String(valor), [125, 144, 166, 190][j], y, {
            align: "center",
          }),
        );
      });
      pdf.setFontSize(10).text("* " + nota, 16, 268, { maxWidth: 176 });
      pdf.save("Resgatiticos-adocoes-" + inicio + "-a-" + fim + ".pdf");
    } catch {
      painel.avisar("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      aguardar(false);
    }
  }
  return (
    <section className="panel geral-ong">
      <header>
        <div>
          <h2>Relatório geral de adoções</h2>
          <p>
            {erro ? "Adoções concluídas" : "Adoções concluídas · " + intervalo}
          </p>
        </div>
        <div className="geral-controles">
          <label>
            Data de início
            <input
              type="date"
              min="1900-01-01"
              max={hoje}
              value={inicio}
              onChange={(e) => definirInicio(e.target.value)}
            />
          </label>
          <label>
            Data de fim
            <input
              type="date"
              min={inicio || "1900-01-01"}
              max={hoje}
              value={fim}
              onChange={(e) => definirFim(e.target.value)}
            />
          </label>
          <button
            className="primary-btn"
            onClick={baixar}
            disabled={ocupado || !!erro}
          >
            <Download size={16} />
            {ocupado ? "Gerando…" : "Baixar PDF"}
          </button>
        </div>
      </header>
      {erro ? (
        <p role="alert">{erro}</p>
      ) : (
        <>
          <div className="geral-indicadores">
            {indicadores.map(({ nome, valor, Icone }, i) => (
              <div key={nome}>
                <span>
                  <Icone size={17} />
                  {nome}
                </span>
                <strong>{valor}</strong>
                {!!i && total > 0 && (
                  <small>
                    {(valor / total).toLocaleString("pt-BR", {
                      style: "percent",
                      maximumFractionDigits: 1,
                    })}
                  </small>
                )}
              </div>
            ))}
          </div>
          <header>
            <h3>Evolução mensal</h3>
            <span>
              {fechados.length ? (
                <>
                  Média mensal de <b>{media}</b> adoções
                </>
              ) : (
                "Sem mês completo para calcular a média"
              )}
            </span>
          </header>
          <div className="geral-linha geral-titulos">
            <span>Mês</span>
            <span>Gatos</span>
            <span>Cães</span>
            <span>Sem espécie</span>
            <span>Total</span>
          </div>
          {meses.map((m) => (
            <div key={m.key} className="geral-linha">
              <div>
                <span>
                  {mes(m.key)}
                  {m.parcial ? " *" : ""}
                </span>
                <div className="geral-trilho">
                  <div style={{ width: (100 * m.count) / pico + "%" }} />
                </div>
              </div>
              <span>{m.gatos}</span>
              <span>{m.caes}</span>
              <span>{m.semEspecie}</span>
              <strong>{m.count}</strong>
            </div>
          ))}
          <footer>* {nota}</footer>
        </>
      )}
    </section>
  );
}
