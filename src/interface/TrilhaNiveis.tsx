import { PawPrint } from "lucide-react";
import { niveis, obterSelo } from "@/dominio/gamificacao";
export function TrilhaNiveis({ xp }: { xp?: number }) {
  const atual = xp === undefined ? undefined : obterSelo(xp);
  return (
    <section aria-label="Trilha de níveis">
      <h3>Níveis das patinhas</h3>
      <ol className="trilha-niveis">
        {niveis.map((n) => (
          <li key={n.tone} aria-current={atual === n ? "step" : undefined}>
            <span className={"level-badge " + n.tone}>
              <PawPrint size={16} color={n.cor} fill={n.cor} />
              {n.label}
            </span>
            <small>{n.minimo.toLocaleString("pt-BR")} XP</small>
            {xp !== undefined && (
              <small>
                {n === atual
                  ? "Nível atual"
                  : n.minimo < xp
                    ? "Conquistado"
                    : "A conquistar"}
              </small>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
