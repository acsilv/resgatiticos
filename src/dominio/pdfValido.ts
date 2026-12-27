import { PDFDocument } from "pdf-lib";

export async function pdfValido(bytes: Uint8Array) {
  if (bytes.length < 40 || bytes.length > 4_000_000) return false;
  const decoder = new TextDecoder();
  if (!decoder.decode(bytes.subarray(0, 5)).startsWith("%PDF-")) return false;
  const fim = decoder.decode(bytes.slice(-1024)).match(/startxref\s+(\d+)\s+%%EOF\s*$/);
  if (!fim || Number(fim[1]) >= bytes.length) return false;
  try {
    const pdf = await PDFDocument.load(bytes, { throwOnInvalidObject: true, updateMetadata: false });
    const paginas = pdf.getPages();
    return paginas.length > 0 && paginas.every(p => p.getWidth() > 0 && p.getHeight() > 0);
  } catch {
    return false;
  }
}
