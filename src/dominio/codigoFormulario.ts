import type { Cadastro, Candidatura } from "./modelos";

const numeroDoCodigo = (codigo?: string) => {
  const numero = /^FORM-(\d+)$/.exec(codigo ?? "")?.[1];
  return numero ? Number(numero) : 0;
};

export function formatarCodigoFormulario(numero: number) {
  return `FORM-${String(numero).padStart(4, "0")}`;
}

export function proximoCodigoFormulario(candidaturas: Candidatura[]) {
  return formatarCodigoFormulario(Math.max(0, ...candidaturas.map((item) => numeroDoCodigo(item.codigo))) + 1);
}

export function codigoFormulario(candidatura: Candidatura) {
  if (candidatura.formularioPendente) return candidatura.formularioPendente;
  return candidatura.codigo ?? (/^a\d+$/.test(candidatura.id)
    ? formatarCodigoFormulario(Number(candidatura.id.slice(1)))
    : `FORM-${candidatura.id.slice(0, 8).toUpperCase()}`);
}

export function completarCodigosFormulario(dados: Cadastro): Cadastro {
  const candidaturas = dados.applications.map((item) => ({ ...item }));
  const usados = new Set(candidaturas.map((item) => item.codigo).filter(Boolean));
  let maior = Math.max(0, ...candidaturas.map((item) => numeroDoCodigo(item.codigo)));
  for (const item of candidaturas) {
    if (item.codigo || !/^a\d+$/.test(item.id)) continue;
    const candidato = formatarCodigoFormulario(Number(item.id.slice(1)));
    if (!usados.has(candidato)) {
      item.codigo = candidato;
      usados.add(candidato);
      maior = Math.max(maior, numeroDoCodigo(candidato));
    }
  }
  for (const item of candidaturas.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))) {
    if (item.codigo) continue;
    do { maior++; } while (usados.has(formatarCodigoFormulario(maior)));
    item.codigo = formatarCodigoFormulario(maior);
    usados.add(item.codigo);
  }
  return { ...dados, applications: candidaturas };
}
