export const somenteDigitos = (valor: string) => valor.replace(/\D/g, "");

export function formatarTelefone(valor: string) {
  const digitos = somenteDigitos(valor).slice(0, 11);
  if (digitos.length <= 2) return digitos ? `(${digitos}` : "";
  const ddd = digitos.slice(0, 2);
  const numero = digitos.slice(2);
  const primeiraParte = numero.length > 8 ? 5 : 4;
  return `(${ddd}) ${numero.slice(0, primeiraParte)}${numero.length > primeiraParte ? `-${numero.slice(primeiraParte)}` : ""}`;
}

export function formatarCpf(valor: string) {
  const digitos = somenteDigitos(valor).slice(0, 11);
  return digitos.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");
}

export function formatarRg(valor: string) {
  const digitos = somenteDigitos(valor).slice(0, 11);
  return digitos.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");
}

export function telefoneValido(valor: string) { return /^\d{10,11}$/.test(somenteDigitos(valor)); }
export function cpfValido(valor: string) { return /^\d{11}$/.test(somenteDigitos(valor)); }
export function rgValido(valor: string) { const tamanho = somenteDigitos(valor).length; return tamanho >= 8 && tamanho <= 11; }
