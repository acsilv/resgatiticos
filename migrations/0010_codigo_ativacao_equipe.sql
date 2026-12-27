ALTER TABLE membros ADD COLUMN auth_user_id TEXT;
ALTER TABLE membros ADD COLUMN codigo_acesso_hash TEXT;
ALTER TABLE membros ADD COLUMN codigo_acesso_expira TEXT;
ALTER TABLE membros ADD COLUMN codigo_acesso_tentativas INTEGER NOT NULL DEFAULT 0;
