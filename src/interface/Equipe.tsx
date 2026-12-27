import { FiltrosPagina } from "./FiltrosPagina";
import { buscar } from "./filtros";
import { TrilhaNiveis } from "./TrilhaNiveis";
import type { Painel } from "./usarPainel";
import { Link2, PawPrint, Star, Trophy } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { CabecalhoDialogo, CabecalhoPagina, Campo, Dialogo } from "@/interface/componentes";
import { obterSelo, pontos } from "@/dominio/gamificacao";
import { requisitar } from "@/infraestrutura/gestao";

export function Equipe(painel: Painel) {
  const { scores } = painel;
  const podeVincular = painel.somenteLeitura && painel.role === "coordination";
  const [palavras, definirPalavras] = useState<Record<string, string[]>>({});
  const [editando, definirEditando] = useState<{ id: string; name: string } | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [falha, definirFalha] = useState("");
  const [salvando, definirSalvando] = useState(false);
  const [tentativa, definirTentativa] = useState(0);
  useEffect(() => {
    if (!podeVincular) return;
    let ativo = true;
    requisitar("/api/palavras-voluntarios")
      .then(r => r.json() as Promise<Record<string, string[]>>)
      .then(dados => { if (ativo) definirPalavras(dados); })
      .catch(erro => { if (ativo) definirFalha(erro.message); })
      .finally(() => { if (ativo) definirCarregando(false); });
    return () => { ativo = false; };
  }, [podeVincular, tentativa]);

  async function salvarPalavra(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!editando || salvando) return;
    const variantes = String(new FormData(evento.currentTarget).get("palavras") ?? "").split(/[,\n]+/).map(texto => texto.trim()).filter(Boolean);
    definirSalvando(true);
    definirFalha("");
    try {
      const resposta = await requisitar("/api/palavras-voluntarios", "PUT", { id: editando.id, palavras: variantes });
      const resultado = await resposta.json() as { id: string; palavras: string[] };
      definirPalavras(atuais => ({ ...atuais, [resultado.id]: resultado.palavras }));
      definirEditando(null);
      try {
        await painel.recarregar();
        painel.avisar(resultado.palavras.length ? "Palavras-chave salvas e contagens atualizadas." : "Vínculo removido e contagens atualizadas.");
      } catch {
        painel.avisar("Vínculo salvo. Use Atualizar dados da planilha para recalcular as contagens.");
      }
    } catch (erro) {
      definirFalha(erro instanceof Error ? erro.message : "Não foi possível salvar as palavras-chave.");
    } finally {
      definirSalvando(false);
    }
  }
  const linhas = scores
    .map((v, i) => ({ v, i }))
    .filter(
      ({ v }) =>
        buscar(painel.query, v.name) &&
        (podeVincular || !painel.filtros.atuais.extras.nivel ||
          obterSelo(v.points).label === painel.filtros.atuais.extras.nivel),
    );
  return (
    <>
      <CabecalhoPagina
        title="Nossa equipe"
        description={podeVincular ? "Triagens encerradas e primeiros contatos identificados na planilha valem 25 XP cada." : "Reconheça os cadastros e cuidados realizados por cada pessoa."}
      />
      {!podeVincular && <div className="score-banner">
        <div>
          <span className="eyebrow">CONQUISTAS COLETIVAS</span>
          <h2>Como ganhar XP</h2>
          <p>
            Animal ou lar cadastrado, triagem finalizada, adoção concluída e acompanhamento mensal valem {pontos.triagem} XP cada. O selo Diamante começa em 10.000 XP.
          </p>
        </div>
        <Trophy size={86} strokeWidth={1.2} />
      </div>}
      {podeVincular && falha && !editando && <p role="alert">{falha} <button className="outline-btn" type="button" onClick={() => { definirFalha(""); definirCarregando(true); definirTentativa(n => n + 1); }}>Tentar novamente</button></p>}
      <FiltrosPagina painel={painel} count={linhas.length + " voluntários"} />
      <div className={`panel leaderboard${podeVincular ? " leaderboard-planilha" : ""}`}>
        <div className="leaderboard-head">
          <span>POSIÇÃO / VOLUNTÁRIO</span>
          <span>{podeVincular ? "TRIAGENS ENCERRADAS" : "TRIAGENS"}</span>
          {!podeVincular && <span>ADOÇÕES</span>}
          <span>{podeVincular ? "PRIMEIROS CONTATOS" : "ACOMPANHAMENTOS"}</span>
          <span>XP / SELO</span>
          {podeVincular && <span>VÍNCULO</span>}
        </div>
        {linhas.map(({ v, i }) => (
          <div className="leaderboard-row" key={v.id}>
            <div className="leader-ident">
              <b className={`rank-large ${i === 0 ? "first" : ""}`}>
                {String(i + 1).padStart(2, "0")}
              </b>
              <div className="avatar" style={{ background: v.color }}>
                {v.initials}
              </div>
              <div>
                <button
                  className="nome-voluntario"
                  onClick={() =>
                    painel.abrirJanela({
                      type: "performance",
                      voluntarioId: v.id,
                    })
                  }
                >
                  {v.name}
                </button>
                <small>{v.role}</small>
              </div>
            </div>
            <span>{v.triages}</span>
            {!podeVincular && <span>{v.adopted}</span>}
            <span>{v.followups}</span>
            <div className="xp-cell">
              <strong className="points">
                <Star size={16} fill="currentColor" />
                {v.points} XP
              </strong>
              <span className={`level-badge ${obterSelo(v.points).tone}`}>
                <PawPrint
                  color={obterSelo(v.points).cor}
                  size={15}
                  fill={obterSelo(v.points).cor}
                />
                {obterSelo(v.points).label}
              </span>
            </div>
            {podeVincular && <div className="equipe-palavra">
              <button className={`icon-btn${palavras[v.id]?.length ? " equipe-palavra-vinculada" : ""}`} type="button"
                aria-label={`Editar palavras-chave de ${v.name}`} title={palavras[v.id]?.length ? "Editar palavras-chave" : "Configurar palavras-chave"}
                disabled={carregando || Boolean(falha)} onClick={() => { definirFalha(""); definirEditando(v); }}><Link2 size={17} aria-hidden="true" /></button>
            </div>}
          </div>
        ))}
      </div>
      {podeVincular && <details className="panel equipe-origens">
        <summary>Como as atividades são contadas</summary>
        <ul>
          <li><strong>Triagens encerradas</strong> usam o status e <em>Quem triou</em> em <em>TRIAGENS</em>. Cada formulário sem duplicidade vale 25 XP.</li>
          <li><strong>Primeiros contatos</strong> usam <em>Quem contatou?</em> no <em>PÓS-ADOÇÃO</em> quando o primeiro contato foi marcado como realizado e tem vínculo com o histórico. Vale 25 XP por adoção.</li>
        </ul>
      </details>}
      <TrilhaNiveis />
      {editando && <Dialogo titulo="Palavras-chave do voluntário" onClose={() => { if (!salvando) { definirEditando(null); definirFalha(""); } }}>
        <CabecalhoDialogo icon={Link2} title="Palavras-chave do voluntário" subtitle={editando.name} />
        <form className="modal-form" onSubmit={salvarPalavra}>
          <Campo name="palavras" label="Nomes e siglas na planilha" defaultValue={palavras[editando.id]?.join(", ")} />
          <p className="footnote">Digite o nome, apelido ou sigla que identifica essa pessoa na planilha. Se Camila aparece como CAM e CAMILA, digite <strong>CAM, CAMILA</strong>. Não precisa repetir variações de maiúsculas ou acentos. Para remover o vínculo, deixe o campo em branco e salve.</p>
          {falha && <p role="alert">{falha}</p>}
          <div className="modal-footer"><button className="primary-btn" disabled={salvando}>{salvando ? "Salvando…" : "Salvar palavras-chave"}</button></div>
        </form>
      </Dialogo>}
    </>
  );
}
