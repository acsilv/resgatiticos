ALTER TABLE membros ADD COLUMN permissoes TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(permissoes));
