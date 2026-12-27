import { zipSync, strToU8 } from "fflate";
import type { Cadastro } from "../dominio/modelos";
import { dataDeSaida, faixaDoAnimal } from "../dominio/catalogoAnimal";
import { codigoFormulario } from "../dominio/codigoFormulario";
import { topicos } from "../dominio/formularioAdocao";
type Celula = string | number | Date | undefined;
const data = (valor?: string) =>
  valor ? new Date(valor + "T00:00:00Z") : undefined;
const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const escapar = (v: string) =>
  v
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
function colunaExcel(indice: number): string {
  let resultado = "";
  for (let numero = indice; numero > 0; numero = Math.floor((numero - 1) / 26)) resultado = String.fromCharCode(65 + (numero - 1) % 26) + resultado;
  return resultado;
}
function folha(linhas: Celula[][]) {
  const colunas = linhas[0]
    .map((_, i) => {
      const largura = linhas.reduce((maior, linha) => {
        const valor = linha[i];
        return Math.max(
          maior,
          valor instanceof Date ? 12 : String(valor ?? "").length + 2,
        );
      }, 12);
      return (
        '<col min="' +
        (i + 1) +
        '" max="' +
        (i + 1) +
        '" width="' +
        Math.min(45, largura) +
        '" customWidth="1"/>'
      );
    })
    .join("");
  const ultimaColuna = colunaExcel(linhas[0].length);
  const celula = (v: Celula, cabecalho = false) =>
    v === undefined
      ? "<c/>"
      : v instanceof Date && Number.isFinite(v.getTime())
        ? '<c s="1"><v>' + String(v.getTime() / 86400000 + 25569) + "</v></c>"
        : typeof v === "number"
          ? `<c${cabecalho ? ' s="2"' : ""}><v>` + v + "</v></c>"
          : `<c${cabecalho ? ' s="2"' : ""} t="inlineStr"><is><t xml:space="preserve">` +
            escapar(String(v)) +
            "</t></is></c>";
  return (
    '<worksheet xmlns="' +
    ns +
    '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>' +
    colunas +
    "</cols><sheetData>" +
    linhas.map((l, indice) => "<row>" + l.map((valor) => celula(valor, indice === 0)).join("") + "</row>").join("") +
    '</sheetData><autoFilter ref="A1:' +
    ultimaColuna +
    linhas.length +
    '"/></worksheet>'
  );
}
function montarTabelas(d: Pick<Cadastro, "pets" | "volunteers" | "adoptions" | "applications" | "followups" | "lares" | "triageEvents" | "conquistas">) {
  const animais = new Map(d.pets.map((p) => [p.id, p]));
  const equipe = new Map(d.volunteers.map((v) => [v.id, v.name]));
  const adocoes = new Map(d.adoptions.map((a) => [a.id, a]));
  const adotantes = new Map(d.applications.map((a) => [a.id, a.name]));
  const codigosTriagem = new Map(d.applications.map((a) => [a.id, codigoFormulario(a)]));
  const pet = (id: string) => animais.get(id),
    nome = (id: string) => equipe.get(id);
  const tabelas: Record<string, Celula[][]> = {
    Animais: [
      [
        "ID",
        "Código",
        "Nome",
        "Espécie",
        "Raça",
        "Sexo",
        "Cores",
        "Idade",
        "Faixa",
        "Disponibilidade",
        "Situação",
        "Entrada",
        "Saída",
        "Lar temporário",
        "Responsável",
        "Contato",
        "Castrado",
        "FIV",
        "FeLV",
        "Condições",
        "Testes",
        "Vacinas",
        "Notas",
      ],
      ...d.pets.map((p) => [
        p.id,
        p.code,
        p.name,
        p.species,
        p.breed,
        p.gender,
        p.color,
        p.age,
        faixaDoAnimal(p),
        p.status,
        p.situacoes?.join(", "),
        data(p.entrada),
        data(dataDeSaida(p, d.adoptions)),
        p.foster,
        p.responsavel,
        p.contato,
        p.castrado,
        p.fiv,
        p.felv,
        p.conditions,
        p.tests,
        p.vaccines,
        p.notes,
      ]),
    ],
    Triagens: [
      [
        "Código do formulário",
        "ID interno",
        "ID animal",
        "Código",
        "Animal",
        "Adotante",
        "Cidade",
        "Telefone",
        "E-mail",
        "Moradia",
        "Telas",
        "Já tem gato",
        "Experiência",
        "Motivação",
        "Status",
        "Entrada",
        "Avaliação",
        "ID responsável",
        "Responsável",
        "Critérios atendidos",
        "Notas",
      ],
      ...d.applications.map((a) => [
        codigoFormulario(a),
        a.id,
        a.petId,
        pet(a.petId)?.code,
        pet(a.petId)?.name,
        a.name,
        a.cidade,
        a.phone,
        a.email,
        a.home,
        a.screens === undefined ? "Não informado" : a.screens ? "Sim" : "Não",
        a.temGato,
        a.experience,
        a.motivation,
        a.status,
        data(a.createdAt),
        data(a.screenedAt),
        a.assignee,
        nome(a.assignee),
        Object.keys(a.checklist)
          .filter((k) => a.checklist[k])
          .map(k=> k==="fotosTelas" ? "Enviou fotos das telas de proteção" : k)
          .join(", "),
        a.notes,
      ]),
    ],
    Adoções: [
      [
        "ID",
        "Código do formulário",
        "ID interno da triagem",
        "ID animal",
        "Código",
        "Animal",
        "ID responsável",
        "Responsável",
        "Status",
        "Taxa",
        "Pagamento",
        "Data do pagamento",
        "Adoção",
        "Adotante",
        "Responsável pós-adoção",
      ],
      ...d.adoptions.filter(a => !a.registroPosAdocao || a.adoptedAt).map((a) => [
        a.id,
        a.registroPosAdocao?.formulario || codigosTriagem.get(a.applicationId),
        a.applicationId,
        a.petId,
        pet(a.petId)?.code,
        a.registroPosAdocao?.animal ?? pet(a.petId)?.name,
        a.volunteerId,
        nome(a.volunteerId),
        a.status,
        a.controlesPlanilha && a.feeStatus !== "dispensada" ? undefined : a.fee,
        a.controlesPlanilha && !a.feeStatus ? "Sem registro" : a.feeStatus,
        data(a.feeDate),
        data(a.adoptedAt),
        a.registroPosAdocao?.tutor || adotantes.get(a.applicationId),
        nome(a.followupVolunteerId ?? ""),
      ]),
    ],
    Acompanhamentos: [
      [
        "ID",
        "ID adoção",
        "Código do animal",
        "Animal",
        "Adotante",
        "Etapa (meses)",
        "Data",
        "Próximo contato",
        "ID responsável",
        "Responsável",
        "Bem-estar",
        "Contato",
        "Problemas",
        "Notas",
        "Status",
      ],
      ...d.followups.map((a) => [
        a.id,
        a.adoptionId,
        pet(adocoes.get(a.adoptionId)?.petId ?? "")?.code,
        adocoes.get(a.adoptionId)?.registroPosAdocao?.animal ?? pet(adocoes.get(a.adoptionId)?.petId ?? "")?.name,
        adocoes.get(a.adoptionId)?.registroPosAdocao?.tutor || adotantes.get(adocoes.get(a.adoptionId)?.applicationId ?? ""),
        a.marcoMeses ?? "Registro anterior",
        data(a.date),
        data(a.nextDate),
        a.volunteerId,
        nome(a.volunteerId),
        a.wellbeing,
        a.contact,
        a.issues,
        a.notes,
        a.status,
      ]),
    ],
    Lares: [["ID", "Nome", "Responsável", "Contato", "Cidade", "Endereço", "Capacidade", "Ativo"], ...d.lares.map((lar) => [lar.id, lar.nome, lar.responsavel, lar.contato, lar.cidade, lar.endereco, lar.capacidade ?? "Não informada", lar.ativo ? "Sim" : "Não"])],
    Equipe: [["ID", "Nome", "E-mail", "Função", "Permissões", "Ativo"], ...d.volunteers.map((item) => [item.id, item.name, item.email, item.role, item.permissoes?.join(", "), item.ativo === false ? "Não" : "Sim"])],
    "Histórico triagens": [["ID", "Formulário", "Adotante", "Data e hora", "Responsável", "De", "Para", "Observação"], ...d.triageEvents.map((item) => [item.id, codigosTriagem.get(item.applicationId), adotantes.get(item.applicationId), item.instante, item.autor === "formulario" ? "Formulário" : nome(item.autor), item.statusAnterior, item.statusNovo, item.observacao])],
    Conquistas: [["ID", "Voluntário", "Atividade", "Pontos", "Registro", "Data"], ...d.conquistas.map((item) => [item.id, nome(item.voluntario), item.atividade, item.pontos, item.registro, data(item.instante.slice(0, 10))])],
  };
  for (const [indice, topico] of topicos.entries()) {
    const abas = ["Form - dados", "Form - adoção", "Form - moradia", "Form - família"];
    tabelas[abas[indice]] = [
      ["Formulário", "Adotante", "Animal", ...topico.campos.map(([, rotulo]) => rotulo)],
      ...d.applications.map((item) => [codigoFormulario(item), item.name, pet(item.petId)?.name, ...topico.campos.map(([chave]) => { const resposta = item.respostas?.[chave]; return Array.isArray(resposta) ? resposta.join("; ") : resposta ?? ""; })]),
    ];
  }
  return tabelas;
}

