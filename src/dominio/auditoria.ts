import type { Cadastro } from "./modelos";
export interface Acesso {
  id: string;
  nome: string;
  email: string;
  perfil: "coordination" | "volunteer";
  ativo: number;
  permissoes?: string;
  primeiro_acesso?: number;
}
export interface Evento {
  acao: string;
  entidade: string;
  registro: string;
  campos: string;
}
export interface RegistroAuditoria extends Evento {
  id: number;
  autor: string;
  instante: string;
  ip: string | null;
  resultado: string;
}
export const novoEvento = (
  acao: string,
  entidade: string,
  registro = "",
  campos = "",
): Evento => ({ acao, entidade, registro, campos });
const colecoes = {
  pets: "Animal",
  lares: "Lar temporário",
  conquistas: "Conquista de XP",
  applications: "Triagem",
  adoptions: "Adoção",
  followups: "Acompanhamento",
  triageEvents: "Histórico de triagem",
  notifications: "Notificação",
  volunteers: "Voluntário",
} as const;
export function alteracoes(antes: Cadastro, depois: Cadastro): Evento[] {
  const eventos: Evento[] = [];
  for (const chave of Object.keys(colecoes) as (keyof typeof colecoes)[]) {
    const anterior = new Map<string, object>(
      antes[chave].map((r) => [r.id, r] as const),
    );
    for (const r of depois[chave]) {
      const velho = anterior.get(r.id);
      anterior.delete(r.id);
      const chaves = new Set([...Object.keys(velho ?? {}), ...Object.keys(r)]);
      const campos = [...chaves].filter(
        (k) =>
          JSON.stringify(Reflect.get(r, k)) !==
          JSON.stringify(velho && Reflect.get(velho, k)),
      );
      if (!velho || campos.length)
        eventos.push(
          novoEvento(
            velho ? chave === "followups" ? "Editou" : "Alterou" : "Cadastrou",
            colecoes[chave],
            r.id,
            campos.join(", "),
          ),
        );
    }
    for (const id of anterior.keys())
      eventos.push(novoEvento("Removeu", colecoes[chave], id));
  }
  if (antes.settings.feeDefault !== depois.settings.feeDefault)
    eventos.push(
      novoEvento("Alterou", "Configurações", "taxa padrão", "feeDefault"),
    );
  return eventos;
}
export const consultas = [
  "Visão geral",
  "Animais",
  "Lares temporários",
  "Triagens",
  "Adoções",
  "Acompanhamentos",
  "Voluntários",
  "Configurações",
  "Origem dos dados",
  "Ficha do animal",
  "Ficha de triagem",
  "Desempenho",
  "Histórico",
  "Meu perfil",
  "Relatórios",
  "Relatório PDF",
] as const;
export function diaBrasilia(data = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(data);
}
