CREATE TABLE IF NOT EXISTS cards_animais (
  ponte TEXT NOT NULL, ficha TEXT NOT NULL, nome TEXT NOT NULL,
  oculto INTEGER NOT NULL, PRIMARY KEY(ponte,ficha)
);
