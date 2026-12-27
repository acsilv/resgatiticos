CREATE TABLE IF NOT EXISTS analises_triagem (
  seq INTEGER PRIMARY KEY,
  ponte TEXT NOT NULL,
  formulario TEXT NOT NULL,
  evento TEXT NOT NULL,
  criterios TEXT NOT NULL,
  estado_origem TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS analises_por_ponte ON analises_triagem(ponte,seq);
