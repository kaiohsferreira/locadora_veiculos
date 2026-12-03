using AutoVia.Core.Entities.PgSql;
using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL da base de veiculos da visao geral (ToQueryString, sem banco). A base tem o filtro fixo (veiculo sem exclusao logica,
    /// locadora que nao e a operadora e locadora sem exclusao logica), nenhum filtro de empresa, e a projecao so leva a situacao
    /// e a contagem (COUNT e GROUP BY). A base e a projecao sao privadas: o teste as chama por reflexao, como o SQL que o metodo
    /// publico executa.
    /// </summary>
    public class PlataformaVisaoGeralConsultasSqlTests
    {
        private const string ParametroEmpresa = "ef_filter__IdEmpresaContexto";
        private const string NomeBaseVeiculos = "ConsultaVeiculosParaVisaoGeral";
        private const string NomeProjecaoVeiculos = "ProjetarVeiculosPorSituacao";
        private const string WhereBaseVeiculos = "v.disabled_at is null and not (e.operadora) and e.disabled_at is null";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        /// <summary>Trecho depois do WHERE do SQL (minusculas), ou vazio quando nao ha WHERE.</summary>
        private static string Onde(string sqlMinusculo)
        {
            string linha = sqlMinusculo.Replace("\r\n", " ").Replace("\n", " ");
            int inicio = linha.IndexOf(" where ", System.StringComparison.Ordinal);

            return inicio < 0 ? string.Empty : linha.Substring(inicio + " where ".Length);
        }

        [Fact]
        public void BaseDeVeiculos_WhereExato_OperadoraForaELixeiraForaNaLocadoraENoVeiculo()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVisaoGeralRepository repositorio = new PlataformaVisaoGeralRepository(db, new FakeLogService());

            string sql = SqlDaBase(repositorio).ToLowerInvariant();

            Assert.Contains("from veiculo as v", sql);
            Assert.Contains("inner join empresa as e on v.id_empresa = e.id_empresa", sql);
            Assert.Equal(WhereBaseVeiculos, Onde(sql));
        }

        [Fact]
        public void BaseDeVeiculos_SemFiltroDeEmpresa()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVisaoGeralRepository repositorio = new PlataformaVisaoGeralRepository(db, new FakeLogService());

            string sql = SqlDaBase(repositorio).ToLowerInvariant();

            Assert.DoesNotContain(ParametroEmpresa, sql);
            Assert.DoesNotContain("v.id_empresa = @", sql);
        }

        [Fact]
        public void ProjecaoDeVeiculos_SoSituacaoEContagemComGroupBy()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVisaoGeralRepository repositorio = new PlataformaVisaoGeralRepository(db, new FakeLogService());

            string sql = SqlDaProjecao(repositorio).ToLowerInvariant();

            Assert.Contains("group by", sql);
            Assert.Contains("count(*)", sql);
            Assert.DoesNotContain("placa", sql);
            Assert.DoesNotContain("chassi", sql);
            Assert.DoesNotContain("renavam", sql);
            Assert.DoesNotContain("valor", sql);
        }

        private static AutoViaDbContext CriarDb()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            return new AutoViaDbContext(Opcoes, contexto);
        }

        private static string SqlDaBase(PlataformaVisaoGeralRepository repositorio)
        {
            MethodInfo metodo = typeof(PlataformaVisaoGeralRepository).GetMethod(NomeBaseVeiculos, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<Veiculo> consulta = (IQueryable<Veiculo>)metodo.Invoke(repositorio, new object[0])!;

            return consulta.ToQueryString();
        }

        /// <summary>Base privada -> projecao privada (a mesma que o publico executa) -> SQL.</summary>
        private static string SqlDaProjecao(PlataformaVisaoGeralRepository repositorio)
        {
            MethodInfo metodoBase = typeof(PlataformaVisaoGeralRepository).GetMethod(NomeBaseVeiculos, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<Veiculo> consulta = (IQueryable<Veiculo>)metodoBase.Invoke(repositorio, new object[0])!;

            MethodInfo metodoProjecao = typeof(PlataformaVisaoGeralRepository).GetMethod(NomeProjecaoVeiculos, BindingFlags.NonPublic | BindingFlags.Static)!;
            IQueryable<KeyValuePair<StatusVeiculo, int>> projecao = (IQueryable<KeyValuePair<StatusVeiculo, int>>)metodoProjecao.Invoke(null, new object[] { consulta })!;

            return projecao.ToQueryString();
        }
    }
}
