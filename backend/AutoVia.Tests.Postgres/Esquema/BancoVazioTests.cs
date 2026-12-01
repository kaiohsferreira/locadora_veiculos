using AutoVia.Tests.Postgres.Arcabouco;
using Xunit;

namespace AutoVia.Tests.Postgres.Esquema
{
    /// <summary>
    /// RF-44 em PostgreSQL real: as 25 migrations aplicam num banco VAZIO (o banco modelo nasce vazio e recebe so o
    /// MigrateAsync e o script 24). As contagens conferem o esquema contra backend/docs/CONFERENCIA_ESQUEMA.md
    /// (26 tabelas, 337 colunas, 56 CHECK, 48 chaves estrangeiras, 44 indices sem chave primaria, 0 UNIQUE).
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class BancoVazioTests
    {
        /// <summary>Migrations do projeto (conferencia: "Migrations do projeto (25)").</summary>
        public const long TotalMigrations = 25;

        /// <summary>Tabelas de negocio e de integracao, sem o historico do EF (quadro "Tabelas: 26").</summary>
        public const long TotalTabelas = 26;

        /// <summary>Colunas das tabelas do projeto (quadro "Colunas: 337").</summary>
        public const long TotalColunas = 337;

        /// <summary>Restricoes CHECK (quadro "CHECK: 56").</summary>
        public const long TotalCheck = 56;

        /// <summary>Chaves estrangeiras (quadro "Chaves estrangeiras: 48").</summary>
        public const long TotalChavesEstrangeiras = 48;

        /// <summary>Indices que nao sao chave primaria (quadro "Indices: 44").</summary>
        public const long TotalIndices = 44;

        /// <summary>Restricoes UNIQUE (quadro "UNIQUE: 0").</summary>
        public const long TotalUnique = 0;

        /// <summary>Nome da tabela de historico do EF, que a contagem de tabelas deixa de fora.</summary>
        public const string TabelaHistorico = "__EFMigrationsHistory";

        /// <summary>Consulta: linhas no historico de migrations.</summary>
        public const string SqlHistorico = "SELECT COUNT(*) FROM \"__EFMigrationsHistory\"";

        /// <summary>Consulta: tabelas-base do schema public, sem o historico.</summary>
        public const string SqlTabelas = "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '__EFMigrationsHistory'";

        /// <summary>Consulta: colunas do schema public, sem o historico.</summary>
        public const string SqlColunas = "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name <> '__EFMigrationsHistory'";

        /// <summary>Consulta: restricoes CHECK (contype c; a NOT NULL do PostgreSQL 18 tem contype n e fica de fora).</summary>
        public const string SqlCheck = "SELECT COUNT(*) FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public' AND c.contype = 'c'";

        /// <summary>Consulta: chaves estrangeiras.</summary>
        public const string SqlChaves = "SELECT COUNT(*) FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public' AND c.contype = 'f'";

        /// <summary>Consulta: indices que nao sao chave primaria.</summary>
        public const string SqlIndices = "SELECT COUNT(*) FROM pg_index i JOIN pg_class t ON t.oid = i.indrelid JOIN pg_namespace n ON n.oid = t.relnamespace WHERE n.nspname = 'public' AND NOT i.indisprimary";

        /// <summary>Consulta: restricoes UNIQUE declaradas (contype u).</summary>
        public const string SqlUnique = "SELECT COUNT(*) FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public' AND c.contype = 'u'";

        /// <summary>Consulta: indices unicos que nao sao chave primaria (a chave unica nao pode existir por indice).</summary>
        public const string SqlIndicesUnicosSemPk = "SELECT COUNT(*) FROM pg_index i JOIN pg_class t ON t.oid = i.indrelid JOIN pg_namespace n ON n.oid = t.relnamespace WHERE n.nspname = 'public' AND i.indisunique AND NOT i.indisprimary";

        /// <summary>Consulta: a constraint de periodo da manutencao, usada para provar o nome real da restricao.</summary>
        public const string SqlCheckManutencaoPeriodo = "SELECT COUNT(*) FROM pg_constraint WHERE conname = 'ck_manutencao_periodo' AND contype = 'c'";

        /// <summary>As 25 migrations aplicam num banco vazio: historico com 25 linhas e nenhuma pendente.</summary>
        [FatoPostgres]
        public async Task MigrationsAplicamNumBancoVazio_HistoricoComVinteECinco()
        {
            string modelo = await BancosPostgres.GarantirModeloAsync();

            long historico = await BancosPostgres.ContarNoBancoAsync(modelo, SqlHistorico);

            Assert.Equal(TotalMigrations, historico);
        }

        /// <summary>O esquema aplicado tem 26 tabelas, 337 colunas, 56 CHECK, 48 chaves, 44 indices e nenhum UNIQUE.</summary>
        [FatoPostgres]
        public async Task EsquemaTemOsNumerosDaConferencia()
        {
            string modelo = await BancosPostgres.GarantirModeloAsync();

            Assert.Equal(TotalTabelas, await BancosPostgres.ContarNoBancoAsync(modelo, SqlTabelas));
            Assert.Equal(TotalColunas, await BancosPostgres.ContarNoBancoAsync(modelo, SqlColunas));
            Assert.Equal(TotalCheck, await BancosPostgres.ContarNoBancoAsync(modelo, SqlCheck));
            Assert.Equal(TotalChavesEstrangeiras, await BancosPostgres.ContarNoBancoAsync(modelo, SqlChaves));
            Assert.Equal(TotalIndices, await BancosPostgres.ContarNoBancoAsync(modelo, SqlIndices));
            Assert.Equal(TotalUnique, await BancosPostgres.ContarNoBancoAsync(modelo, SqlUnique));
            Assert.Equal(TotalUnique, await BancosPostgres.ContarNoBancoAsync(modelo, SqlIndicesUnicosSemPk));
        }

        /// <summary>A CHECK do periodo da manutencao existe com o nome que a prova de SQLSTATE 23514 usa.</summary>
        [FatoPostgres]
        public async Task CheckDoPeriodoDaManutencaoTemoNomeEsperado()
        {
            string modelo = await BancosPostgres.GarantirModeloAsync();

            Assert.Equal(1L, await BancosPostgres.ContarNoBancoAsync(modelo, SqlCheckManutencaoPeriodo));
        }
    }
}
