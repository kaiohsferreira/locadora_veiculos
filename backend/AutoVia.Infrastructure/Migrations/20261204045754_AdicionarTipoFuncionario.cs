using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AutoVia.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AdicionarTipoFuncionario : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "tipo",
                table: "funcionario",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "LOCADORA");

            migrationBuilder.AddCheckConstraint(
                name: "ck_funcionario_tipo",
                table: "funcionario",
                sql: "tipo IN ('LOCADORA', 'AUTOVIA')");

            migrationBuilder.Sql("UPDATE funcionario SET tipo = 'AUTOVIA' WHERE cargo = 'ADMINISTRADOR' AND ativo = TRUE AND disabled_at IS NULL AND id_empresa IN (SELECT id_empresa FROM empresa WHERE operadora = TRUE AND disabled_at IS NULL);");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_funcionario_tipo",
                table: "funcionario");

            migrationBuilder.DropColumn(
                name: "tipo",
                table: "funcionario");
        }
    }
}