export type SelecaoExcel = Record<string, number[]>;

export const abasExcel = Object.entries(montarTabelas({
  pets: [], volunteers: [], adoptions: [], applications: [],
  followups: [], lares: [], triageEvents: [], conquistas: [],
})).map(([nome, [cabecalho]]) => ({ nome, colunas: cabecalho.map(String) }));

export function selecaoExcelValida(valor: unknown): valor is SelecaoExcel {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return false;
  const entradas = Object.entries(valor);
  return entradas.length > 0 && entradas.every(([nome, indices]) => {
    const aba = abasExcel.find((item) => item.nome === nome);
    return aba && Array.isArray(indices) && indices.length > 0 &&
      new Set(indices).size === indices.length &&
      indices.every((i) => Number.isInteger(i) && i >= 0 && i < aba.colunas.length);
  });
}

export function gerarPlanilha(d: Cadastro, selecao?: SelecaoExcel) {
  const completas = montarTabelas(d);
  const tabelas = selecao ? Object.fromEntries(Object.entries(completas).flatMap(([nome, linhas]) => {
    if (!Object.hasOwn(selecao, nome)) return [];
    const indices = [...selecao[nome]].sort((a, b) => a - b);
    return [[nome, linhas.map((linha) => indices.map((i) => linha[i]))]];
  })) : completas;
  const pacote: Record<string, Uint8Array> = {};
  const incluir = (path: string, xml: string) => {
    pacote[path] = strToU8('<?xml version="1.0" encoding="UTF-8"?>' + xml);
  };
  const abas = Object.keys(tabelas);
  const vinculos = (lista: string[]) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    lista.join("") +
    "</Relationships>";
  const vinculo = (id: number, tipo: string, alvo: string) =>
    '<Relationship Id="rId' +
    id +
    '" Type="' +
    rel +
    "/" +
    tipo +
    '" Target="' +
    alvo +
    '"/>';
  incluir(
    "_rels/.rels",
    vinculos([vinculo(1, "officeDocument", "xl/workbook.xml")]),
  );
  incluir(
    "xl/workbook.xml",
    '<workbook xmlns="' +
      ns +
      '" xmlns:r="' +
      rel +
      '"><sheets>' +
      abas
        .map(
          (n, i) =>
            '<sheet name="' +
            n +
            '" sheetId="' +
            (i + 1) +
            '" r:id="rId' +
            (i + 1) +
            '"/>',
        )
        .join("") +
      "</sheets></workbook>",
  );
  incluir(
    "xl/_rels/workbook.xml.rels",
    vinculos([
      ...abas.map((_, i) =>
        vinculo(i + 1, "worksheet", "worksheets/sheet" + (i + 1) + ".xml"),
      ),
      vinculo(abas.length + 1, "styles", "styles.xml"),
    ]),
  );
  incluir(
    "xl/styles.xml",
    '<styleSheet xmlns="' +
      ns +
      '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF42676B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="14" applyNumberFormat="1"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
  );
  const tipo = (path: string, t: string) =>
    '<Override PartName="/xl/' +
    path +
    '" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.' +
    t +
    '+xml"/>';
  incluir(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      tipo("workbook.xml", "sheet.main") +
      tipo("styles.xml", "styles") +
      abas
        .map((_, i) => tipo("worksheets/sheet" + (i + 1) + ".xml", "worksheet"))
        .join("") +
      "</Types>",
  );
  abas.forEach((n, i) =>
    incluir("xl/worksheets/sheet" + (i + 1) + ".xml", folha(tabelas[n])),
  );
  return Uint8Array.from(zipSync(pacote));
}
