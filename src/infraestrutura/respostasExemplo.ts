import type { Animal, Cadastro, Candidatura } from "@/dominio/modelos";

// Respostas fictícias para as triagens de demonstração; documentos e endereços não identificam pessoas reais.
const perfis = [
  { profissao: "Analista administrativa", regime: "Híbrido", motivacao: "Mudei para um apartamento maior e quero oferecer uma rotina estável ao Bento, com passeios diários.", moradores: "Pessoa de exemplo (31 anos)", criancas: "Não há crianças nem histórico de alergia.", animalAnterior: "Convivo com uma gata adulta, castrada e sociável.", areas: "Sala, quartos e varanda telada, sempre com supervisão." },
  { profissao: "Desenvolvedor de software", regime: "Home Office", motivacao: "Trabalho em casa e gostaria de dar companhia e cuidado contínuo à Luna.", moradores: "Pessoa de exemplo (29 anos)", criancas: "Não há crianças. Nunca tive reação alérgica a animais.", animalAnterior: "Tive uma gata por 12 anos; ela faleceu por idade avançada.", areas: "Todos os cômodos internos. Estou instalando as telas antes da adoção." },
  { profissao: "Professora", regime: "Presencial", motivacao: "Conheci a história da Mimi e estou disposta a seguir os cuidados veterinários para FeLV.", moradores: "Pessoa de exemplo (34 anos)", criancas: "Não há crianças. Minha irmã já conviveu com gatos.", animalAnterior: "Tenho dois gatos adultos, ambos testados negativos; consigo manter ambientes separados.", areas: "Quarto separado para adaptação e, depois, áreas internas protegidas." },
  { profissao: "Técnico em informática", regime: "Híbrido", motivacao: "Quero adotar o Thor para fazer parte da família e tenho tempo para passeios e adaptação.", moradores: "Pessoa de exemplo (36 anos)", criancas: "Uma criança de 8 anos, sem alergia, acostumada a conviver com cães.", animalAnterior: "Tive um cachorro por 13 anos; faleceu de causas naturais.", areas: "Casa inteira e quintal fechado, com acesso acompanhado." },
  { profissao: "Designer gráfica", regime: "Home Office", motivacao: "Busco uma companheira tranquila e já preparei o apartamento para receber a Nina.", moradores: "Pessoa de exemplo (28 anos)", criancas: "Não há crianças nem alergias conhecidas.", animalAnterior: "Nunca tive animal sob minha responsabilidade, mas cuidei dos gatos da família.", areas: "Todos os cômodos do apartamento e varanda telada." },
  { profissao: "Comerciante", regime: "Autônomo (faço meu horário)", motivacao: "Quero ampliar a família com a Mel; conseguimos oferecer companhia e passeios todos os dias.", moradores: "Pessoa de exemplo (38 anos)", criancas: "Uma criança de 10 anos, sem alergias, acostumada com cães.", animalAnterior: "Tenho um cão de porte médio, castrado, com 4 anos.", areas: "Áreas internas e quintal fechado; a introdução ao outro cão será gradual." },
  { profissao: "Fisioterapeuta", regime: "Presencial", motivacao: "Quero dar um lar ao Zeca e compreendo a necessidade de acompanhamento de um gato FIV positivo.", moradores: "Pessoa de exemplo (33 anos)", criancas: "Não há crianças. Nenhum morador tem alergia conhecida.", animalAnterior: "Tenho uma gata adulta testada negativa; conversei com a equipe sobre os cuidados.", areas: "Áreas internas e varanda, agora com telas instaladas." },
  { profissao: "Vendedor", regime: "6x1", motivacao: "Gostaria de adotar uma cachorra mais velha e oferecer companhia à Dora.", moradores: "Pessoa de exemplo (30 anos)", criancas: "Não há crianças nem histórico de alergia.", animalAnterior: "Tive um cachorro quando morava com meus pais.", areas: "Sala e quarto. O apartamento ainda não tem telas de proteção." },
  { profissao: "Enfermeira", regime: "Híbrido", motivacao: "Conheço as condições de saúde do Sol e organizei uma rotina para medicação e consultas.", moradores: "Pessoa de exemplo (40 anos)", criancas: "Não há crianças; minha mãe já conviveu com gatos e não tem alergia.", animalAnterior: "Não tenho outros animais atualmente; já cuidei de um gato idoso.", areas: "Quarto de adaptação e demais cômodos internos telados." },
  { profissao: "Arquiteta", regime: "Híbrido", motivacao: "Quero oferecer um lar definitivo à Frida e manter acompanhamento veterinário regular.", moradores: "Pessoa de exemplo (32 anos)", criancas: "Não há crianças ou alergias conhecidas.", animalAnterior: "Já tive um gato durante a faculdade; faleceu por idade avançada.", areas: "Todos os ambientes internos e varanda protegida." },
  { profissao: "Contador", regime: "Home Office", motivacao: "Tenho experiência com cães adultos e quero oferecer uma rotina tranquila ao Max.", moradores: "Pessoa de exemplo (45 anos)", criancas: "Um adolescente de 16 anos, sem alergias, habituado a cães.", animalAnterior: "Tenho um cão adulto de porte pequeno; planejo uma apresentação gradual.", areas: "Casa e quintal murado, com portão fechado." },
] as const;

