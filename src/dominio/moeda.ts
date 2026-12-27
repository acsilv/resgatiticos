export function centavosDoValor(valor: number): number {
  return Math.max(0, Math.round(valor * 100));
}

export function formatarCentavos(centavos: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(centavos / 100);
}

export function digitarCentavos(texto: string): number {
  const digitos = texto.replace(/\D/g, "").slice(0, 11);
  return Number(digitos || 0);
}
