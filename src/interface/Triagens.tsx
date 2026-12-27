import { useLote } from "./LoteTriagens";
import { FiltrosPagina } from "./FiltrosPagina";
import { respostaTela } from "./filtros";
import type { Painel } from "./usarPainel";
import { ArrowUpRight } from "lucide-react";
import { formatarData } from "@/dominio/formatacao";
import { codigoFormulario } from "@/dominio/codigoFormulario";
import type { Candidatura } from "@/dominio/modelos";
import { PaginacaoLista, paginarLista } from "./PaginacaoLista";

import {
  FotoAnimal,
  CabecalhoPagina,
  ListaVazia,
} from "@/interface/componentes";
import { appStatus, statusColor } from "@/interface/catalogo";
import { useState } from "react";
import { PawPrint } from "lucide-react";
import { CabecalhoDialogo, Dialogo } from "./componentes";
import "./animal-triagem.css";

function AnimalTriagem({ pet, informado, abrirFicha }: {
  pet: ReturnType<Painel["buscarAnimal"]>;
  informado?: string;
  abrirFicha: Painel["abrirAnimalDaTriagem"];
}) {
  const [mostrar, definir] = useState(false);
  const texto = pet?.name?.trim() || informado?.trim();
  if (!texto) return <span className="table-pet">A definir</span>;
  return (
    <span className="table-pet">
      {pet && <FotoAnimal pet={pet} />}
      <span>
        <button type="button" className="animal-triagem" title={texto}
          aria-haspopup="dialog" onClick={() => pet ? abrirFicha(pet) : definir(true)}>
          {texto}
        </button>
        {pet?.code && <small>{pet.code}</small>}
      </span>
      {mostrar && (
        <Dialogo titulo="Animal" onClose={() => definir(false)}>
          <CabecalhoDialogo icon={PawPrint} title="Animal"
            subtitle={pet ? pet.code : "Informado na triagem · Sem vínculo confirmado"} />
          <div className="modal-form animal-triagem-completo">{texto}</div>
        </Dialogo>
      )}
    </span>
  );
}

function AnimaisDaTriagem({ candidatura, painel }: {
  candidatura: Candidatura;
  painel: Painel;
}) {
  const [mais, mostrarMais] = useState(false);
  const ids = [...new Set(candidatura.animaisVinculados?.length
    ? candidatura.animaisVinculados
    : candidatura.petId ? [candidatura.petId] : [])];
  const animais = ids.map(id => painel.buscarAnimal(id)).filter(
    (animal): animal is NonNullable<typeof animal> => Boolean(animal),
  );
  const restantes = animais.slice(2);
  return (
    <div className="triagem-animais">
      <div className="triagem-animais-lista">
        {animais.length ? animais.slice(0, 2).map(animal =>
          <AnimalTriagem key={animal.id} pet={animal} abrirFicha={painel.abrirAnimalDaTriagem} />
        ) : <AnimalTriagem pet={undefined} informado={candidatura.animalDesejado}
          abrirFicha={painel.abrirAnimalDaTriagem} />}
      </div>
      {restantes.length > 0 && <>
        <button type="button" className="triagem-animais-mais" aria-haspopup="dialog"
          aria-label={`Ver mais ${restantes.length} ${restantes.length === 1 ? "animal" : "animais"}`}
          onClick={() => mostrarMais(true)}>+{restantes.length}</button>
        {mais && <Dialogo titulo="Outros animais" onClose={() => mostrarMais(false)}>
          <CabecalhoDialogo icon={PawPrint} title="Outros animais"
            subtitle={`${restantes.length} ${restantes.length === 1 ? "animal adicional" : "animais adicionais"}`} />
          <div className="modal-form triagem-animais-lista">
            {restantes.map(animal => <AnimalTriagem key={animal.id} pet={animal}
              abrirFicha={painel.abrirAnimalDaTriagem} />)}
          </div>
        </Dialogo>}
      </>}
    </div>
  );
}

