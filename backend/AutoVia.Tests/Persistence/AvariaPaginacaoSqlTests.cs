using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;

namespace AutoVia.Tests.Persistence
{
    /// <summary>Valida a traducao PostgreSQL sem abrir conexao com banco real.</summary>
    public sealed class AvariaPaginacaoSqlTests
    {
        [Theory]
        [InlineData(4242)]
        [InlineData(5252)]
        public void ConsultaAplicaFiltrosAntesDeLimiteComOrdenacaoEstavel(int empresa)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(empresa, 9, CargoFuncionario.ATENDENTE, false);
            DbContextOptions<AutoViaDbContext> options = new DbContextOptionsBuilder<AutoViaDbContext>().UseNpgsql("Host=localhost;Database=autovia_modelo_teste").Options;
            using AutoViaDbContext db = new AutoViaDbContext(options, contexto);
            AvariaRepository repo = new AvariaRepository(db, new FakeLogService());
            IQueryable<Avaria> consulta = repo.ConsultaPaginaAvariasAtivasDaVistoria(14, 20, 20);
            string sql = consulta.ToQueryString();
            Assert.Contains($"ef_filter__IdEmpresaContexto='{empresa}'", sql);
            Assert.Contains("='True'", sql);
            Assert.Contains("disabled_at IS NULL", sql);
            Assert.Contains("id_vistoria", sql);
            int where = sql.IndexOf("WHERE", StringComparison.Ordinal);
            int order = sql.LastIndexOf("ORDER BY", StringComparison.Ordinal);
            int limit = sql.LastIndexOf("LIMIT", StringComparison.Ordinal);
            int offset = sql.LastIndexOf("OFFSET", StringComparison.Ordinal);
            Assert.True(where >= 0 && order > where && limit > order && offset > limit);
            Assert.Contains("id_avaria", sql.Substring(order, limit - order));
            Assert.Empty(db.ChangeTracker.Entries());
        }

        [Fact]
        public void SemContextoMantemGuardaFailClosedNaConsultaPaginada()
        {
            DbContextOptions<AutoViaDbContext> options = new DbContextOptionsBuilder<AutoViaDbContext>().UseNpgsql("Host=localhost;Database=autovia_modelo_teste").Options;
            using AutoViaDbContext db = new AutoViaDbContext(options, new ContextoEmpresa(new FakeLogService()));
            AvariaRepository repo = new AvariaRepository(db, new FakeLogService());
            string sql = repo.ConsultaPaginaAvariasAtivasDaVistoria(14, 20, 20).ToQueryString();
            Assert.Contains("ef_filter__IdEmpresaContexto='0'", sql);
            Assert.Contains("='False'", sql);
            Assert.Contains("LIMIT", sql);
            Assert.Contains("OFFSET", sql);
        }
    }
}