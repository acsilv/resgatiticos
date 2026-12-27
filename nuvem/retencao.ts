export async function limparHistoricos(banco: D1Database, hoje = new Date().toISOString().slice(0, 10)) {
  const diasAntes = (dias: number) => {
    const data = new Date(`${hoje}T00:00:00Z`);
    data.setUTCDate(data.getUTCDate() - dias);
    return data.toISOString().slice(0, 10);
  };
  await banco.batch([
    banco.prepare("DELETE FROM registros WHERE colecao='notifications' AND date(json_extract(conteudo,'$.date')) < ?").bind(diasAntes(30)),
    banco.prepare("DELETE FROM auditoria WHERE date(instante) < ?").bind(diasAntes(90)),
  ]);
}
