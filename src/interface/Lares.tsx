import { useState, type FormEvent } from "react";
import { ArrowRight, ChevronDown, Home, Save, MapPin, Phone, Users } from "lucide-react";
import { ocupacaoDoLar, validarCapacidade } from "@/dominio/lares";
import type { LarTemporario } from "@/dominio/modelos";
import type { Painel } from "./usarPainel";
import { CabecalhoPagina, ListaVazia } from "./componentes";
import { PaginacaoLista, paginarLista } from "./PaginacaoLista";

const filtrosDoLar = [["todos", "Todos"], ["vagas", "Com vagas"], ["lotados", "Lotados"], ["inativos", "Indisponíveis"]] as const;

export function Lares(painel: Painel) {
  const [editando, definirEditando] = useState<LarTemporario | null>(null);
  const [aberto, definirAberto] = useState(false);
  const [detalhando, definirDetalhando] = useState<string | null>(null);
  const filtro = filtrosDoLar.find(([valor]) => valor === painel.filtros.atuais.status)?.[0] ?? "todos";
  const podeGerenciar = !painel.somenteLeitura && (painel.role === "coordination" || painel.activeUser.permissoes?.includes("lares"));
  const animaisPorLar = new Map<string, number>();
  for (const animal of painel.data.pets) if (animal.larId && animal.status !== "adotado")
    animaisPorLar.set(animal.larId, (animaisPorLar.get(animal.larId) ?? 0) + 1);
  const lares = painel.data.lares.map(lar => ({ lar, ocupacao: animaisPorLar.get(lar.id) ?? 0 }));
  const porFiltro = {
    todos: lares,
    vagas: lares.filter(({ lar, ocupacao }) => lar.ativo && lar.capacidade !== null && ocupacao < lar.capacidade),
    lotados: lares.filter(({ lar, ocupacao }) => lar.ativo && lar.capacidade !== null && ocupacao >= lar.capacidade),
    inativos: lares.filter(({ lar }) => !lar.ativo),
  };
  const filtroEmUso = porFiltro[filtro].length ? filtro : "todos";
  const selecionados = porFiltro[filtroEmUso];
  const paginacao = paginarLista(selecionados, painel, ".lares-filtros");
  function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const campos = new FormData(formulario);
    const nome = String(campos.get("nome") || "").trim();
    const capacidadeTexto = String(campos.get("capacidade") || "");
    const capacidade = capacidadeTexto === "" ? null : Number(capacidadeTexto);
    if (!nome || (capacidade !== null && (!Number.isInteger(capacidade) || capacidade < 0))) {
      painel.avisar("Informe nome e capacidade válidos.");
      return;
    }
    if (painel.data.lares.some((lar) => lar.id !== editando?.id && lar.nome.toLocaleLowerCase("pt-BR") === nome.toLocaleLowerCase("pt-BR"))) {
      painel.avisar("Já existe um lar com este nome.");
      return;
    }
    if (editando && capacidade !== null && ocupacaoDoLar(painel.data, editando.id) > capacidade) {
      painel.avisar("A capacidade informada é menor que a ocupação atual.");
      return;
    }
    painel.alterarDados((dados) => {
      if (dados.lares.some((lar) => lar.id !== editando?.id && lar.nome.toLocaleLowerCase("pt-BR") === nome.toLocaleLowerCase("pt-BR")))
        throw new Error("Já existe um lar com este nome.");
      const lar: LarTemporario = {
        id: editando?.id || crypto.randomUUID(), nome,
        responsavel: String(campos.get("responsavel") || "").trim(),
        contato: String(campos.get("contato") || "").trim(),
        cidade: String(campos.get("cidade") || "").trim(),
        endereco: String(campos.get("endereco") || "").trim(),
        capacidade, ativo: campos.get("ativo") === "on",
      };
      const lares = editando ? dados.lares.map((atual) => atual.id === editando.id ? lar : atual) : [...dados.lares, lar];
      const pets = dados.pets.map((animal) => animal.larId === lar.id ? { ...animal, foster: lar.nome } : animal);
      const atualizado = { ...dados, lares, pets };
      validarCapacidade(atualizado, dados);
      return atualizado;
    }, editando ? "Lar temporário atualizado." : "Lar temporário cadastrado.");
    definirEditando(null);
    definirAberto(false);
  }
  return <>
    <CabecalhoPagina title="Lares temporários" description={painel.somenteLeitura ? "Animais acolhidos, agrupados pelo responsável informado na planilha." : "Acompanhe os responsáveis, a disponibilidade e os animais acolhidos."} action={podeGerenciar ? "Cadastrar lar" : undefined} onAction={podeGerenciar ? () => { definirEditando(null); definirAberto(true); } : undefined} />
    {aberto && podeGerenciar && <section className="panel gestao-painel">
      <h2>{editando ? "Editar lar" : "Novo lar temporário"}</h2>
      <form key={editando?.id || "novo"} className="form-gestao" onSubmit={salvar}>
        <label>Nome do lar<input name="nome" required defaultValue={editando?.nome} /></label>
        <label>Responsável<input name="responsavel" required defaultValue={editando?.responsavel} /></label>
        <label>Contato<input name="contato" required defaultValue={editando?.contato} /></label>
        <label>Cidade<input name="cidade" defaultValue={editando?.cidade} /></label>
        <label>Endereço<input name="endereco" defaultValue={editando?.endereco} /></label>
        <label>Capacidade<input name="capacidade" type="number" min="0" step="1" defaultValue={editando?.capacidade ?? ""} placeholder="A definir" /></label>
        <label className="lar-ativo"><input name="ativo" type="checkbox" defaultChecked={editando?.ativo ?? true} /> Disponível para acolher</label>
        <button className="primary-btn"><Save size={16} /> Salvar lar</button>
        <button className="outline-btn" type="button" onClick={() => definirAberto(false)}>Cancelar</button>
      </form>
    </section>}
    <div className="lares-resumo panel"><span><Home size={18} /> <strong>{lares.length}</strong> {painel.somenteLeitura ? "responsáveis identificados" : "lares cadastrados"}</span><span><Users size={18} /> <strong>{lares.reduce((total, item) => total + item.ocupacao, 0)}</strong> animais acolhidos</span></div>
    <div className="lares-filtros" role="group" aria-label="Filtrar lares temporários">{filtrosDoLar.map(([valor, nome]) => <button key={valor} type="button" aria-pressed={filtroEmUso === valor} className={filtroEmUso === valor ? "selecionado" : ""} disabled={valor !== "todos" && !porFiltro[valor].length} onClick={() => { painel.filtros.atualizar({ status: valor }); definirDetalhando(null); }}>{nome}</button>)}</div>
    <div className="lares-grid">{paginacao.visiveis.map(({ lar, ocupacao }) => {
      const situacao = !lar.ativo ? "Indisponível" : lar.capacidade === null ? painel.somenteLeitura ? "Capacidade não informada" : "Capacidade a definir" : ocupacao >= lar.capacidade ? "Lotado" : "Com vagas";
      const expandido = detalhando === lar.id;
      return <article className="panel lar-card" key={lar.id}>
        <div className="lar-identidade"><span className="lar-icone"><Home size={20} /></span><div><h2>{lar.nome}</h2><p>{lar.cidade || "Cidade não informada"}</p></div></div>
        <span className={`badge lar-situacao ${lar.ativo && lar.capacidade !== null && ocupacao < lar.capacidade ? "mint" : "amber"}`}>{situacao}</span>
        <div className="lar-card-resumo"><strong>{ocupacao}</strong><span>{ocupacao === 1 ? "animal acolhido" : "animais acolhidos"}</span></div>
        <div className="lar-acoes"><button type="button" className="outline-btn" aria-expanded={expandido} onClick={() => definirDetalhando(expandido ? null : lar.id)}>Detalhes <ChevronDown size={15} className={expandido ? "girado" : ""} /></button><button type="button" className="outline-btn" onClick={() => painel.navegar("animals", { extras: { lar: lar.nome } }, "Voltar aos lares")}>Animais no lar <ArrowRight size={15} /></button></div>
        {expandido && <div className="lar-detalhes-expandidos">
          <div><small>Responsável</small><strong>{lar.responsavel || "Não informado"}</strong></div>
          <div><small>Telefone</small><strong><Phone size={14} />{lar.contato || "Não informado"}</strong></div>
          <div><small>Endereço</small><strong><MapPin size={14} />{[lar.endereco, lar.cidade].filter(Boolean).join(" · ") || "Não informado"}</strong></div>
          <div><small>Disponibilidade</small><strong>{situacao}</strong></div>
          <div><small>Capacidade</small><strong>{lar.capacidade === null ? "A definir" : `${lar.capacidade} ${lar.capacidade === 1 ? "vaga" : "vagas"}`}</strong></div>
          <div><small>Ocupação</small><strong>{ocupacao} {ocupacao === 1 ? "animal" : "animais"}{lar.capacidade !== null && ocupacao > lar.capacidade ? " · acima da capacidade" : ""}</strong></div>
          {podeGerenciar && <button className="outline-btn lar-editar" onClick={() => { definirEditando(lar); definirAberto(true); document.querySelector(".main-area")?.scrollTo({ top: 0, behavior: "smooth" }); }}>Editar lar</button>}
        </div>}
      </article>;
    })}</div>
    {!selecionados.length && <ListaVazia text="Nenhum lar temporário encontrado." />}
    <PaginacaoLista nome="lares temporários" total={selecionados.length} {...paginacao} />
  </>;
}
