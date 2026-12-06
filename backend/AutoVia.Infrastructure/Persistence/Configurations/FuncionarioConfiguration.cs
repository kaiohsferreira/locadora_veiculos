using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AutoVia.Infrastructure.Persistence.Configurations
{
    public class FuncionarioConfiguration : IEntityTypeConfiguration<Funcionario>
    {
        public void Configure(EntityTypeBuilder<Funcionario> builder)
        {
            builder.ToTable("funcionario", table =>
            {
                table.HasCheckConstraint(
                    "ck_funcionario_cargo",
                    "cargo IN ('ATENDENTE', 'VENDEDOR', 'GESTOR_FROTA', 'FINANCEIRO', 'ADMINISTRATIVO', 'ADMINISTRADOR')");

                table.HasCheckConstraint(
                    "ck_funcionario_tipo",
                    "tipo IN ('LOCADORA', 'AUTOVIA')");
            });

            builder.HasKey(x => x.IdFuncionario).HasName("funcionario_pkey");
            builder.Property(x => x.IdFuncionario).ValueGeneratedOnAdd();

            builder.Property(x => x.Nome).IsRequired(true).HasMaxLength(120);
            builder.Property(x => x.Cpf).IsRequired(true).HasMaxLength(11).IsFixedLength();
            builder.Property(x => x.Matricula).IsRequired(true).HasMaxLength(20);
            builder.Property(x => x.Cargo).IsRequired(true).HasConversion<string>().HasMaxLength(40);
            builder.Property(x => x.Tipo)
                .IsRequired(true)
                .HasConversion<string>()
                .HasMaxLength(20)
                .HasDefaultValue(TipoFuncionario.LOCADORA);
            builder.Property(x => x.Email).IsRequired(false).HasMaxLength(120);
            builder.Property(x => x.DataAdmissao).IsRequired(true).HasColumnType("date");

            // DEFAULT TRUE. O sentinela true faz o EF omitir a coluna no INSERT
            // quando o valor e true (o banco aplica o DEFAULT) e enviar false
            // explicitamente. Sem ele, false seria confundido com "nao informado"
            // e o banco gravaria TRUE.
            builder.Property(x => x.Ativo).IsRequired(true).HasDefaultValue(true).HasSentinel(true);

            builder.HasIndex(x => x.Cpf).HasDatabaseName("idx_funcionario_cpf");
            builder.HasIndex(x => x.Matricula).HasDatabaseName("idx_funcionario_matricula");

            builder.Property(x => x.SenhaHash).IsRequired(false).HasMaxLength(ConstantsValues.TamanhoMaximoSenhaHash);

            // --- Locadora (multi-locadora, T-BE-03a): cada funcionario pertence a uma empresa ---
            builder.Property(x => x.IdEmpresa).IsRequired(true);
            builder.HasIndex(x => x.IdEmpresa).HasDatabaseName("idx_funcionario_empresa");

            builder.HasOne(x => x.Empresa)
                .WithMany(x => x.Funcionarios)
                .HasForeignKey(x => x.IdEmpresa)
                .HasConstraintName("fk_funcionario_empresa")
                .OnDelete(DeleteBehavior.NoAction);

            // --- BaseEntities (created_at, updated_at, disabled_at: exclusao logica) ---
            builder.ConfigureBaseEntities();
        }
    }
}
