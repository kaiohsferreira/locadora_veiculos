START TRANSACTION;
ALTER TABLE cobranca_extra ADD ambiente_multa character varying(20);

ALTER TABLE cobranca_extra ADD codigo_infracao character varying(50);

ALTER TABLE cobranca_extra ADD data_hora_infracao timestamp without time zone;

ALTER TABLE cobranca_extra ADD identificador_provedor character varying(100);

ALTER TABLE cobranca_extra ADD provedor_multa character varying(50);

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261129192255_AdicionarIdentidadeMultasLocacao', '10.0.14');

COMMIT;

