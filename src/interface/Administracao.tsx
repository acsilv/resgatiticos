import { Armazenamento } from "./Armazenamento";
import { useEffect, useState, type FormEvent } from "react";
import {
  type Acesso,
  type RegistroAuditoria,
  diaBrasilia,
} from "@/dominio/auditoria";
import { lerAuditoriaLocal, requisitar } from "@/infraestrutura/gestao";
import { camposLegiveis, registroLegivel } from "@/dominio/apresentacaoAuditoria";
import { lerDetalhesAnimal } from "@/dominio/auditoriaAnimal";
import type { Painel } from "./usarPainel";
import { atividades, lerPermissoes, nomeDaAtividade } from "@/dominio/permissoes";
import { Check, ChevronRight, Plus, ShieldCheck, UserRound } from "lucide-react";
import { CabecalhoDialogo, Dialogo } from "./componentes";

const descricoes = {
  animais: "Cadastrar e editar fichas dos animais.",
  lares: "Gerenciar responsáveis, vagas e acolhimentos.",
  triagens: "Consultar, arquivar e desarquivar triagens, inclusive em lote.",
  adocoes: "Registrar taxas e concluir adoções.",
  acompanhamentos: "Registrar contatos após a adoção.",
} as const;

function Acessos({ painel }: { painel: Painel }) {
  const [equipe, definirEquipe] = useState<Acesso[]>([]),
    [ocupado, definirOcupado] = useState(false),
    [selecionado, definirSelecionado] = useState<Acesso | null>(null),
    [codigoGerado, definirCodigoGerado] = useState<{ nome: string; email: string; codigo: string; expiraEm: string } | null>(null),
    [selecionadas, definirSelecionadas] = useState<string[]>([]);
  const { compartilhado, data, avisar } = painel;
  useEffect(() => {
    let ativo = true;
    if (compartilhado)
      requisitar("/api/equipe")
        .then((r) => r.json())
        .then((itens) => {
          if (ativo) definirEquipe(itens);
        })
        .catch((e) => avisar(e.message));
    else
      definirEquipe(
        data.volunteers.map((v, i) => ({
          id: v.id,
          nome: v.name,
          email: v.email || "",
          ativo: Number(v.ativo !== false),
          perfil: i === 0 ? "coordination" : "volunteer",
          permissoes: JSON.stringify(v.permissoes ?? []),
        })),
      );
    return () => {
      ativo = false;
    };
  }, [compartilhado, data, avisar]);
  async function aplicar(operacao: () => Promise<void>): Promise<boolean> {
    definirOcupado(true);
    try {
      await operacao();
      await painel.recarregar();
      avisar("Acesso atualizado.");
      return true;
    } catch (e) {
      avisar(e instanceof Error ? e.message : "Erro ao atualizar acesso.");
      return false;
    } finally {
      definirOcupado(false);
    }
  }
  function abrirPermissoes(membro: Acesso) {
    definirSelecionado(membro);
    definirSelecionadas(lerPermissoes(membro.permissoes));
  }
  async function criar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      fd = new FormData(form),
      nome = String(fd.get("nome")).trim(),
      email = String(fd.get("email")).trim().toLowerCase();
    let novo: Acesso | null = null;
    const sucesso = await aplicar(async () => {
      if (nome.length < 2) throw new Error("Informe o nome completo.");
      if (compartilhado) {
        const resposta = await requisitar("/api/equipe", "POST", { nome, email, permissoes: [] });
        const { id, codigo, expiraEm } = await resposta.json() as { id: string; codigo: string; expiraEm: string };
        novo = { id, nome, email, ativo: 1, perfil: "volunteer", permissoes: "[]", primeiro_acesso: 1 };
        definirCodigoGerado({ nome, email, codigo, expiraEm });
      } else {
        if (equipe.some((v) => v.email.toLowerCase() === email))
          throw new Error("Este e-mail já tem acesso cadastrado.");
        const id = crypto.randomUUID(),
          initials = nome
            .split(/\s+/)
            .slice(0, 2)
            .map((p) => p[0])
            .join("")
            .toUpperCase();
        await painel.salvarAcessoLocal(
          {
            ...data,
            volunteers: [
              ...data.volunteers,
              {
                id,
                name: nome,
                initials,
                email,
                ativo: true,
                role: "Voluntário",
                color: "#c7d9f2",
                permissoes: [],
              },
            ],
          },
          "Criou acesso",
          id,
        );
        novo = { id, nome, email, ativo: 1, perfil: "volunteer", permissoes: "[]" };
      }
    });
    if (sucesso && novo) {
      form.reset();
      definirEquipe((atual) => atual.some((m) => m.id === novo!.id) ? atual : [...atual, novo!]);
      if (!compartilhado) abrirPermissoes(novo);
    }
  }
  async function atualizarPermissoes(m: Acesso) {
    const permissoes = atividades.filter((item) => selecionadas.includes(item));
    const sucesso = await aplicar(async () => {
      if (compartilhado) await requisitar("/api/equipe", "PATCH", { id: m.id, permissoes });
      else await painel.salvarAcessoLocal({
        ...data,
        volunteers: data.volunteers.map((v) => v.id === m.id ? { ...v, permissoes } : v),
      }, "Alterou permissões", m.id);
      definirEquipe((atual) => atual.map((v) => v.id === m.id ? { ...v, permissoes: JSON.stringify(permissoes) } : v));
    });
    if (sucesso) definirSelecionado(null);
  }
  async function alternar(m: Acesso) {
    const ativo = !m.ativo;
    if (
      !ativo &&
      !window.confirm(
        "Revogar o acesso de " + m.nome + "? O histórico será preservado.",
      )
    )
      return;
    const sucesso = await aplicar(async () => {
      if (compartilhado)
        await requisitar("/api/equipe", "PATCH", { id: m.id, ativo });
      else
        await painel.salvarAcessoLocal(
          {
            ...data,
            volunteers: data.volunteers.map((v) =>
              v.id === m.id ? { ...v, ativo } : v,
            ),
          },
          ativo ? "Reativou acesso" : "Revogou acesso",
          m.id,
        );
    });
    if (sucesso) {
      definirEquipe((atual) => atual.map((v) => v.id === m.id ? { ...v, ativo: Number(ativo) } : v));
      definirSelecionado(null);
    }
  }
  async function renovarCodigo(m: Acesso) {
    await aplicar(async () => {
      const resposta = await requisitar("/api/equipe/codigo", "POST", { id: m.id });
      const { codigo, expiraEm } = await resposta.json() as { codigo: string; expiraEm: string };
      definirSelecionado(null);
      definirCodigoGerado({ nome: m.nome, email: m.email, codigo, expiraEm });
    });
  }
  return (
    <section className="panel gestao-painel">
      <h2>Acessos da equipe</h2>
      <form className="form-gestao" onSubmit={criar}>
        <label>
          Nome completo
          <input name="nome" required minLength={2} maxLength={100} />
        </label>
        <label>
          E-mail de acesso
          <input name="email" type="email" required maxLength={254} />
        </label>
        <button className="primary-btn" disabled={ocupado}>
          <Plus size={16} /> Criar acesso
        </button>
      </form>
      <p className="form-hint">O nome aparece na equipe. Após criar o acesso, entregue o código de ativação à pessoa. Ela usará o e-mail cadastrado e escolherá a própria senha.</p>
      <ul className="lista-acessos">
        {equipe.map((m) => (
          <li key={m.id} className="acesso-item">
            {m.perfil === "volunteer" ? <button className="acesso-perfil" onClick={() => abrirPermissoes(m)} disabled={ocupado} aria-label={`Gerenciar perfil e permissões de ${m.nome}`}>
              <span className="acesso-avatar"><UserRound size={19} /></span>
              <span className="acesso-identidade"><strong>{m.nome}</strong><small>{m.email || "Perfil de demonstração"}</small></span>
              <span className="acesso-resumo">{lerPermissoes(m.permissoes).length} {lerPermissoes(m.permissoes).length === 1 ? "atividade" : "atividades"}</span>
              <span className={`situacao-acesso ${m.ativo ? "ativo" : "revogado"}`}>{!m.ativo ? "Revogado" : m.primeiro_acesso ? "Primeiro acesso" : "Ativo"}</span>
              <ChevronRight size={18} aria-hidden />
            </button> : <div className="acesso-perfil acesso-coordenacao">
              <span className="acesso-avatar"><ShieldCheck size={19} /></span>
              <span className="acesso-identidade"><strong>{m.nome}</strong><small>Coordenação</small></span>
              <span className="situacao-acesso ativo">Ativo</span>
            </div>}
          </li>
        ))}
      </ul>
      {selecionado && <Dialogo onClose={() => definirSelecionado(null)}>
        <CabecalhoDialogo icon={ShieldCheck} title="Permissões do voluntário" subtitle={selecionado.nome} />
        <div className="modal-form permissoes-modal">
          <p>A Visão geral é exclusiva da coordenação. Voluntários podem consultar o catálogo de animais e seus próprios relatórios. As etapas de Triagem, Adoção e Pós-adoção aparecem conforme as permissões selecionadas abaixo.</p>
          <div className="permissoes-opcoes" role="group" aria-label="Atividades permitidas">
            {atividades.map((item) => {
              const ativo = selecionadas.includes(item);
              return <button key={item} type="button" className={`permissao-opcao ${ativo ? "selecionada" : ""}`} aria-pressed={ativo} onClick={() => definirSelecionadas((atuais) => ativo ? atuais.filter((x) => x !== item) : [...atuais, item])}>
                <span className="permissao-sinal">{ativo ? <Check size={17} /> : <Plus size={17} />}</span>
                <span><strong>{nomeDaAtividade[item]}</strong><small>{descricoes[item]}</small></span>
              </button>;
            })}
          </div>
          <div className="modal-footer permissoes-rodape">
            {compartilhado && selecionado.primeiro_acesso === 1 && !!selecionado.ativo && <button type="button" className="outline-btn" disabled={ocupado} onClick={() => void renovarCodigo(selecionado)}>Gerar novo código</button>}
            <button type="button" className="outline-btn" disabled={ocupado} onClick={() => void alternar(selecionado)}>{selecionado.ativo ? "Revogar acesso" : "Reativar acesso"}</button>
            <button type="button" className="primary-btn" disabled={ocupado} onClick={() => void atualizarPermissoes(selecionado)}>Salvar permissões</button>
          </div>
        </div>
      </Dialogo>}
      {codigoGerado && <Dialogo onClose={() => definirCodigoGerado(null)}>
        <CabecalhoDialogo icon={ShieldCheck} title="Código de ativação" subtitle={codigoGerado.nome} />
        <div className="modal-form codigo-acesso-modal">
          <p>Entregue este código diretamente à pessoa cadastrada. Ele aparece apenas agora, vale por 7 dias e só pode ser usado uma vez.</p>
          <div className="codigo-acesso-valor" aria-label="Código de ativação">{codigoGerado.codigo}</div>
          <p><strong>E-mail de acesso:</strong> {codigoGerado.email}</p>
          <p>Válido até {new Date(codigoGerado.expiraEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.</p>
          <div className="modal-footer"><button type="button" className="outline-btn" onClick={() => void navigator.clipboard.writeText(codigoGerado.codigo).then(() => avisar("Código copiado.")).catch(() => avisar("Selecione o código para copiar."))}>Copiar código</button><button type="button" className="primary-btn" onClick={() => definirCodigoGerado(null)}>Concluir</button></div>
        </div>
      </Dialogo>}
    </section>
  );
}

function Auditoria({ painel }: { painel: Painel }) {
  const [filtros, definirFiltros] = useState(""),
    [linhas, definirLinhas] = useState<RegistroAuditoria[]>([]),
    [mais, definirMais] = useState(false),
    [carregando, carregar] = useState(false),
    [atualizacao, atualizar] = useState(0);
  const { compartilhado, avisar, data } = painel;
  async function obter(
    consulta: string,
    antes?: number,
  ): Promise<RegistroAuditoria[]> {
    const parametros = new URLSearchParams(consulta);
    if (antes) parametros.set("antes", String(antes));
    if (compartilhado)
      return (await requisitar("/api/auditoria?" + parametros)).json();
    return lerAuditoriaLocal()
      .filter((r) => {
        const dia = diaBrasilia(new Date(r.instante));
        return (
          !["Consultou", "Carregou", "Marcou como lidas"].includes(r.acao) &&
          (!antes || r.id < antes) &&
          (["autor", "acao", "entidade", "registro"] as const).every(
            (k) => !parametros.get(k) || parametros.get(k) === r[k],
          ) &&
          dia >= (parametros.get("inicio") || "") &&
          dia <= (parametros.get("fim") || "9999")
        );
      })
      .slice(0, 100);
  }
  useEffect(() => {
    let ativo = true;
    carregar(true);
    obter(filtros)
      .then((r) => {
        if (ativo) {
          definirLinhas(r);
          definirMais(r.length === 100);
        }
      })
      .catch((e) => avisar(e.message))
      .finally(() => {
        if (ativo) carregar(false);
      });
    return () => {
      ativo = false;
    };
  }, [filtros, atualizacao, compartilhado, data]);
  async function continuar() {
    carregar(true);
    try {
      const r = await obter(filtros, linhas[linhas.length - 1].id);
      definirLinhas([...linhas, ...r]);
      definirMais(r.length === 100);
    } catch (e) {
      avisar(String(e));
    } finally {
      carregar(false);
    }
  }
  return (
    <section className="panel gestao-painel">
      <h2>Auditoria</h2>
      <form
        className="form-gestao"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget),
            p = new URLSearchParams();
          fd.forEach((v, k) => {
            if (v) p.set(k, String(v));
          });
          definirFiltros(p.toString());
          atualizar((n) => n + 1);
        }}
      >
        <label>
          Pessoa
          <select name="autor">
            <option value="">Todas</option>
            {data.volunteers.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ação
          <input name="acao" placeholder="Ex.: Cadastrou" />
        </label>
        <label>
          Tipo de registro
          <select name="entidade"><option value="">Todos</option><option value="Acompanhamento">Acompanhamentos</option><option value="Triagem">Triagens</option><option value="Adoção">Adoções</option><option value="Animal">Animais</option></select>
        </label>
        <label>
          De
          <input name="inicio" type="date" />
        </label>
        <label>
          Até
          <input name="fim" type="date" />
        </label>
        <button className="outline-btn" disabled={carregando}>
          Consultar
        </button>
      </form>
      <div className="balanco tabela-auditoria">
        <table>
          <thead>
            <tr>
              {[
                "Data e hora · Brasília",
                "Pessoa",
                "Ação",
                "Registro",
                "Alterações",
                "Resultado",
                "Conexão",
              ].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((r) => {
              const animal = r.entidade === "Animal" ? lerDetalhesAnimal(r.campos) : null;
              const contato = r.entidade === "Acompanhamento" ? data.followups.find(f => f.id === r.registro) : undefined;
              const adocao = contato ? data.adoptions.find(a => a.id === contato.adoptionId) : undefined;
              const nome = animal?.nome ?? (adocao ? data.pets.find(p => p.id === adocao.petId)?.name : undefined) ?? (["Voluntário","Coordenação","Relatório PDF"].includes(r.entidade)
                ? painel.buscarVoluntario(r.registro)?.name : undefined);
              const campos = camposLegiveis(r.acao, r.entidade, r.campos);
              return (
              <tr key={r.id}>
                <td>
                  {new Date(r.instante).toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </td>
                <td>{painel.buscarVoluntario(r.autor)?.name || (r.autor === "Não identificado" ? "Não identificado" : "Conta não localizada")}</td>
                <td>{r.entidade === "Acompanhamento" && r.acao === "Alterou" ? "Editou" : r.acao}</td>
                <td>
                  {registroLegivel(r.entidade)}
                  {nome && <small>{nome}</small>}
                  {r.entidade==="Triagem" && /^FORM-\d+(, FORM-\d+)*$/.test(r.registro) && <details><summary>Formulários ({r.registro.split(",").length})</summary>{r.registro}</details>}
                </td>
                <td>{animal ? animal.mudancas.length ? (
                  <details className="mudancas-animal">
                    <summary>{animal.mudancas.map(m => m.campo).join(", ")} · Ver alterações</summary>
                    {animal.mudancas.map(m => <div key={m.campo}>
                      <strong>{m.campo}</strong>
                      <p><b>Antes</b> {m.antes || "Sem informação"}</p>
                      <p><b>Depois</b> {m.depois}</p>
                    </div>)}
                  </details>
                ) : "—" : campos || "—"}</td>
                <td>{r.resultado}</td>
                <td>{r.ip ? <details className="ip-auditoria">
                  <summary>Ver IP</summary>
                  <small>{r.ip}</small>
                </details> : "—"}</td>
              </tr>
            );})}
          </tbody>
        </table>
      </div>
      {!linhas.length && (
        <p>{carregando ? "Carregando…" : "Nenhum evento encontrado."}</p>
      )}
      {mais && (
        <button
          className="outline-btn"
          disabled={carregando}
          onClick={continuar}
        >
          Carregar anteriores
        </button>
      )}
    </section>
  );
}
export function Administracao({ painel }: { painel: Painel }) {
  if (painel.role !== "coordination") return null;
  return (
    <>
      <Acessos painel={painel} />
      {painel.compartilhado && <Armazenamento />}
      <Auditoria painel={painel} />
    </>
  );
}
