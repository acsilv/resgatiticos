export type GrupoDeOrigem = {
  id: string;
  titulo: string;
  campos: Array<{ campo: string; fontes: string[]; regra: string }>;
};

const gatos = (colunas: string) => `GATOS DISPONÍVEIS · ${colunas}`;
const caes = (colunas: string) => `CÃES · ${colunas}`;
const triagens = (colunas: string) => `TRIAGENS · ${colunas}`;
const forms = (colunas: string) => `FORMS | RESGATITICOS · ${colunas}`;
const reprovados = (colunas: string) => `REPROVADOS · ${colunas}`;
const pos = (colunas: string) => `PÓS-ADOÇÃO · ${colunas}`;
const campo = (campo: string, fontes: string[], regra: string) => ({ campo, fontes, regra });

export const origemDosDados: GrupoDeOrigem[] = [
  { id: "lares", titulo: "Lares temporários", campos: [
    campo("Lar e responsável", [gatos("I · RESPONSÁVEL")], "Preencha o nome do responsável nas fichas dos gatos acolhidos. O painel reúne os animais com o mesmo nome de responsável."),
    campo("Telefone", [gatos("J · CONTATO"), caes("I · CONTATO")], "O painel exibe o telefone quando há um único número válido para o responsável. Um cão entra no mesmo grupo quando seu contato coincide com um telefone associado a um único responsável."),
    campo("Animais no lar e ocupação", [gatos("A, B, I e J"), caes("B, C e I")], "A ocupação conta os animais vinculados que ainda não foram adotados. O botão Animais no lar abre a lista com esse filtro."),
    campo("Endereço, capacidade e vagas", [], "O modelo atual não tem campos de cadastro de lares para essas informações. O painel exibe a capacidade como não informada."),
  ] },
  { id: "animais", titulo: "Animais", campos: [
    campo("Nome e espécie", [gatos("A · GATO"), caes("B · NOME/PORTE")], "A espécie vem da aba. Preencha o nome do animal na coluna indicada."),
    campo("Disponibilidade", [gatos("B · DISPONIBILIDADE"), caes("C · DISPONIBILIDADE")], "O painel reconhece adotado, reservado e indisponível. Os demais status de fichas reconhecidas entram como disponíveis. Após o separador Adotados, a ficha precisa ter um status reconhecido, como Imediato."),
    campo("Cor, idade, sexo e saúde", [gatos("E a H"), caes("E a H")], "A saúde também alimenta as informações de condições e testes. O texto sobre castração é usado quando a ficha o informa."),
    campo("Faixa etária", [gatos("K · FAIXA ETÁRIA PÓS-ADOÇÃO"), caes("F · IDADE")], "O painel reconhece filhote, adulto e idoso no texto."),
    campo("Observações", [gatos("D · SITUAÇÃO"), caes("D · SITUAÇÃO")], "O conteúdo aparece na ficha do animal."),
    campo("Data de entrada e espera pela adoção", [gatos("C · Data de entrada/saída")], "A leitura atual usa a data válida de entrada para gatos ainda não adotados. O filtro de espera precisa dessa data."),
    campo("Adoção especial", [gatos("L · ISENÇÃO DE TAXA?"), caes("K · ISENÇÃO DE TAXA?")], "Marque Sim para indicar a isenção na ficha do animal."),
    campo("Foto e código do animal", [], "O ícone corresponde à espécie quando não há foto. O código da ficha é gerado pelo painel a partir da aba e da linha."),
  ] },
  { id: "triagem", titulo: "Triagem", campos: [
    campo("Número do formulário e vínculo", [triagens("A · N° FORMS"), forms("B · número do formulário"), reprovados("A · N° FORMULÁRIO")], "Use o mesmo número nas abas. O painel cruza os registros pelo número e evita relacionar fichas ambíguas."),
    campo("Animal desejado e espécie", [triagens("B · NOME GATO"), forms("D · espécie")], "O painel procura um único animal compatível com o nome e, quando disponível, a espécie do formulário."),
    campo("Nome da pessoa adotante", [triagens("C · NOME ADOTANTE"), forms("G · nome"), reprovados("B · Nome")], "A triagem tem prioridade. O formulário e a aba Reprovados completam o campo quando necessário."),
    campo("Cidade, telefone e e-mail", [triagens("D e E · CIDADE e TELEFONE"), forms("K, O e AU · telefone, cidade e e-mail"), reprovados("C e D · Contato e E-mail")], "Cidade e telefone usam primeiro a triagem. O e-mail vem do formulário ou da aba Reprovados."),
    campo("Telas e presença de gatos", [triagens("F e G · TELAS e JÁ TEM GATO?")], "Esses campos alimentam os indicadores na ficha da triagem."),
    campo("Etapa e pessoa responsável", [triagens("H e I · STATUS e Quem triou"), reprovados("A · N° FORMULÁRIO")], "O status vem do texto da coluna H. Uma reprovação vinculada também pode encerrar uma triagem aberta. A coluna I é cruzada com as palavras-chave cadastradas em Voluntários."),
    campo("Observações e motivo", [triagens("J e K · OBS e MOTIVO"), reprovados("G · Histórico")], "O painel reúne os textos preenchidos desses campos."),
    campo("Envio e respostas do formulário", [forms("A · data do envio"), forms("D a G, I a Q, R a AE, AH, AU, AW e BA")], "A data válida ordena as triagens. As colunas de respostas alimentam a ficha, incluindo perfil, moradia, proteção, rotina, experiência com animais e concordância com a taxa."),
  ] },
  { id: "adocoes", titulo: "Adoções", campos: [
    campo("Adoção concluída e data", [pos("A, B, E e F · formulário, animal, DATA ADOÇÃO e NOME TUTOR"), triagens("A · formulário"), forms("B e D · formulário e espécie")], "Uma linha com animal e data de adoção válidos entra no histórico. O pós-adoção tem prioridade no nome do animal. Linhas do mesmo formulário com o mesmo animal e data entram uma vez. Animais distintos do mesmo formulário aparecem separadamente. O vínculo com a triagem depende do número do formulário."),
    campo("Taxa dispensada", [pos("V · ISENÇÃO DE TAXA?")], "Marque Sim quando houver isenção. O campo descreve a isenção da adoção concluída."),
    campo("Pagamento, valor e data da taxa", [], "Esses dados não têm campos vinculados no modelo atual. Fora das isenções, o painel exibe o pagamento como Sem registro."),
    campo("Adoção em andamento", [], "O modelo atual já registra triagens aprovadas. A etapa Adoções usa o histórico com data de adoção e vínculo confirmado."),
  ] },
  { id: "pos-adocao", titulo: "Pós-adoção", campos: [
    campo("Primeiro controle", [pos("J a M · controle, contato realizado, quem contatou e observações")], "Marque o contato na coluna K. A palavra-chave cadastrada em Voluntários é comparada com a coluna L. Quando J traz somente um prazo em texto, a etapa pode ficar registrada sem uma data de contato."),
    campo("Casos sem data da adoção", [pos("B, E, K, P e S · animal, data e contatos realizados")], "Um caso com animal identificado e contato confirmado aparece no pós-adoção mesmo quando falta a data da adoção. Ele fica fora do total de adoções até que exista uma data válida."),
    campo("Segundo controle", [pos("O, P e Q · controle, contato realizado e observações")], "Marque o contato na coluna P e registre as observações em Q."),
    campo("Terceiro controle", [pos("R, S e T · controle, contato realizado e observações")], "Marque o contato na coluna S e registre as observações em T."),
    campo("Próximo contato", [pos("J, O, R e U · datas dos controles"), pos("E · DATA ADOÇÃO")], "A próxima data é a mais antiga entre os controles agendados que ainda estão pendentes. Quando a célula traz apenas dia e mês, o ano é resolvido pela data da adoção. A coluna U não informa se o quarto contato foi realizado."),
  ] },
  { id: "visao-geral", titulo: "Visão geral e relatórios", campos: [
    campo("Adoções por mês e por espécie", [pos("E · DATA ADOÇÃO"), gatos("A"), caes("B"), forms("D · espécie")], "O painel agrupa as adoções registradas por data e por espécie. Adoções sem indicação de espécie aparecem em uma categoria própria."),
    campo("Fila de triagem, motivos e prazos", [triagens("H e K · STATUS e MOTIVO"), reprovados("G · Histórico"), forms("A · data do envio"), pos("J, O, R e U · datas dos controles")], "Os totais vêm das etapas da triagem. Os motivos usam o texto da coluna K, com o histórico de Reprovados como alternativa. Os prazos vêm das datas preenchidas no pós-adoção."),
    campo("Proteção das janelas e idade", [forms("T e U · proteção e itens de proteção")], "O painel conta uma vez cada triagem vinculada a um formulário que menciona falta de telas em T ou U. A idade média precisa de uma idade numérica e fica sem valor quando esse dado não está disponível."),
    campo("Equipe e exportação", ["Cadastro de equipe do dashboard"], "Os perfis e as permissões vêm do cadastro da equipe. Os relatórios usam os registros que o dashboard montou a partir das fontes desta página."),
  ] },
];
