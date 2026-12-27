import { normalizarConquistas } from "@/dominio/gamificacao";
import type { Cadastro } from "@/dominio/modelos";
import { mesDaData, formatarData } from "@/dominio/formatacao";

const semAcentos = (texto: string) => String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export async function gerarRelatorio(data: Cadastro, volunteerId: string, selectedMonth: string, compartilhado: boolean, planilha = false) {
  const { jsPDF } = await import("jspdf");
  const voluntario = data.volunteers.find((v) => v.id === volunteerId);
  if (!voluntario) throw new Error("Voluntário não encontrado.");
  if (!/^\d{4}(-\d{2})?$/.test(selectedMonth)) throw new Error("Selecione um mês ou ano válido.");
  const noPeriodo = (valor?: string) => selectedMonth.length === 4 ? Boolean(valor?.startsWith(selectedMonth)) : mesDaData(valor) === selectedMonth;
  const conquistas = (planilha ? data.conquistas : normalizarConquistas(data).conquistas).filter((c) => c.voluntario === volunteerId && noPeriodo(c.instante));
  const registros = new Set(conquistas.map(c => c.registro));
  const triagens = data.applications.filter((a) => a.assignee === volunteerId && (planilha ? registros.has(a.id) : noPeriodo(a.screenedAt)));
  const adocoes = planilha ? [] : data.adoptions.filter((a) => a.status === "concluida" && a.volunteerId === volunteerId && noPeriodo(a.adoptedAt));
  const acompanhamentos = data.followups.filter((f) => f.status === "concluido" && f.volunteerId === volunteerId && (planilha ? registros.has(f.id) : noPeriodo(f.date)));
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const largura = doc.internal.pageSize.getWidth();
  let logo: ArrayBuffer | null = null;
  try {
    const resposta = await fetch("/logo-resgatiticos.png");
    if (resposta.ok) logo = await resposta.arrayBuffer();
  } catch { /* O relatório continua com o nome da ONG. */ }
  function cabecalho() {
    doc.setFillColor(36, 99, 105);
    doc.rect(0, 0, largura, 42, "F");
    if (logo) try { doc.addImage(new Uint8Array(logo), "PNG", 15, 5, 29, 29); } catch { /* Mantém o cabeçalho textual. */ }
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold"); doc.setFontSize(19);
    doc.text("Resgatiticos", logo ? 49 : 17, 19);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10);
    doc.text("Relatorio de voluntariado", logo ? 49 : 17, 27);
    doc.setTextColor(41, 51, 61);
  }
  function novaPagina() { doc.addPage(); cabecalho(); return 57; }
  function titulo(texto: string, y: number) {
    doc.setFillColor(242, 238, 249); doc.roundedRect(17, y - 6, largura - 34, 12, 3, 3, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(82, 61, 134);
    doc.text(semAcentos(texto), 22, y + 1);
    doc.setTextColor(41, 51, 61); return y + 15;
  }
  function linha(texto: string, y: number) {
    const partes = doc.splitTextToSize(semAcentos(texto), largura - 48) as string[];
    if (y + partes.length * 6 > 269) y = novaPagina();
    doc.setFont("helvetica", "normal"); doc.setFontSize(10);
    doc.text(partes, 22, y); doc.setDrawColor(231, 228, 236);
    doc.line(22, y + partes.length * 6 - 3, largura - 22, y + partes.length * 6 - 3);
    return y + partes.length * 6 + 4;
  }
  cabecalho();
  doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.text(semAcentos(voluntario.name), 17, 55);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  doc.text(`Referencia: ${selectedMonth.split("-").reverse().join("/")}`, 17, 62);
  const metricas = planilha ? [["Triagens encerradas", triagens.length], ["Primeiros contatos", acompanhamentos.length],
    ["XP no periodo", conquistas.reduce((s, c) => s + c.pontos, 0)]] as const : [
    ["Triagens", triagens.length], ["Adocoes", adocoes.length],
    ["Acompanhamentos", acompanhamentos.length], ["XP no periodo", conquistas.reduce((s, c) => s + c.pontos, 0)],
  ] as const;
  metricas.forEach(([rotulo, valor], indice) => {
    const x = 17 + indice * 45;
    doc.setFillColor(247, 247, 250); doc.roundedRect(x, 71, 42, 23, 3, 3, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text(String(valor), x + 4, 82);
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.text(rotulo, x + 4, 89);
  });
  let y = planilha ? linha("Atividades sem data de conclusao fazem parte do historico geral do painel.", 108) : titulo("Animais adotados no periodo", 108);
  if (!planilha && !adocoes.length) y = linha("Nenhuma adocao registrada neste periodo.", y);
  else for (const adocao of adocoes) {
    const animal = data.pets.find((p) => p.id === adocao.petId);
    y = linha(`${animal?.name || "Animal"}  |  ${animal?.code || adocao.petId}  |  ${formatarData(adocao.adoptedAt)}`, y);
  }
  y = titulo("Atividades do periodo", y + 9);
  for (const conquista of conquistas.filter((c) => c.atividade === "animal" || c.atividade === "lar")) {
    const nome = conquista.atividade === "animal" ? data.pets.find((p) => p.id === conquista.registro)?.name : data.lares.find((lar) => lar.id === conquista.registro)?.nome;
    y = linha(`${conquista.atividade === "animal" ? "Animal cadastrado" : "Lar cadastrado"}: ${nome || conquista.registro}`, y);
  }
  for (const triagem of triagens) {
    const animal = data.pets.find((p) => p.id === triagem.petId);
    y = linha(`Triagem: ${animal?.name || triagem.petId} - ${triagem.name} (${triagem.status})`, y);
  }
  for (const acompanhamento of acompanhamentos) {
    const adocao = data.adoptions.find((a) => a.id === acompanhamento.adoptionId);
    const animal = data.pets.find((p) => p.id === adocao?.petId);
    y = linha(`Acompanhamento: ${animal?.name || "Animal"} - ${formatarData(acompanhamento.date)}`, y);
  }
  if (!triagens.length && !acompanhamentos.length) linha("Nenhuma outra atividade registrada neste mes.", y);
  const totalPaginas = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= totalPaginas; pagina++) {
    doc.setPage(pagina); doc.setDrawColor(225, 222, 231); doc.line(17, 278, largura - 17, 278);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(106, 103, 115);
    doc.text(compartilhado ? "Resgatiticos | Relatorio interno" : "Resgatiticos | Dados de demonstracao", 17, 285);
    doc.text(`Pagina ${pagina} de ${totalPaginas}`, largura - 17, 285, { align: "right" });
  }
  doc.save(`resgatiticos-relatorio-${voluntario.name.toLowerCase().replaceAll(" ", "-")}-${selectedMonth}.pdf`);
}
