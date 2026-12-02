START TRANSACTION;
ALTER TABLE cliente ADD ativo boolean NOT NULL DEFAULT TRUE;

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261201213646_AdicionarAtivoCliente', '10.0.14');

COMMIT;
