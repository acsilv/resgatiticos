WITH numeradas AS (
  SELECT id, ROW_NUMBER() OVER (
    ORDER BY
      CASE WHEN id GLOB 'a[0-9]*' AND SUBSTR(id, 2) NOT GLOB '*[^0-9]*' THEN 0 ELSE 1 END,
      CASE WHEN id GLOB 'a[0-9]*' AND SUBSTR(id, 2) NOT GLOB '*[^0-9]*' THEN CAST(SUBSTR(id, 2) AS INTEGER) END,
      json_extract(conteudo, '$.createdAt'), id
  ) AS numero
  FROM registros WHERE colecao = 'applications'
)
UPDATE registros
SET conteudo = json_set(conteudo, '$.codigo', 'FORM-' || printf('%04d', (SELECT numero FROM numeradas WHERE numeradas.id = registros.id)))
WHERE colecao = 'applications' AND json_extract(conteudo, '$.codigo') IS NULL;

CREATE UNIQUE INDEX codigo_formulario_unico ON registros(json_extract(conteudo, '$.codigo')) WHERE colecao = 'applications';
UPDATE controle SET revisao = revisao + 1 WHERE id = 1;
