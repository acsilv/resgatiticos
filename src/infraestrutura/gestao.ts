import type { Cadastro } from "@/dominio/modelos";
import type { SelecaoExcel } from "./planilha";
import { requisicaoAutorizada } from "./autenticacao";
import {
  novoEvento,
  type RegistroAuditoria,
  type Evento,
  type consultas,
} from "@/dominio/auditoria";

const chave = "resgatiticos-auditoria-demo";
export function lerAuditoriaLocal(): RegistroAuditoria[] {
  return JSON.parse(localStorage.getItem(chave) || "[]");
}
export function registrarLocal(autor: string, eventos: Evento[]) {
  if (!eventos.length) return;
  const registros = lerAuditoriaLocal();
  let id = registros[0]?.id ?? 0;
  const novos = eventos.map((evento) => ({
    ...evento,
    id: ++id,
    autor,
    instante: new Date().toISOString(),
    ip: null,
    resultado: "Sucesso",
  }));
  localStorage.setItem(
    chave,
    JSON.stringify([...novos.reverse(), ...registros]),
  );
}
export async function requisitar(
  caminho: string,
  metodo = "GET",
  corpo?: unknown,
) {
  const resposta = await requisicaoAutorizada(caminho, {
    method: metodo,
    cache: "no-store",
    headers: corpo ? { "Content-Type": "application/json" } : undefined,
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!resposta.ok)
    throw new Error(
      (await resposta.json().catch(() => ({}))).erro ||
        "Não foi possível concluir a solicitação.",
    );
  return resposta;
}
export async function registrarConsulta(
  nuvem: boolean,
  autor: string,
  tipo: (typeof consultas)[number],
  id = "",
) {
  if (nuvem) await requisitar("/api/consulta", "POST", { tipo, id });
  else registrarLocal(autor, [novoEvento("Exportou", tipo, id)]);
}
export async function baixarPlanilha(
  dados: Cadastro,
  nuvem: boolean,
  autor: string,
  selecao?: SelecaoExcel,
) {
  const tipo =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const arquivo = nuvem
    ? await (await requisitar("/api/planilha", selecao ? "POST" : "GET", selecao)).blob()
    : new Blob(
        [new Uint8Array((await import("./planilha")).gerarPlanilha(dados, selecao))],
        { type: tipo },
      );
  if (!nuvem) registrarLocal(autor, [novoEvento("Exportou", "Planilha Excel")]);
  const url = URL.createObjectURL(arquivo),
    link = document.createElement("a");
  link.href = url;
  link.download = "Resgatiticos.xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
