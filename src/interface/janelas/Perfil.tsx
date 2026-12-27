import { TrilhaNiveis } from "../TrilhaNiveis";
import type { Painel } from "../usarPainel";

import {
  PawPrint,
  ClipboardCheck,
  HeartHandshake,
  CalendarCheck2,
  Download,
} from "lucide-react";
import { dataRelativa, mesDaData } from "@/dominio/formatacao";

import { obterSelo, calcularProgresso } from "@/dominio/gamificacao";

export function Perfil(painel: Painel) {
  const { data, modal, activeUser, completed, scores, baixarRelatorio } =
    painel;
  if (!modal) return null;
  if (modal.type === "profile") {
    const person = scores.find((v) => v.id === activeUser.id)!,
      badge = obterSelo(person.points),
      progress = calcularProgresso(person.points),
      month = mesDaData(dataRelativa()),
      monthlyTriages = data.applications.filter(
        (a) => a.assignee === person.id && mesDaData(a.screenedAt) === month,
      ).length,
      monthlyAdoptions = completed.filter(
        (a) => a.volunteerId === person.id && mesDaData(a.adoptedAt) === month,
      ).length,
      monthlyFollowups = data.followups.filter(
        (f) =>
          f.status === "concluido" &&
          f.volunteerId === person.id &&
          mesDaData(f.date) === month,
      ).length;
    return (
      <>
        <div className="profile-modal-head">
          <div
            className="profile-avatar-large"
            style={{ background: person.color }}
          >
            {person.initials}
          </div>
          <div>
            <span className="eyebrow">MEU PERFIL</span>
            <h2>{person.name}</h2>
            <p>{person.role}</p>
          </div>
          <span className={`level-badge profile-level ${badge.tone}`}>
            <PawPrint
              color={badge.cor}
              style={{ color: badge.cor }}
              size={18}
              fill="currentColor"
            />
            {badge.label}
          </span>
        </div>
        <div className="profile-modal-body">
          <div className="xp-progress-card">
            <div className="xp-progress-heading">
              <div>
                <span>EXPERIÊNCIA ACUMULADA</span>
                <strong>{person.points} XP</strong>
              </div>
              <PawPrint
                color={badge.cor}
                style={{ color: badge.cor }}
                size={29}
                fill="currentColor"
              />
            </div>
            <div className="xp-progress-track">
              <span style={{ width: `${progress.percent}%` }} />
            </div>
            <p>
              {progress.remaining
                ? `Faltam ${progress.remaining} XP para o selo ${progress.next}.`
                : progress.next}
            </p>
          </div>
          <TrilhaNiveis xp={person.points} />
          <div className="profile-metrics">
            {!painel.somenteLeitura && <><div><PawPrint size={19} /><strong>{person.animais}</strong><span>animais cadastrados</span></div>
            <div><PawPrint size={19} /><strong>{person.lares}</strong><span>lares cadastrados</span></div></>}
            <div>
              <ClipboardCheck size={19} />
              <strong>{person.triages}</strong>
              <span>triagens concluídas</span>
            </div>
            {!painel.somenteLeitura && <div>
              <HeartHandshake size={19} />
              <strong>{person.adopted}</strong>
              <span>adoções realizadas</span>
            </div>}
            <div>
              <CalendarCheck2 size={19} />
              <strong>{person.followups}</strong>
              <span>{painel.somenteLeitura ? "primeiros contatos" : "acompanhamentos"}</span>
            </div>
          </div>
          {!painel.somenteLeitura && <div className="profile-month">
            <div>
              <h3>Resumo deste mês</h3>
              <p>
                {monthlyTriages} {monthlyTriages === 1 ? "triagem" : "triagens"}{" "}
                · {monthlyAdoptions}{" "}
                {monthlyAdoptions === 1 ? "adoção" : "adoções"} ·{" "}
                {monthlyFollowups}{" "}
                {monthlyFollowups === 1 ? "acompanhamento" : "acompanhamentos"}
              </p>
            </div>
            <button
              className="outline-btn"
              onClick={() => baixarRelatorio(person.id, month)}
            >
              <Download size={16} /> Baixar relatório
            </button>
          </div>}
        </div>
      </>
    );
  }
  return null;
}
