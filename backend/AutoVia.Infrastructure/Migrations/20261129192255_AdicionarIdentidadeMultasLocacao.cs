using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AutoVia.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AdicionarIdentidadeMultasLocacao : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ambiente_multa",
                table: "cobranca_extra",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "codigo_infracao",
                table: "cobranca_extra",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "data_hora_infracao",
                table: "cobranca_extra",
                type: "timestamp without time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "identificador_provedor",
                table: "cobranca_extra",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "provedor_multa",
                table: "cobranca_extra",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ambiente_multa",
                table: "cobranca_extra");

            migrationBuilder.DropColumn(
                name: "codigo_infracao",
                table: "cobranca_extra");

            migrationBuilder.DropColumn(
                name: "data_hora_infracao",
                table: "cobranca_extra");

            migrationBuilder.DropColumn(
                name: "identificador_provedor",
                table: "cobranca_extra");

            migrationBuilder.DropColumn(
                name: "provedor_multa",
                table: "cobranca_extra");
        }
    }
}
