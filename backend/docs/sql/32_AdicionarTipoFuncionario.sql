START TRANSACTION;
ALTER TABLE funcionario ADD tipo character varying(20) NOT NULL DEFAULT 'LOCADORA';

ALTER TABLE funcionario ADD CONSTRAINT ck_funcionario_tipo CHECK (tipo IN ('LOCADORA', 'AUTOVIA'));

UPDATE funcionario SET tipo = 'AUTOVIA' WHERE cargo = 'ADMINISTRADOR' AND ativo = TRUE AND disabled_at IS NULL AND id_empresa IN (SELECT id_empresa FROM empresa WHERE operadora = TRUE AND disabled_at IS NULL);

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261204045754_AdicionarTipoFuncionario', '10.0.14');

COMMIT;

