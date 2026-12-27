import { diaBrasilia } from "./auditoria";
export const dataRelativa = (offset = 0) => {
  const d = new Date(diaBrasilia() + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
export const mesDaData = (date?: string) => (date ? date.slice(0, 7) : "");
export const formatarData = (date?: string) =>
  date ? new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR") : "—";
export const formatarReais = (amount: number) =>
  Number(amount || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
export const gerarId = () =>
  crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
