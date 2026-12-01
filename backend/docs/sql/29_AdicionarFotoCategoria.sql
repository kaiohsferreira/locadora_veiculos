START TRANSACTION;
ALTER TABLE categoria ADD chave_foto character varying(200);

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261201165948_AdicionarFotoCategoria', '10.0.14');

COMMIT;
