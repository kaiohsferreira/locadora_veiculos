START TRANSACTION;
ALTER TABLE cliente ADD versao_sessao integer NOT NULL DEFAULT 0;

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261202021859_AdicionarVersaoSessaoCliente', '10.0.14');

COMMIT;
