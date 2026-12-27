CREATE TABLE IF NOT EXISTS termos_partes (
  termo TEXT NOT NULL, ordem INTEGER NOT NULL, base64 TEXT NOT NULL,
  PRIMARY KEY(termo,ordem));
