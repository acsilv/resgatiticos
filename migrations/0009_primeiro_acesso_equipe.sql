ALTER TABLE membros ADD COLUMN primeiro_acesso INTEGER NOT NULL DEFAULT 0 CHECK(primeiro_acesso IN (0,1));
