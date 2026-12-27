CREATE TABLE membros (id TEXT PRIMARY KEY,nome TEXT NOT NULL,email TEXT NOT NULL COLLATE NOCASE UNIQUE,perfil TEXT NOT NULL CHECK(perfil IN ('coordination','volunteer')),ativo INTEGER NOT NULL DEFAULT 1 CHECK(ativo IN(0,1)));
CREATE TABLE auditoria (id INTEGER PRIMARY KEY,instante TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),autor TEXT NOT NULL,acao TEXT NOT NULL,entidade TEXT NOT NULL,registro TEXT NOT NULL,campos TEXT NOT NULL,resultado TEXT NOT NULL,ip TEXT,sessao TEXT UNIQUE);
CREATE INDEX auditoria_por_autor ON auditoria(autor,id);
CREATE INDEX auditoria_por_data ON auditoria(instante);
