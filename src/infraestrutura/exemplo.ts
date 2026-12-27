// Todos os registros abaixo são fictícios e servem apenas para a demonstração local.
import type { Animal, Cadastro, Candidatura } from "@/dominio/modelos";
import { dataRelativa } from "@/dominio/formatacao";
import { formatarCodigoFormulario } from "@/dominio/codigoFormulario";
import { respostasExemplo } from "./respostasExemplo";

// Identidades e contatos deste conjunto são fictícios. Os vínculos entre as fichas são reais.
export const fotosExemplo = {
  dog1: "https://images.unsplash.com/photo-1552053831-71594a27632d?w=700&q=85",
  dog2: "https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=700&q=85",
  dog3: "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=700&q=85",
  cat1: "https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=700&q=85",
  cat2: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=700&q=85",
  cat3: "https://images.unsplash.com/photo-1533738363-b7f9aef128ce?w=700&q=85",
};

const lares: Cadastro["lares"] = [
  { id: "lar-1", nome: "Lar de exemplo 1", responsavel: "Responsável 1", contato: "(00) 90000-0001", cidade: "São Paulo", endereco: "Rua Exemplo, 1", capacidade: 5, ativo: true },
  { id: "lar-2", nome: "Lar de exemplo 2", responsavel: "Responsável 2", contato: "(00) 90000-0002", cidade: "Osasco", endereco: "Rua Exemplo, 2", capacidade: 5, ativo: true },
  { id: "lar-3", nome: "Lar de exemplo 3", responsavel: "Responsável 3", contato: "(00) 90000-0003", cidade: "Santo André", endereco: "Rua Exemplo, 3", capacidade: 5, ativo: true },
  { id: "lar-4", nome: "Lar de exemplo 4", responsavel: "Responsável 4", contato: "(00) 90000-0004", cidade: "São Bernardo do Campo", endereco: "Rua Exemplo, 4", capacidade: 4, ativo: true },
];

function criarAnimal(
  ficha: Pick<Animal, "id" | "code" | "name" | "species" | "gender" | "color" | "age" | "faixa" | "status" | "larId" | "entrada" | "castrado" | "situacoes" | "image"> &
    Partial<Pick<Animal, "breed" | "fiv" | "felv" | "conditions" | "tests" | "vaccines" | "notes">>,
): Animal {
  const lar = lares.find((item) => item.id === ficha.larId)!;
  const testes = ficha.species === "Gato"
    ? `FIV: ${ficha.fiv ?? "Não testado"}; FeLV: ${ficha.felv ?? "Não testado"}`
    : "FIV/FeLV não se aplicam a cães";
  return {
    breed: "Sem raça definida",
    foster: lar.nome,
    responsavel: lar.responsavel,
    contato: lar.contato,
    conditions: "Nenhuma condição conhecida",
    tests: testes,
    vaccines: ficha.species === "Gato" ? "V4 e antirrábica em dia" : "V8 e antirrábica em dia",
    notes: "",
    ...ficha,
  };
}

function criarTriagem(
  ficha: Pick<Candidatura, "id" | "petId" | "name" | "cidade" | "status" | "assignee" | "createdAt"> &
    Partial<Omit<Candidatura, "id" | "petId" | "name" | "cidade" | "status" | "assignee" | "createdAt">>,
): Candidatura {
  const concluida = ["aprovada", "rejeitada", "adotada"].includes(ficha.status);
  return {
    codigo: formatarCodigoFormulario(Number(ficha.id.slice(1))),
    email: `${ficha.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, ".")}@example.org`,
    phone: `(00) 90000-${String(2000 + Number(ficha.id.slice(1))).padStart(4, "0")}`,
    home: "Apartamento",
    screens: true,
    temGato: "Não",
    experience: "Já conviveu com animais de estimação.",
    motivation: "Deseja oferecer um lar definitivo e seguro.",
    screenedAt: concluida ? dataRelativa(-12) : undefined,
    checklist: concluida ? { home: true, safety: true, care: true, fit: true } : {},
    notes: "",
    ...ficha,
  };
}

