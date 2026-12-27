import {
  situacoes,
  faixas,
  testes,
  opcoesBinarias,
  desconhecido,
} from "./catalogoAnimal";
import { z } from "zod";

const texto = z.string().max(16000);
const id = z.string().min(1).max(128);
export const animal = z.object({
  id,
  code: texto,
  name: texto,
  species: z.enum(["Gato", "Cachorro"]),
  breed: texto,
  gender: texto,
  color: texto,
  age: texto,
  foster: texto,
  larId: id.optional(),
  situacoes: z.array(z.enum(situacoes)).optional(),
  faixa: z.enum([desconhecido, ...faixas]).optional(),
  castrado: z.enum([desconhecido, ...opcoesBinarias]).optional(),
  fiv: z.enum([desconhecido, ...testes]).optional(),
  felv: z.enum([desconhecido, ...testes]).optional(),
  entrada: z.iso.date().optional(),
  responsavel: texto.optional(),
  voluntarioPlanilhaId: id.optional(),
  contato: texto.optional(),
  status: z.enum(["adotado", "reservado", "disponivel", "indisponivel"]),
  adocaoEspecial: z.boolean().optional(),
  image: z.string(),
  nomeOriginal: texto.optional(),
  cardOculto: z.boolean().optional(),
  conditions: texto,
  tests: texto,
  vaccines: texto,
  notes: texto,
});
export const candidatura = z.object({
  id,
  codigo: z.string().regex(/^FORM-\d{4,}$/).optional(),
  petId: z.string().max(128),
  name: texto,
  email: texto,
  phone: texto,
  home: texto,
  screens: z.boolean().optional(),
  cidade: texto.optional(),
  temGato: z.enum([desconhecido, ...opcoesBinarias]).optional(),
  experience: texto,
  motivation: texto,
  createdAt: texto,
  horaRecebimento: texto.optional(),
  screenedAt: texto.optional(),
  status: z.enum([
    "nova",
    "triagem",
    "reformulada",
    "ajustes",
    "aprovada",
    "rejeitada",
    "adotada",
    "arquivada",
  ]),
  quemTriou: z.string().optional(),
  assignee: id,
  checklist: z.record(z.string(), z.boolean()),
  notes: texto,
  respostas: z.record(z.string(), z.union([texto, z.array(texto)])).optional(),
  animalDesejado: texto.optional(),
  interesseConfirmado: z.boolean().optional(),
  animaisVinculados: z.array(id).optional(),
  etapaAprovacao: z.enum(["Aguardando retirada","Aguardando taxa","Termo assinado","Desistiu"]).optional(),
  nomeDivergente: z.boolean().optional(),
  formularioPendente: texto.optional(),
  chaveFila: z.string().optional(),
  arquivadaPainel: z.boolean().optional(),
  motivoReprovacao: texto.optional(),
});
const etapaAcompanhamento = z.union([z.literal(0.5), z.literal(2), z.literal(3), z.literal(6)]);
const adocao = z.object({
  id,
  applicationId: z.union([id, z.literal("")]),
  petId: z.union([id, z.literal("")]),
  volunteerId: id,
  followupVolunteerId: id.optional(),
  status: z.enum(["taxa_pendente", "concluida"]),
  fee: z.number().nonnegative(),
  feeStatus: texto,
  feeDate: texto,
  feeRecorded: z.boolean().optional(),
  adoptedAt: texto,
  registroPosAdocao: z.object({
    animal: texto,
    tutor: texto,
    formulario: texto,
    especie: animal.shape.species.optional(),
  }).optional(),
  controlesPlanilha: z.array(z.object({ etapa: etapaAcompanhamento, data: z.iso.date() })).max(4).optional(),
}).refine(a => Boolean(a.applicationId && a.petId) || (a.status === "concluida" && Boolean(a.registroPosAdocao)),
  "Informe os vínculos da adoção ou o registro de pós-adoção da planilha.");
const acompanhamento = z.object({
  id,
  adoptionId: id,
  marcoMeses: etapaAcompanhamento.optional(),
  date: texto,
  nextDate: texto,
  volunteerId: id,
  responsavelContato: texto.optional(),
  wellbeing: texto,
  contact: texto,
  issues: texto,
  notes: texto,
  status: texto,
});
export const eventoTriagem = z.object({
  id,
  applicationId: id,
  autor: id,
  instante: texto,
  statusAnterior: texto,
  statusNovo: candidatura.shape.status,
  observacao: texto,
});
const voluntario = z.object({
  email: z.email().optional(),
  ativo: z.boolean().optional(),
  id,
  name: texto,
  role: texto,
  initials: texto,
  color: texto,
  permissoes: z.array(z.enum(["animais", "lares", "triagens", "adocoes", "acompanhamentos"])).optional(),
});
export const notificacao = z.object({
  id,
  chave: texto.optional(),
  destinatario: id.optional(),
  tipo: z.enum(["animal", "lar", "triagem", "adocao", "acompanhamento"]).optional(),
  referencia: id.optional(),
  text: texto,
  date: texto,
  read: z.boolean(),
  resolvida: z.boolean().optional(),
});
export const larTemporario = z.object({
  id,
  nome: texto,
  responsavel: texto,
  contato: texto,
  cidade: texto,
  endereco: texto,
  capacidade: z.number().int().nonnegative().nullable(),
  ativo: z.boolean(),
});
export const conquistaXP = z.object({
  id,
  voluntario: id,
  atividade: z.enum(["animal", "lar", "triagem", "adocao", "acompanhamento"]),
  registro: id,
  pontos: z.literal(25),
  instante: texto,
});
export const cadastro = z.object({
  pets: z.array(animal),
  lares: z.array(larTemporario).default([]),
  conquistas: z.array(conquistaXP).default([]),
  applications: z.array(candidatura),
  adoptions: z.array(adocao),
  followups: z.array(acompanhamento),
  triageEvents: z.array(eventoTriagem).default([]),
  volunteers: z.array(voluntario).min(1),
  notifications: z.array(notificacao),
  settings: z.object({ feeDefault: z.number().nonnegative() }),
});
export type Cadastro = z.infer<typeof cadastro>;
export type Animal = z.infer<typeof animal>;
export type LarTemporario = z.infer<typeof larTemporario>;
export type Candidatura = z.infer<typeof candidatura>;
export type Adocao = z.infer<typeof adocao>;
export type Acompanhamento = z.infer<typeof acompanhamento>;
export type EventoTriagem = z.infer<typeof eventoTriagem>;
export type Notificacao = z.infer<typeof notificacao>;
export type Janela =
  | { type: "performance"; voluntarioId: string; item?: never }
  | { type: "profile" | "application"; item?: never; petId?: string }
  | { type: "pet" | "petEdit"; item?: Animal }
  | { type: "petDetail"; item: Animal }
  | { type: "screening"; item: Candidatura }
  | { type: "fee" | "history"; item: Adocao }
  | { type: "followup"; adoptionId?: string; item?: Acompanhamento };