export function respostasExemplo(candidatura: Candidatura, animal?: Animal): Record<string, string | string[]> {
  const indice = Number(candidatura.id.slice(1)) - 1;
  const perfil = perfis[indice] ?? perfis[0];
  const casa = candidatura.home === "Casa";
  const telas = candidatura.screens === true;
  const temGato = candidatura.temGato === "Sim";
  const temCachorro = ["a4", "a6", "a11"].includes(candidatura.id);
  const localidade = candidatura.cidade === "São Paulo" ? "São Paulo - SP" : candidatura.cidade === "Osasco" ? "Grande São Paulo" : "Grande ABCDE";
  const protecao = casa
    ? "Casa com portão fechado, janelas teladas e muros altos"
    : telas ? "Apartamento telado" : "Apartamento sem telas";
  const itensProtecao = casa ? ["Muros altos", "Telas ou grades no portão ou portão totalmente fechado"]
    : telas ? ["Apartamento com telas ou grades em todas as janelas", "Varanda telada"]
      : [candidatura.id === "a8" ? "Apartamento sem telas e não colocarei" : "Apartamento sem telas, mas colocarei"];
  const testesGatos = !temGato ? ["Não tenho gato"] : ["Sim, negativo para ambos"];
  return {
    nome: candidatura.name,
    taxa: animal?.adocaoEspecial ? "Dispensada — adoção especial" : "Sim",
    email: candidatura.email,
    cpf: `000.000.000-${String(indice + 1).padStart(2, "0")}`,
    rg: indice % 3 === 0 ? "" : `00.000.${String(101 + indice).padStart(3, "0")}-0`,
    maior21: "Sim",
    idade: perfil.moradores.match(/\((\d{2}) anos\)/)?.[1] ?? "",
    localidade,
    telefone: candidatura.phone,
    confirmacaoTelefone: candidatura.phone,
    endereco: `Rua Exemplo, ${120 + indice}, CEP 00000-${String(indice + 1).padStart(3, "0")}`,
    cidade: candidatura.cidade ?? "São Paulo",
    instagram: "",
    adaptacao: "Sim",
    custos: candidatura.id === "a8" ? "Não tenho certeza" : "Sim, posso assumir esse compromisso",
    motivacao: perfil.motivacao,
    areasAnimal: perfil.areas,
    profissao: perfil.profissao,
    regimeTrabalho: perfil.regime === "Home Office" ? "Home office" : perfil.regime,
    tipoImovel: casa ? "Casa" : "Apartamento",
    posseImovel: indice % 2 === 0 ? "Casa própria" : "Contrato com imobiliária/quinto andar",
    protecao,
    itensProtecao,
    animaisPermitidos: "Sim",
    moradores: perfil.moradores,
    adultos: ["a2", "a5", "a8"].includes(candidatura.id) ? "1" : "2",
    criancas: perfil.criancas,
    historicoAnimais: temGato ? "Sim, gato" : temCachorro ? "Sim, cachorro" : "Não",
    destinoAnimais: perfil.animalAnterior,
    cachorroAtual: temCachorro && ["a6", "a11"].includes(candidatura.id) ? "Porte médio, 4 anos." : "não tenho",
    testesGatos,
    castracao: "Sim, entrarei em contato para agendar",
    devolucao: "Sim",
  };
}

export function completarRespostasExemplo(dados: Cadastro): Cadastro {
  return {
    ...dados,
    applications: dados.applications.map((candidatura) => {
      if (!/^a(?:[1-9]|10|11)$/.test(candidatura.id) || !candidatura.email.endsWith("@example.org") || candidatura.respostas) return candidatura;
      return { ...candidatura, respostas: respostasExemplo(candidatura, dados.pets.find((animal) => animal.id === candidatura.petId)) };
    }),
  };
}
