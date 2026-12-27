import {
  animal,
  type Cadastro,
  type Animal,
  type Candidatura,
  type Adocao,
  type Acompanhamento,
} from "@/dominio/modelos";
import { gerarId, dataRelativa } from "@/dominio/formatacao";
import { proximoCodigoAnimal } from "@/dominio/identificacao";
import { validarCapacidade } from "@/dominio/lares";
import { concordanciaTaxa, situacaoInicialTaxa, valorTaxaAdocao } from "@/dominio/taxaAdocao";
import { proximoCodigoFormulario } from "@/dominio/codigoFormulario";
import { marcosAcompanhamento, rotuloMarco } from "@/dominio/notificacoes";

function lerCampo(formulario: FormData, chave: string) {
  return String(formulario.get(chave) ?? "");
}
export type Alterar = (
  transformar: (cadastro: Cadastro) => Cadastro,
  mensagem: string,
) => void;
export function criarOperacoes(
  alterarDados: Alterar,
  avisar: (texto: string) => void,
  fotoEnviada: string,
) {
  const salvarAnimal = (fd: FormData, editing?: Animal) =>
    alterarDados(
      (d) => {
        const species = lerCampo(fd, "species");
        const code = editing?.code ?? proximoCodigoAnimal(d.pets, species);
        const lar = d.lares.find((item) => item.id === lerCampo(fd, "larId"));
        if (!lar) throw new Error("Selecione um lar temporário cadastrado.");
        if (!lar.ativo && lar.id !== editing?.larId) throw new Error("Este lar não está disponível para acolher.");
        const record = animal.parse({
          id: editing?.id || gerarId(),
          code,
          name: lerCampo(fd, "name").trim(),
          species,
          breed: lerCampo(fd, "breed").trim(),
          gender: lerCampo(fd, "gender"),
          color: Array.from(
            new Set(
              [
                ...fd.getAll("cores").map(String),
                ...lerCampo(fd, "outraCor").split(","),
              ]
                .map((c) => c.trim())
                .filter(Boolean),
            ),
          ).join(", "),
          situacoes: fd.getAll("situacoes"),
          faixa: lerCampo(fd, "faixa"),
          castrado: lerCampo(fd, "castrado"),
          entrada: lerCampo(fd, "entrada") || undefined,
          responsavel: lerCampo(fd, "responsavel").trim(),
          contato: lerCampo(fd, "contato").trim(),
          fiv: species === "Gato" ? lerCampo(fd, "fiv") : undefined,
          felv: species === "Gato" ? lerCampo(fd, "felv") : undefined,
          age: lerCampo(fd, "age").trim(),
          foster: lar.nome,
          larId: lar.id,
          status: lerCampo(fd, "status"),
          adocaoEspecial: fd.has("adocaoEspecial"),
          image:
            fotoEnviada ||
            lerCampo(fd, "image").trim() ||
            editing?.image || "",
          conditions: lerCampo(fd, "conditions").trim(),
          tests: lerCampo(fd, "tests").trim(),
          vaccines: lerCampo(fd, "vaccines").trim(),
          notes: lerCampo(fd, "notes").trim(),
        });
        const pets = editing
          ? d.pets.map((p) => (p.id === editing.id ? record : p))
          : [record, ...d.pets];
        const atualizado = { ...d, pets };
        validarCapacidade(atualizado, d);
        return atualizado;
      },
      editing ? "Animal atualizado." : "Animal cadastrado com ID único.",
    );
  const cadastrarCandidatura = (fd: FormData) =>
    alterarDados((d) => {
      if (
        !d.pets.some(
          (p) => p.id === lerCampo(fd, "petId") && p.status === "disponivel",
        )
      )
        throw new Error("Selecione um animal disponível.");
      const id = gerarId();
      d.applications.unshift({
        id,
        codigo: proximoCodigoFormulario(d.applications),
        petId: lerCampo(fd, "petId"),
        name: lerCampo(fd, "name").trim(),
        email: lerCampo(fd, "email").trim(),
        phone: lerCampo(fd, "phone").trim(),
        cidade: lerCampo(fd, "cidade").trim(),
        temGato:
          fd.get("temGato") === "Sim"
            ? "Sim"
            : fd.get("temGato") === "Não"
              ? "Não"
              : "Não informado",
        home: lerCampo(fd, "home"),
        screens: lerCampo(fd, "screens") === "sim",
        experience: lerCampo(fd, "experience").trim(),
        motivation: lerCampo(fd, "motivation").trim(),
        createdAt: dataRelativa(),
        status: "nova",
        assignee: (
          d.volunteers.slice(1).find((v) => v.ativo !== false && v.permissoes?.includes("triagens")) ??
          d.volunteers.find((v) => v.ativo !== false)!
        ).id,
        checklist: {},
        notes: "",
      });
      return d;
    }, "Candidatura enviada! A equipe fará a triagem.");
  const avaliarTriagem = (
    fd: FormData,
    record: Candidatura,
    decision: Candidatura["status"],
  ) => {
    if (["aprovada", "rejeitada", "adotada"].includes(record.status)) { avisar("Esta triagem está encerrada e não pode ser editada."); return; }
    const petId = record.petId || lerCampo(fd, "petId");
    if (decision === "aprovada" && !petId) { avisar("Selecione um animal antes de aprovar."); return; }
    if (["ajustes", "reformulada"].includes(decision) && !lerCampo(fd, "notes").trim()) {
      avisar("Descreva o ajuste solicitado ou o retorno recebido.");
      return;
    }
    const checklist = {
      home: lerCampo(fd, "check_home") === "on",
      safety: lerCampo(fd, "check_safety") === "on",
      care: lerCampo(fd, "check_care") === "on",
      fit: lerCampo(fd, "check_fit") === "on",
    };
    if (decision === "aprovada" && !Object.values(checklist).every(Boolean)) {
      avisar("Marque todos os critérios para aprovar.");
      return;
    }
    alterarDados(
      (d) => {
        const animalEscolhido = d.pets.find((p) => p.id === petId);
        if (decision === "aprovada" && (!animalEscolhido || !concordanciaTaxa(animalEscolhido, record)))
          throw new Error("Para aprovar, é necessário concordar com a taxa de R$ 180,00 ou selecionar um animal de adoção especial.");
        d.applications = d.applications.map((a) =>
          a.id === record.id
            ? {
                ...a,
                petId,
                notes: lerCampo(fd, "notes").trim(),
                checklist: {...checklist, fotosTelas: lerCampo(fd, "check_fotosTelas") === "on"},
                status: decision,
                screenedAt: ["aprovada", "rejeitada"].includes(decision)
                  ? dataRelativa()
                  : a.screenedAt,
              }
            : a,
        );
        if (decision === "aprovada") {
          d.pets = d.pets.map((p) =>
            p.id === petId ? { ...p, status: "reservado" } : p,
          );
          if (!d.adoptions.some((a) => a.applicationId === record.id))
            d.adoptions.unshift({
              id: gerarId(),
              applicationId: record.id,
              petId,
              volunteerId: d.volunteers.find((v) => v.ativo !== false && v.permissoes?.includes("adocoes"))?.id ?? d.volunteers[0].id,
              status: "taxa_pendente",
              fee: valorTaxaAdocao(animalEscolhido!, record, d.settings.feeDefault),
              feeStatus: situacaoInicialTaxa(animalEscolhido!),
              feeDate: "",
              adoptedAt: "",
            });
        }
        return d;
      },
      decision === "aprovada"
        ? "Candidatura aprovada e adoção iniciada."
        : "Triagem atualizada.",
    );
  };
  const registrarTaxa = (fd: FormData, record: Adocao) =>
    alterarDados((d) => {
      if (record.feeStatus === "dispensada") throw new Error("Esta adoção especial tem taxa dispensada.");
      d.adoptions = d.adoptions.map((a) =>
        a.id === record.id
          ? {
              ...a,
              fee: Number(lerCampo(fd, "fee")),
              feeRecorded: true,
              feeStatus: lerCampo(fd, "feeStatus"),
              feeDate:
                lerCampo(fd, "feeStatus") === "paga"
                  ? lerCampo(fd, "feeDate") || dataRelativa()
                  : "",
            }
          : a,
      );
      return d;
    }, "Dados da taxa atualizados.");
  const concluirAdocao = (record: Adocao) => {
    if (record.feeStatus !== "paga" && record.feeStatus !== "dispensada") {
      avisar("Registre a taxa como paga antes de concluir.");
      return;
    }
    alterarDados((d) => {
      d.adoptions = d.adoptions.map((a) =>
        a.id === record.id
          ? { ...a, status: "concluida", adoptedAt: dataRelativa(), followupVolunteerId: d.volunteers.find((v) => v.ativo !== false && v.permissoes?.includes("acompanhamentos"))?.id ?? d.volunteers[0].id }
          : a,
      );
      d.pets = d.pets.map((p) =>
        p.id === record.petId ? { ...p, status: "adotado" } : p,
      );
      d.applications = d.applications.map((a) =>
        a.id === record.applicationId ? { ...a, status: "adotada" } : a,
      );
      return d;
    }, "Adoção concluída! Contatos previstos para 15 dias, 2, 3 e 6 meses.");
  };
  const salvarAcompanhamento = (fd: FormData, editing?: Acompanhamento) =>
    alterarDados(
      (d) => {
        const adocao = d.adoptions.find((item) => item.id === lerCampo(fd, "adoptionId") && item.status === "concluida");
        if (!adocao) throw new Error("Selecione uma adoção concluída.");
        const marcoMeses = Number(lerCampo(fd, "marcoMeses"));
        if (![0.5, 2, 3, 6].includes(marcoMeses)) throw new Error("Selecione uma etapa do acompanhamento.");
        const marco = marcosAcompanhamento(adocao.adoptedAt, d.followups.filter((item) => item.adoptionId === adocao.id)).find((item) => item.meses === marcoMeses)!;
        if (marco.registro && marco.registro.id !== editing?.id) throw new Error("Este acompanhamento já foi registrado.");
        if (!editing && lerCampo(fd, "date") < marco.data) throw new Error(`O acompanhamento de ${rotuloMarco(marcoMeses)} está previsto para ${marco.data.split("-").reverse().join("/")}.`);
        const record = {
          id: editing?.id || gerarId(),
          adoptionId: adocao.id,
          marcoMeses: marcoMeses as 0.5 | 2 | 3 | 6,
          date: lerCampo(fd, "date"),
          nextDate: "",
          volunteerId: adocao.followupVolunteerId ?? lerCampo(fd, "volunteerId"),
          wellbeing: lerCampo(fd, "wellbeing").trim(),
          contact: lerCampo(fd, "contact"),
          issues: lerCampo(fd, "issues").trim(),
          notes: lerCampo(fd, "notes").trim(),
          status: "concluido",
        };
        d.followups = editing
          ? d.followups.map((f) => (f.id === editing.id ? record : f))
          : [record, ...d.followups];
        return d;
      },
      editing ? "Acompanhamento atualizado." : "Acompanhamento registrado.",
    );
  return {
    salvarAnimal,
    cadastrarCandidatura,
    avaliarTriagem,
    registrarTaxa,
    concluirAdocao,
    salvarAcompanhamento,
  };
}
