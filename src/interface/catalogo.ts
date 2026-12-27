import type { LucideIcon } from "lucide-react";
import {
  CalendarCheck2, LayoutDashboard,
  PawPrint,
  ClipboardCheck,
  Users,
  ChartNoAxesCombined,
  House,
  TableProperties,
} from "lucide-react";
export const nav: [string, string, LucideIcon][] = [
  ["dashboard", "Visão geral", LayoutDashboard],
  ["animals", "Animais", PawPrint],
  ["fosters", "Lares temporários", House],
  ["applications", "Processo de adoção", ClipboardCheck],
  ["followups", "Pós-adoção", CalendarCheck2],
  ["volunteers", "Voluntários", Users],
  ["reports", "Relatórios", ChartNoAxesCombined],
  ["dataSources", "Origem dos dados", TableProperties],
];
export const petStatus = {
  indisponivel: "Indisponível",
  disponivel: "Disponível",
  reservado: "Reservado",
  adotado: "Adotado",
};
export const appStatus = {
  nova: "Nova",
  triagem: "Em triagem",
  reformulada: "Reformulada",
  ajustes: "Ajustes pendentes",
  aprovada: "Aprovada",
  rejeitada: "Não aprovada",
  adotada: "Adotada",
  arquivada: "Arquivada",
};
export const statusColor: Record<string, string> = {
  indisponivel: "amber",
  disponivel: "mint",
  reservado: "amber",
  adotado: "violet",
  nova: "blue",
  triagem: "amber",
  reformulada: "blue",
  ajustes: "orange",
  aprovada: "mint",
  rejeitada: "red",
  adotada: "violet",
  arquivada: "amber",
  concluida: "mint",
  taxa_pendente: "amber",
};
export const nomeDoMes = (date: string) =>
  new Date(`${date}-01T12:00:00`)
    .toLocaleDateString("pt-BR", { month: "short" })
    .replace(".", "");
