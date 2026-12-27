const rotulos: Record<string,string> = {
  adoptionId:"Adoção", applicationId:"Triagem", petId:"Animal", larId:"Lar temporário",
  marcoMeses:"Etapa", date:"Data", nextDate:"Próximo contato", volunteerId:"Voluntário",
  wellbeing:"Bem-estar", contact:"Contato", issues:"Ocorrências", notes:"Observações",
  status:"Situação", tipo:"Tipo", destinatario:"Destinatário", text:"Mensagem", read:"Leitura",
  autor:"Autor", instante:"Data e hora", statusAnterior:"Situação anterior", statusNovo:"Nova situação",
  observacao:"Observação", name:"Nome", nome:"Nome", age:"Idade", breed:"Raça", gender:"Sexo",
  color:"Cor", species:"Espécie", conditions:"Saúde", tests:"Exames", vaccines:"Vacinas",
  image:"Foto", foster:"Lar temporário", responsavel:"Responsável", contato:"Contato",
  entrada:"Entrada", faixa:"Faixa etária", castrado:"Castração", adocaoEspecial:"Adoção especial",
  assignee:"Responsável", createdAt:"Data de cadastro", screenedAt:"Data da triagem",
  adoptedAt:"Data da adoção", followupVolunteerId:"Responsável pelo acompanhamento",
  fee:"Taxa", feeStatus:"Situação da taxa", feeDate:"Data do pagamento", feeRecorded:"Pagamento",
  feeDefault:"Taxa padrão", phone:"Telefone", email:"E-mail", cidade:"Cidade", endereco:"Endereço",
  home:"Moradia", motivation:"Motivação", screens:"Telas de proteção", checklist:"Avaliação",
  animalDesejado:"Animal desejado", motivoReprovacao:"Motivo da reprovação", respostas:"Respostas",
  role:"Perfil", permissoes:"Permissões", ativo:"Acesso ativo", capacidade:"Capacidade",
  experience:"Experiência", pontos:"Pontos", atividade:"Atividade", voluntario:"Voluntário",
  temGato:"Já tem gato", fiv:"FIV", felv:"FeLV", resolvida:"Resolução",
};

export function camposLegiveis(acao: string, entidade: string, campos: string) {
  if (acao === "Cadastrou" || !campos) return "";
  if (entidade === "Vínculo da planilha" && /^(Coluna padrão|.+ · [A-Z]{1,3})$/.test(campos))
    return campos;
  const nomes = campos.split(",").map(c => c.trim()).filter(c => Object.hasOwn(rotulos,c)).map(c => rotulos[c]);
  return [...new Set(nomes)].join(", ");
}

export function registroLegivel(entidade: string) {
  if (!entidade.startsWith("/")) return entidade;
  const rotas: Record<string,string> = {
    animais:"Animais", cadastro:"Cadastro", equipe:"Acessos da equipe", auditoria:"Auditoria",
    "validar-animal":"Validação de animal", notificacoes:"Notificações", planilha:"Exportação",
    "primeiro-acesso":"Primeiro acesso", fotos:"Fotos", consulta:"Consulta",
    "vinculos-planilha":"Vínculos da planilha", "palavras-voluntarios":"Palavras-chave",
  };
  return rotas[entidade.split("/")[2]] ?? "Acesso ao painel";
}
