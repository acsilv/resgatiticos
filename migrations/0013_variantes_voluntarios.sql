CREATE TABLE IF NOT EXISTS variantes_voluntarios (
  palavra TEXT PRIMARY KEY,
  voluntario TEXT NOT NULL REFERENCES membros(id),
  posicao INTEGER NOT NULL CHECK (posicao BETWEEN 0 AND 7),
  UNIQUE (voluntario, posicao)
);

INSERT OR IGNORE INTO variantes_voluntarios (palavra, voluntario, posicao)
SELECT palavra, voluntario, 0 FROM palavras_voluntarios;
