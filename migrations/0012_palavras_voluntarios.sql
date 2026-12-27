CREATE TABLE IF NOT EXISTS palavras_voluntarios (
  voluntario TEXT PRIMARY KEY REFERENCES membros(id),
  palavra TEXT NOT NULL UNIQUE
);