export function Triagens(painel: Painel) {
  const { abrirJanela, appList } = painel;
  const ordenadas = [...appList].reverse().sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt) ||
    (b.horaRecebimento ?? "").localeCompare(a.horaRecebimento ?? "") ||
    Number(b.codigo?.slice(5) ?? 0) - Number(a.codigo?.slice(5) ?? 0),
  );
  const paginacao = paginarLista(ordenadas, painel);
  const lote = useLote(painel, paginacao.visiveis);
  return (
    <>
      <CabecalhoPagina
        title="Triagens de adoção"
        description="Analise cada candidatura com atenção e registre a decisão da equipe."
        action={painel.somenteLeitura ? undefined : "Nova candidatura"}
        onAction={() => abrirJanela({ type: "application" })}
      />
      <FiltrosPagina
        painel={painel}
        statuses={[
          "todos",
          "abertas",
          "nova",
          "triagem",
          "reformulada",
          "ajustes",
          "aprovadas",
          "rejeitada",
          "finalizadas",
          "adotada", "arquivada",
        ]}
        labels={[
          "Todas exceto arquivadas",
          "Em aberto",
          "Novas",
          "Em triagem",
          "Reformuladas",
          "Aguardando ajustes",
          "Aprovadas (inclui adotadas)",
          "Não aprovadas",
          "Finalizadas",
          "Adotadas", "Arquivadas",
        ]}
        count={`${appList.length} candidaturas`}
      />
      {lote.barra}
      <div className="panel table-panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {lote.cabecalho}
                <th>Adotante</th>
                <th>Animal</th>
                <th>Cidade</th>
                <th>Telefone</th>
                <th>Telas</th>
                <th>Já tem gato?</th>
                <th>Recebida em</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {paginacao.visiveis.map((a) => (
                <tr key={a.id}>
                  {lote.linha(a)}
                  <td>
                    <strong>{a.name}</strong>
                    <small>{a.email}</small>
                    <small>Código: {codigoFormulario(a)}</small>
                    {a.formularioPendente && <small>Recebido no Forms · Aguardando linha única em TRIAGENS</small>}
                    {a.nomeDivergente && <small style={{color:"#885013"}}>Nome diferente em TRIAGENS. Exibindo o Forms.</small>}
                  </td>
                  <td className="triagem-animais-celula">
                    <AnimaisDaTriagem candidatura={a} painel={painel} />
                  </td>
                  <td>{a.cidade || "Não informado"}</td>
                  <td>{a.phone || "Não informado"}</td>
                  <td>{respostaTela(a.screens)}</td>
                  <td>{a.temGato || "Não informado"}</td>
                  <td>{formatarData(a.createdAt)}</td>
                  <td>
                    <span className={`badge ${statusColor[a.status]}`}>
                      {a.etapaAprovacao==="Desistiu"?"Desistiu":appStatus[a.status]}
                    </span>
                    {a.quemTriou && <small style={{display:"block",marginTop:5,overflowWrap:"anywhere",whiteSpace:"normal"}}>Quem triou: <b>{a.quemTriou}</b></small>}
                    {a.status==="aprovada" && a.etapaAprovacao && <small className="triagem-motivo">{a.etapaAprovacao}</small>}
                    {a.status === "rejeitada" && !a.etapaAprovacao && a.motivoReprovacao && <small className="triagem-motivo" title={a.motivoReprovacao}>{a.motivoReprovacao}</small>}
                  </td>
                  <td>
                    <button
                      className="table-action"
                      onClick={() =>
                        abrirJanela({ type: "screening", item: a })
                      }
                    >
                      {["aprovada", "rejeitada", "adotada", "arquivada"].includes(a.status) ? "Visualizar" : "Abrir"} <ArrowUpRight size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {appList.length === 0 && (
          <ListaVazia text="Nenhuma candidatura encontrada." />
        )}
      </div>
      <PaginacaoLista nome="triagens" total={ordenadas.length} {...paginacao} />
    </>
  );
}
