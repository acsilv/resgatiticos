CREATE TABLE interesses_conjuntos (
  ponte TEXT NOT NULL,
  formulario TEXT NOT NULL,
  candidato TEXT NOT NULL,
  ficha TEXT NOT NULL,
  PRIMARY KEY (ponte, formulario, ficha)
);
INSERT INTO interesses_conjuntos SELECT ponte,formulario,candidato,ficha FROM interesses;
ALTER TABLE interesses RENAME TO interesses_antes_conjunta;
ALTER TABLE interesses_conjuntos RENAME TO interesses;