export function criarExemplo(): Cadastro {
  const volunteers: Cadastro["volunteers"] = [
    { id: "v1", name: "Equipe 1", role: "Coordenação de adoções", initials: "E1", color: "#f2c4bc", email: "equipe1@example.org", ativo: true, permissoes: [] },
    { id: "v2", name: "Equipe 2", role: "Cadastro de animais", initials: "E2", color: "#c7d9f2", email: "equipe2@example.org", ativo: true, permissoes: ["animais"] },
    { id: "v3", name: "Equipe 3", role: "Triagens", initials: "E3", color: "#d4c4f2", email: "equipe3@example.org", ativo: true, permissoes: ["triagens"] },
    { id: "v4", name: "Equipe 4", role: "Pós-adoção", initials: "E4", color: "#c8e9cf", email: "equipe4@example.org", ativo: true, permissoes: ["acompanhamentos"] },
    { id: "v5", name: "Equipe 5", role: "Lares temporários", initials: "E5", color: "#f0d7b6", email: "equipe5@example.org", ativo: true, permissoes: ["lares"] },
    { id: "v6", name: "Equipe 6", role: "Adoções e taxas", initials: "E6", color: "#c9e4e8", email: "equipe6@example.org", ativo: true, permissoes: ["adocoes"] },
  ];
  const pets: Cadastro["pets"] = [
    criarAnimal({ id: "p1", code: "RES-C-0001", name: "Bento", species: "Cachorro", gender: "Macho", color: "Caramelo", age: "2 anos", faixa: "Adulto", status: "disponivel", larId: "lar-1", entrada: dataRelativa(-78), castrado: "Sim", situacoes: ["Procurando lar"], image: fotosExemplo.dog1, notes: "Sociável com pessoas e outros cães." }),
    criarAnimal({ id: "p2", code: "RES-G-0001", name: "Luna", species: "Gato", gender: "Fêmea", color: "Branco, Cinza", age: "1 ano", faixa: "Adulto", status: "disponivel", larId: "lar-2", entrada: dataRelativa(-65), castrado: "Sim", fiv: "Negativo", felv: "Negativo", situacoes: ["Procurando lar"], image: fotosExemplo.cat1, notes: "Convive bem com outros gatos." }),
    criarAnimal({ id: "p3", code: "RES-G-0002", name: "Mimi", species: "Gato", gender: "Fêmea", color: "Tigrinho", age: "8 meses", faixa: "Filhote", status: "disponivel", larId: "lar-3", entrada: dataRelativa(-42), castrado: "Sim", fiv: "Negativo", felv: "Positivo", situacoes: ["Procurando lar"], image: fotosExemplo.cat2, conditions: "FeLV positiva; clinicamente estável", notes: "Adoção responsável para lar informado sobre FeLV." }),
    criarAnimal({ id: "p4", code: "RES-C-0002", name: "Thor", species: "Cachorro", gender: "Macho", color: "Marrom, Branco", age: "3 anos", faixa: "Adulto", status: "reservado", larId: "lar-1", entrada: dataRelativa(-48), castrado: "Sim", situacoes: ["Procurando lar"], image: fotosExemplo.dog2, vaccines: "V8 em dia; antirrábica agendada", notes: "Reservado após triagem aprovada." }),
    criarAnimal({ id: "p5", code: "RES-G-0003", name: "Nina", species: "Gato", gender: "Fêmea", color: "Preto", age: "2 anos", faixa: "Adulto", status: "adotado", larId: "lar-2", entrada: dataRelativa(-166), castrado: "Sim", fiv: "Negativo", felv: "Negativo", situacoes: [], image: fotosExemplo.cat3, notes: "Adotada por Beatriz Lima." }),
    criarAnimal({ id: "p6", code: "RES-C-0003", name: "Mel", species: "Cachorro", gender: "Fêmea", color: "Dourado", age: "1 ano", faixa: "Adulto", status: "adotado", larId: "lar-3", entrada: dataRelativa(-105), castrado: "Sim", situacoes: [], image: fotosExemplo.dog3, notes: "Adotada por Felipe Ferreira." }),
    criarAnimal({ id: "p7", code: "RES-G-0004", name: "Zeca", species: "Gato", gender: "Macho", color: "Cinza, Branco", age: "4 anos", faixa: "Adulto", status: "disponivel", larId: "lar-4", entrada: dataRelativa(-91), castrado: "Sim", fiv: "Positivo", felv: "Negativo", situacoes: ["Procurando lar"], image: fotosExemplo.cat1, conditions: "FIV positivo; sem sintomas atuais", notes: "Precisa de acompanhamento veterinário periódico." }),
    criarAnimal({ id: "p8", code: "RES-G-0005", name: "Pipoca", species: "Gato", gender: "Fêmea", color: "Frajola", age: "3 meses", faixa: "Filhote", status: "indisponivel", larId: "lar-2", entrada: dataRelativa(-15), castrado: "Não", fiv: "Não testado", felv: "Não testado", situacoes: ["Em tratamento"], image: fotosExemplo.cat2, conditions: "Em tratamento de infecção respiratória", vaccines: "V4: primeira dose aplicada; reforço pendente", notes: "Aguardar alta veterinária e avaliação para castração." }),
    criarAnimal({ id: "p9", code: "RES-G-0006", name: "Amora", species: "Gato", gender: "Fêmea", color: "Escaminha", age: "2 anos", faixa: "Adulto", status: "indisponivel", larId: "lar-4", entrada: dataRelativa(-24), castrado: "Não", fiv: "Negativo", felv: "Negativo", situacoes: ["Prenha"], image: fotosExemplo.cat3, conditions: "Gestação acompanhada pelo veterinário", vaccines: "V4 em dia; reforços após a gestação", notes: "Aguardando parto e cuidados com a ninhada." }),
    criarAnimal({ id: "p10", code: "RES-C-0004", name: "Chico", species: "Cachorro", gender: "Macho", color: "Preto", age: "4 meses", faixa: "Filhote", status: "disponivel", larId: "lar-3", entrada: dataRelativa(-12), castrado: "Não", situacoes: ["Procurando lar"], image: fotosExemplo.dog2, vaccines: "V8: duas doses; antirrábica pendente", notes: "Castração programada para idade adequada." }),
    criarAnimal({ id: "p11", code: "RES-C-0005", name: "Dora", species: "Cachorro", gender: "Fêmea", color: "Branco, Marrom", age: "9 anos", faixa: "Idoso", status: "disponivel", larId: "lar-4", entrada: dataRelativa(-123), castrado: "Sim", situacoes: ["Procurando lar"], image: fotosExemplo.dog3, conditions: "Artrose controlada", vaccines: "V8 e antirrábica em dia", notes: "Precisa de rotina tranquila e piso antiderrapante." }),
    criarAnimal({ id: "p12", code: "RES-G-0007", name: "Sol", species: "Gato", gender: "Macho", color: "Laranja", age: "10 anos", faixa: "Idoso", status: "reservado", larId: "lar-1", entrada: dataRelativa(-88), castrado: "Sim", fiv: "Positivo", felv: "Positivo", situacoes: ["Em tratamento"], image: fotosExemplo.cat2, conditions: "FIV e FeLV positivos; acompanhamento clínico", vaccines: "Protocolo individualizado pelo veterinário", notes: "Reservado para adotante ciente dos cuidados especiais." }),
    criarAnimal({ id: "p13", code: "RES-G-0008", name: "Tico", species: "Gato", gender: "Macho", color: "Siamês", age: "6 meses", faixa: "Filhote", status: "disponivel", larId: "lar-2", entrada: dataRelativa(-36), castrado: "Não", fiv: "Não testado", felv: "Negativo", situacoes: ["Procurando lar"], image: fotosExemplo.cat1, vaccines: "V4: esquema em andamento", notes: "Retestar FIV conforme orientação veterinária." }),
    criarAnimal({ id: "p14", code: "RES-C-0006", name: "Bela", species: "Cachorro", gender: "Fêmea", color: "Cinza", age: "5 anos", faixa: "Adulto", status: "indisponivel", larId: "lar-3", entrada: dataRelativa(-31), castrado: "Não", situacoes: ["Em tratamento"], image: fotosExemplo.dog1, conditions: "Recuperação de cirurgia ortopédica", vaccines: "Revisão veterinária agendada", notes: "Disponibilidade será reavaliada após a alta." }),
    criarAnimal({ id: "p15", code: "RES-G-0009", name: "Frida", species: "Gato", gender: "Fêmea", color: "Branco, Tigrinho", age: "3 anos", faixa: "Adulto", status: "adotado", larId: "lar-4", entrada: dataRelativa(-214), castrado: "Sim", fiv: "Negativo", felv: "Não testado", situacoes: [], image: fotosExemplo.cat3, notes: "Adotada por Helena Azevedo; teste FeLV pendente à época." }),
    criarAnimal({ id: "p16", code: "RES-C-0007", name: "Max", species: "Cachorro", gender: "Macho", color: "Caramelo", age: "7 anos", faixa: "Adulto", status: "adotado", larId: "lar-1", entrada: dataRelativa(-252), castrado: "Sim", situacoes: [], image: fotosExemplo.dog1, notes: "Adotado por Carlos Peixoto." }),
  ];
  const applications: Cadastro["applications"] = [
    criarTriagem({ id: "a1", petId: "p1", name: "Adotante 1", cidade: "Osasco", status: "nova", assignee: "v3", createdAt: dataRelativa(-2), temGato: "Sim", notes: "Primeiro contato recebido pelo formulário." }),
    criarTriagem({ id: "a2", petId: "p2", name: "Adotante 2", cidade: "Santo André", status: "triagem", assignee: "v3", createdAt: dataRelativa(-4), screens: false, notes: "Solicitar fotos das telas de proteção." }),
    criarTriagem({ id: "a3", petId: "p3", name: "Adotante 3", cidade: "São Paulo", status: "ajustes", assignee: "v3", createdAt: dataRelativa(-8), temGato: "Sim", notes: "Confirmar separação dos gatos FeLV negativos." }),
    criarTriagem({ id: "a4", petId: "p4", name: "Adotante 4", cidade: "Osasco", status: "aprovada", assignee: "v3", createdAt: dataRelativa(-18), screenedAt: dataRelativa(-13), home: "Casa", notes: "Entrevista e visita concluídas." }),
    criarTriagem({ id: "a5", petId: "p5", name: "Adotante 5", cidade: "São Paulo", status: "adotada", assignee: "v3", createdAt: dataRelativa(-140), screenedAt: dataRelativa(-135), notes: "Triagem aprovada antes da adoção." }),
    criarTriagem({ id: "a6", petId: "p6", name: "Adotante 6", cidade: "Santo André", status: "adotada", assignee: "v3", createdAt: dataRelativa(-82), screenedAt: dataRelativa(-78), home: "Casa", notes: "Família preparada para receber a Mel." }),
    criarTriagem({ id: "a7", petId: "p7", name: "Adotante 7", cidade: "São Paulo", status: "reformulada", assignee: "v3", createdAt: dataRelativa(-12), temGato: "Sim", notes: "Formulário atualizado com histórico dos gatos da casa." }),
    criarTriagem({ id: "a8", petId: "p11", name: "Adotante 8", cidade: "São Bernardo do Campo", status: "rejeitada", assignee: "v3", createdAt: dataRelativa(-26), screenedAt: dataRelativa(-20), screens: false, checklist: { home: true, safety: false, care: true, fit: false }, notes: "Rotina incompatível com os cuidados da Dora." }),
    criarTriagem({ id: "a9", petId: "p12", name: "Adotante 9", cidade: "Osasco", status: "aprovada", assignee: "v3", createdAt: dataRelativa(-20), screenedAt: dataRelativa(-14), temGato: "Não", notes: "Ciente dos cuidados especiais do Sol." }),
    criarTriagem({ id: "a10", petId: "p15", name: "Adotante 10", cidade: "São Paulo", status: "adotada", assignee: "v3", createdAt: dataRelativa(-192), screenedAt: dataRelativa(-187), notes: "Triagem concluída." }),
    criarTriagem({ id: "a11", petId: "p16", name: "Adotante 11", cidade: "Osasco", status: "adotada", assignee: "v3", createdAt: dataRelativa(-224), screenedAt: dataRelativa(-219), home: "Casa", notes: "Triagem concluída." }),
  ].map((candidatura) => ({ ...candidatura, respostas: respostasExemplo(candidatura, pets.find((animal) => animal.id === candidatura.petId)) }));
  const adoptions: Cadastro["adoptions"] = [
    { id: "ad1", applicationId: "a4", petId: "p4", volunteerId: "v6", status: "taxa_pendente", fee: 150, feeStatus: "pendente", feeDate: "", adoptedAt: "" },
    { id: "ad2", applicationId: "a5", petId: "p5", volunteerId: "v6", status: "concluida", fee: 120, feeStatus: "paga", feeDate: dataRelativa(-126), adoptedAt: dataRelativa(-125) },
    { id: "ad3", applicationId: "a6", petId: "p6", volunteerId: "v6", status: "concluida", fee: 150, feeStatus: "paga", feeDate: dataRelativa(-69), adoptedAt: dataRelativa(-68) },
    { id: "ad4", applicationId: "a9", petId: "p12", volunteerId: "v6", status: "taxa_pendente", fee: 120, feeStatus: "pendente", feeDate: "", adoptedAt: "" },
    { id: "ad5", applicationId: "a10", petId: "p15", volunteerId: "v6", status: "concluida", fee: 120, feeStatus: "paga", feeDate: dataRelativa(-179), adoptedAt: dataRelativa(-178) },
    { id: "ad6", applicationId: "a11", petId: "p16", volunteerId: "v6", status: "concluida", fee: 150, feeStatus: "paga", feeDate: dataRelativa(-210), adoptedAt: dataRelativa(-209) },
  ];
  const followups: Cadastro["followups"] = [
    { id: "f1", adoptionId: "ad2", date: dataRelativa(-94), nextDate: dataRelativa(-64), volunteerId: "v4", wellbeing: "Boa adaptação", contact: "Mensagem", issues: "Nenhum", notes: "Adotante enviou fotos da Nina.", status: "concluido" },
    { id: "f2", adoptionId: "ad2", date: dataRelativa(-60), nextDate: dataRelativa(-30), volunteerId: "v4", wellbeing: "Bem e ativa", contact: "Ligação", issues: "Nenhum", notes: "Vacinas confirmadas.", status: "concluido" },
    { id: "f3", adoptionId: "ad3", date: dataRelativa(-37), nextDate: dataRelativa(-7), volunteerId: "v4", wellbeing: "Bem", contact: "Mensagem", issues: "Nenhum", notes: "Mel se adaptou à família; próximo contato atrasado.", status: "concluido" },
    { id: "f4", adoptionId: "ad5", date: dataRelativa(-148), nextDate: dataRelativa(-118), volunteerId: "v4", wellbeing: "Boa adaptação", contact: "Ligação", issues: "Nenhum", notes: "Frida está tranquila no novo lar.", status: "concluido" },
    { id: "f5", adoptionId: "ad5", date: dataRelativa(-25), nextDate: dataRelativa(5), volunteerId: "v4", wellbeing: "Bem", contact: "Mensagem", issues: "Nenhum", notes: "Retorno mensal confirmado.", status: "concluido" },
    { id: "f6", adoptionId: "ad6", date: dataRelativa(-12), nextDate: dataRelativa(18), volunteerId: "v4", wellbeing: "Bem", contact: "Ligação", issues: "Nenhum", notes: "Max segue em dia com os cuidados.", status: "concluido" },
  ];
  const conquistas: Cadastro["conquistas"] = [
    ...pets.map((animal) => ({ id: `animal:${animal.id}`, voluntario: "v2", atividade: "animal" as const, pontos: 25 as const, registro: animal.id, instante: animal.entrada ?? dataRelativa(-1) })),
    ...lares.map((lar, indice) => ({ id: `lar:${lar.id}`, voluntario: "v5", atividade: "lar" as const, pontos: 25 as const, registro: lar.id, instante: dataRelativa(-200 + indice * 20) })),
    ...applications.filter((item) => item.screenedAt).map((item) => ({ id: `triagem:${item.id}`, voluntario: "v3", atividade: "triagem" as const, pontos: 25 as const, registro: item.id, instante: item.screenedAt! })),
    ...adoptions.filter((item) => item.status === "concluida").map((item) => ({ id: `adocao:${item.id}`, voluntario: "v6", atividade: "adocao" as const, pontos: 25 as const, registro: item.id, instante: item.adoptedAt })),
    ...followups.map((item) => ({ id: `acompanhamento:${item.adoptionId}:${item.date.slice(0, 7)}`, voluntario: "v4", atividade: "acompanhamento" as const, pontos: 25 as const, registro: item.id, instante: item.date })),
  ];
  const triageEvents: Cadastro["triageEvents"] = [
    ...applications.map((item) => ({ id: `triagem-inicio:${item.id}`, applicationId: item.id, autor: "formulario", instante: `${item.createdAt}T12:00:00Z`, statusAnterior: "", statusNovo: "nova" as const, observacao: "Candidatura recebida pelo formulário." })),
    { id: "triagem-ajuste:a3", applicationId: "a3", autor: "v3", instante: `${dataRelativa(-5)}T14:30:00Z`, statusAnterior: "nova", statusNovo: "ajustes", observacao: "Confirmar ambiente separado dos gatos FeLV negativos." },
    { id: "triagem-ajuste:a7", applicationId: "a7", autor: "v3", instante: `${dataRelativa(-8)}T10:00:00Z`, statusAnterior: "nova", statusNovo: "ajustes", observacao: "Instalar telas de proteção na varanda." },
    { id: "triagem-retorno:a7", applicationId: "a7", autor: "v3", instante: `${dataRelativa(-3)}T16:00:00Z`, statusAnterior: "ajustes", statusNovo: "reformulada", observacao: "Interessada informou a instalação das telas e enviou fotos." },
  ];
  return {
    pets, lares, applications, adoptions: adoptions.map((item) => item.status === "concluida" ? { ...item, followupVolunteerId: "v4" } : item), followups, volunteers, conquistas, triageEvents,
    notifications: [],
    settings: { feeDefault: 180 },
  };
}
