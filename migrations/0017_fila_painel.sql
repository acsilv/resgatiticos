CREATE TABLE IF NOT EXISTS fila_triagens (
  ponte TEXT NOT NULL,
  formulario TEXT NOT NULL,
  arquivada INTEGER NOT NULL CHECK (arquivada IN (0,1)),
  autor TEXT NOT NULL,
  instante TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (ponte, formulario)
);
