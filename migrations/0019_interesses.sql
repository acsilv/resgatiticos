CREATE TABLE IF NOT EXISTS interesses (
  ponte TEXT NOT NULL,
  formulario TEXT NOT NULL,
  candidato TEXT NOT NULL,
  ficha TEXT NOT NULL,
  PRIMARY KEY (ponte, formulario)
);
