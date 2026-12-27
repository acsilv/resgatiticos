import type { Cadastro, EventoTriagem } from "./modelos";

export function eventoRecebimentoFormulario(applicationId: string): EventoTriagem {
  return {
    id: crypto.randomUUID(), applicationId, autor: "formulario",
    instante: new Date().toISOString(), statusAnterior: "", statusNovo: "nova",
    observacao: "Candidatura recebida pelo formulário.",
  };
}

export function registrarHistoricoTriagens(antes: Cadastro, depois: Cadastro, autor: string): Cadastro {
  const anteriores = new Map(antes.applications.map((item) => [item.id, item]));
  const eventos: EventoTriagem[] = [];
  for (const atual of depois.applications) {
    const anterior = anteriores.get(atual.id);
    if (anterior && anterior.status === atual.status && anterior.notes === atual.notes &&
      JSON.stringify(anterior.checklist) === JSON.stringify(atual.checklist) && anterior.assignee === atual.assignee) continue;
    eventos.push({
      id: crypto.randomUUID(), applicationId: atual.id, autor,
      instante: new Date().toISOString(), statusAnterior: anterior?.status ?? "",
      statusNovo: atual.status, observacao: atual.notes.trim(),
    });
  }
  return { ...depois, triageEvents: [...antes.triageEvents, ...eventos] };
}
