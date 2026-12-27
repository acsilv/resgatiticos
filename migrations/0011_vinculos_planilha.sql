CREATE TABLE IF NOT EXISTS vinculos_planilha (
  ponte TEXT PRIMARY KEY,
  revisao INTEGER NOT NULL CHECK (revisao >= 0),
  campos TEXT NOT NULL CHECK (json_valid(campos))
);
