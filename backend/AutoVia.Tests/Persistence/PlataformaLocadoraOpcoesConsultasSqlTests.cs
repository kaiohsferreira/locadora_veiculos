using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System.Linq;
using System.Reflection;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL da lista de opcoes de locadora (ToQueryString, sem banco): a consulta da lista sem busca e com todas as situacoes, por
    /// nome fantasia e id, com o teto, e a projecao que leva so id, nome, cidade, UF e situacao. Sem contato, CNPJ nem endereco.
    /// A consulta e a projecao sao privadas: o teste as chama por reflexao, como a consulta que o metodo publico executa.
    /// </summary>
    public class PlataformaLocadoraOpcoesConsultasSqlTests
    {
        private const string ParametroEmpresa = "ef_filter__IdEmpresaContexto";
        private const string NomeConsultaOpcoes = "ConsultaOpcoes";
        private const string ColunasOpcoes = "select e.id_empresa as \"idlocadora\", e.nome_fantasia as \"nomefantasia\", e.cidade as \"cidade\", e.uf as \"uf\", e.ativo as \"ativo\"";
        private const string WhereOpcoes = "where not (e.operadora) and e.disabled_at is null";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        [Fact]
        public void Opcoes_SelectTemSoAsCincoColunas()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(db, new FakeLogService());

            string sql = SqlDasOpcoes(repositorio, 201).ToLowerInvariant();

            Assert.Contains(ColunasOpcoes, sql);
            Assert.Contains("from empresa as e", sql);
            Assert.DoesNotContain("cnpj", sql);
            Assert.DoesNotContain("email", sql);
            Assert.DoesNotContain("telefone", sql);
            Assert.DoesNotContain("logradouro", sql);
            Assert.DoesNotContain("razao_social", sql);
        }

        [Fact]
        public void Opcoes_WhereSemBuscaEComOperadoraFora()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(db, new FakeLogService());

            string sql = SqlDasOpcoes(repositorio, 201).ToLowerInvariant();

            Assert.Contains(WhereOpcoes, sql);
            Assert.DoesNotContain("ilike", sql);
            Assert.DoesNotContain("like", sql);
            Assert.DoesNotContain(ParametroEmpresa, sql);
        }

        [Fact]
        public void Opcoes_OrdenaPorNomeEIdETemOTeto()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(db, new FakeLogService());

            string sql = SqlDasOpcoes(repositorio, 201).ToLowerInvariant();

            Assert.Contains("order by e.nome_fantasia, e.id_empresa", sql);
            Assert.Contains("limit @", sql);
        }

        private static AutoViaDbContext CriarDb()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            return new AutoViaDbContext(Opcoes, contexto);
        }

        private static string SqlDasOpcoes(PlataformaLocadoraRepository repositorio, int quantidade)
        {
            MethodInfo metodo = typeof(PlataformaLocadoraRepository).GetMethod(NomeConsultaOpcoes, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<PlataformaLocadoraOpcaoLinha> consulta = (IQueryable<PlataformaLocadoraOpcaoLinha>)metodo.Invoke(repositorio, new object[] { quantidade })!;

            return consulta.ToQueryString();
        }
    }
}
