CREATE TABLE controle (id INTEGER PRIMARY KEY CHECK(id=1), revisao INTEGER NOT NULL, taxa REAL NOT NULL CHECK(taxa>=0));
INSERT INTO controle VALUES (1,0,150);
CREATE TRIGGER validar_revisao BEFORE UPDATE ON controle
WHEN NEW.revisao != OLD.revisao + 1
BEGIN SELECT RAISE(ABORT,'conflito_revisao'); END;
CREATE TABLE registros (colecao TEXT NOT NULL,id TEXT NOT NULL,ordem INTEGER NOT NULL,conteudo TEXT NOT NULL CHECK(json_valid(conteudo)),PRIMARY KEY(colecao,id));
