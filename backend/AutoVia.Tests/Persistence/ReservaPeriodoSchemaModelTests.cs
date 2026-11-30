using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    public sealed class ReservaPeriodoSchemaModelTests
    {
        private const string ConexaoSemBanco = "Host=localhost;Port=1;Database=autovia_modelo_teste";
        private const string NomeRestricao = "ck_reserva_periodo";
        private const string CondicaoPeriodo = "data_devolucao_prevista > data_retirada_prevista";

        [Fact]
        public void ModeloRelacional_ExigeDevolucaoPosteriorARetirada()
        {
            DbContextOptions<AutoViaDbContext> opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
                .UseNpgsql(ConexaoSemBanco)
                .Options;

            IContextoEmpresa empresa = new ContextoEmpresa(new FakeLogService());
            using AutoViaDbContext contexto = new AutoViaDbContext(opcoes, empresa);
            IModel modelo = contexto.GetService<IDesignTimeModel>().Model;
            IEntityType? entidade = modelo.FindEntityType(typeof(Reserva));
            Assert.NotNull(entidade);

            ICheckConstraint restricao = Assert.Single(entidade.GetCheckConstraints(), item => item.Name == NomeRestricao);
            Assert.Equal(CondicaoPeriodo, restricao.Sql);
        }
    }
}
