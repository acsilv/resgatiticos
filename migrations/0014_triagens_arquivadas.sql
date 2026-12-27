CREATE TABLE IF NOT EXISTS triagens_arquivadas (
  ponte TEXT NOT NULL,
  formulario TEXT NOT NULL,
  autor TEXT NOT NULL,
  instante TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (ponte, formulario)
);
