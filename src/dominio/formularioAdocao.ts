import { z } from "zod";
import { cpfValido, rgValido, somenteDigitos, telefoneValido } from "./mascarasFormulario";

export const topicos = [
  { titulo: "Seus dados", campos: [
    ["nome", "Nome completo", "text", true],
    ["taxa", "Concordo com a taxa de adoção de R$ 180,00?", "radio", true, ["Sim", "Não"]],
    ["email", "E-mail", "email", false],
    ["cpf", "CPF", "text", true],
    ["rg", "RG (opcional, caso possua)", "text", false],
    ["maior21", "Sou maior de 21 anos?", "radio", false, ["Sim", "Não"]],
    ["idade", "Sua idade", "number", true],
    ["localidade", "Localidade da residência", "radio", true, ["São Paulo - SP", "Grande ABCDE", "Grande São Paulo", "Outro"]],
    ["telefone", "Telefone com WhatsApp", "tel", true],
    ["confirmacaoTelefone", "Confirme o telefone", "tel", true],
    ["endereco", "Rua, número e CEP", "text", true],
    ["cidade", "Cidade", "text", true],
    ["instagram", "Instagram pessoal", "text", false],
  ] },
  { titulo: "Sobre a adoção", campos: [
    ["adaptacao", "Estou ciente de que o animal pode levar tempo para se adaptar e terei paciência.", "check", true],
    ["custos", "Tenho condições de arcar com veterinário, ração, areia, brinquedos e vacinas, inclusive se o animal adoecer.", "radio", true, ["Sim, posso assumir esse compromisso", "Não tenho certeza"]],
    ["motivacao", "Por que deseja adotar agora?", "textarea", true],
    ["areasAnimal", "Em quais áreas da casa o animal poderá frequentar?", "textarea", false],
  ] },
  { titulo: "Rotina e moradia", campos: [
    ["profissao", "Profissão e trabalho atual", "text", true],
    ["regimeTrabalho", "Regime de trabalho", "radio", false, ["Home office", "Híbrido", "Presencial", "Autônomo (faço meu horário)", "6x1"]],
    ["tipoImovel", "Mora em casa ou apartamento?", "radio", true, ["Casa", "Apartamento", "Kitnet com quintal compartilhado"]],
    ["posseImovel", "Tipo de moradia", "radio", true, ["Casa própria", "Contrato com imobiliária/quinto andar", "Contrato informal (de boca)", "Moro em fundo de casa de parentes"]],
    ["protecao", "Sua casa ou apartamento é telado?", "radio", true, ["Apartamento telado", "Apartamento sem telas", "Casa com portão aberto, janelas sem tela e muros baixos", "Casa com portão fechado, janelas teladas e muros altos", "Outro"]],
    ["itensProtecao", "Marque o que sua casa ou apartamento tem", "multi", false, ["Muros altos", "Telas de proteção em todas as janelas", "Grades em todas as janelas", "Telas ou grades no portão ou portão totalmente fechado", "Sem muros altos nem telas; deixarei tudo fechado", "Apartamento com telas ou grades em todas as janelas", "Apartamento com telas em quase todas as janelas", "Apartamento sem telas e não colocarei", "Apartamento sem telas, mas colocarei", "Área externa sem tela", "Área externa com tela", "Varanda fechada com vidro", "Varanda telada", "Varanda aberta"]],
    ["animaisPermitidos", "É permitido ter animais onde você mora?", "radio", true, ["Sim", "Não", "Não sei"]],
  ] },
  { titulo: "Família e outros animais", campos: [
    ["moradores", "Quem mora com você? Informe nome, parentesco e idade.", "textarea", true],
    ["adultos", "Quantos são adultos?", "number", true],
    ["criancas", "Quantas crianças? Qual a idade? Há alergias ou convivência anterior com animais?", "textarea", true],
    ["historicoAnimais", "Você tem ou já teve gato/cachorro?", "radio", true, ["Sim, gato", "Sim, cachorro", "Sim, gato e cachorro", "Não"]],
    ["destinoAnimais", "Se sim, quantos? O que aconteceu com eles?", "textarea", true],
    ["cachorroAtual", "Se tiver cachorro, qual o tamanho e a idade? Se não tiver, escreva 'não tenho'.", "text", true],
    ["testesGatos", "Se tiver gato, ele já testou FIV e FeLV?", "multi", true, ["Sim, negativo para ambos", "Sim, positivo FIV", "Sim, positivo FeLV", "Não testou (vou testar)", "Não tenho gato", "Não sei o que é isso"]],
    ["castracao", "Você se compromete a castrar o novo animal?", "radio", true, ["Sim, entrarei em contato para agendar", "Sim, mas já tenho veterinário de confiança", "Não, gostaria de adotar já castrado", "Não gostaria de castrar"]],
    ["devolucao", "Você se compromete a nos devolver o animal caso não tenha mais condições de cuidar?", "radio", true, ["Sim", "Não"]],
  ] },
] as const;

export const respostasFormulario = z.record(z.string(), z.union([z.string().max(16000), z.array(z.string().max(500)).max(20)]));
export const envioFormulario = z.object({ petId: z.string().min(1).max(128), respostas: respostasFormulario });
export function validarRespostas(respostas: Record<string, string | string[]>, adocaoEspecial = false) {
  for (const topico of topicos) for (const [chave, , tipo, obrigatorio, opcoes] of topico.campos) {
    const valor = respostas[chave];
    if (obrigatorio && (!valor || (Array.isArray(valor) && !valor.length))) return `Preencha: ${topico.titulo} — ${chave}.`;
    if (chave === "taxa" && adocaoEspecial) {
      if (valor !== "Dispensada — adoção especial") return "A taxa desta adoção especial deve estar dispensada.";
      continue;
    }
    if (valor && (tipo === "radio" || tipo === "multi") && opcoes) {
      const valores = Array.isArray(valor) ? valor : [valor];
      if (valores.some((item) => !(opcoes as readonly string[]).includes(item))) return `Resposta inválida: ${chave}.`;
    }
  }
  if (typeof respostas.telefone !== "string" || !telefoneValido(respostas.telefone)) return "Informe um telefone com DDD e 10 ou 11 dígitos.";
  if (typeof respostas.confirmacaoTelefone !== "string" || !telefoneValido(respostas.confirmacaoTelefone) || somenteDigitos(respostas.telefone) !== somenteDigitos(respostas.confirmacaoTelefone)) return "Os telefones informados não coincidem.";
  if (typeof respostas.cpf !== "string" || !cpfValido(respostas.cpf)) return "Informe um CPF com 11 dígitos.";
  if (typeof respostas.rg === "string" && respostas.rg && !rgValido(respostas.rg)) return "O RG deve ter de 8 a 11 dígitos.";
  if (typeof respostas.email === "string" && respostas.email && !z.email().safeParse(respostas.email).success) return "E-mail inválido.";
  if (!/^(?:1[89]|[2-9]\d|1[01]\d|120)$/.test(String(respostas.idade ?? ""))) return "Informe sua idade entre 18 e 120 anos.";
  return "";
}
