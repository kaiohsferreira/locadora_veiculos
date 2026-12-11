using AutoVia.Communication.Enums;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Text.RegularExpressions;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL das duas consultas de veiculos por categoria (CategoriaRepository, privadas: chegam aqui por reflexao), traduzido pelo
    /// EF sem banco (ToQueryString). Prova por ponto: sem filtro de empresa (o bypass e so o do metodo nomeado), com disabled_at IS
    /// NULL, e so contagem (COUNT, sem coluna de veiculo, locadora ou cliente). NAO prova o resultado no PostgreSQL: so a forma do SQL.
    /// </summary>
    public class CategoriaVeiculosSqlTests
    {
        private const int EmpresaDoTeste = 4242;
        private const int IdFuncionarioDoTeste = 9;
        private const int IdCategoriaDoTeste = 7;
        private const string NomeConsultaDaCategoria = "ConsultaVeiculosAtivosDaCategoria";
        private const string NomeConsultaPorCategoria = "ConsultaVeiculosAtivosPorCategoria";
        private const string PredicadoDoDisabledAt = @"disabled_at IS NULL";
        private const string ContagemNoSql = @"(?i)COUNT\(";
        private const string AgrupamentoNoSql = @"(?i)GROUP BY";
        private const string FiltroDaCategoriaNoSql = @"\.id_categoria";
        private const string ContagemDistintaDeEmpresaNoSql = @"(?i)COUNT\(DISTINCT[^)]*id_empresa";
        private const string ColunaDeEmpresa = "id_empresa";
        private const string FiltroEmpresaNoEf = "ef_filter__IdEmpresaContexto";
        private const string ColunaDePlaca = "placa";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        private static CategoriaRepository CriarRepositorio()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(EmpresaDoTeste, IdFuncionarioDoTeste, CargoFuncionario.ATENDENTE, false);
            AutoViaDbContext db = new AutoViaDbContext(Opcoes, contexto);

            return new CategoriaRepository(db, new FakeLogService());
        }

        /// <summary>Chama uma consulta privada do repositorio por reflexao e devolve a consulta EF (sem executar).</summary>
        private static IQueryable<int> ConsultaPrivada(CategoriaRepository repositorio, string nomeMetodo, object argumento)
        {
            MethodInfo metodo = typeof(CategoriaRepository).GetMethod(nomeMetodo, BindingFlags.NonPublic | BindingFlags.Instance)!;
            object? resultado = metodo.Invoke(repositorio, new object[] { argumento });

            return (IQueryable<int>)resultado!;
        }

        /// <summary>Contagem de UMA categoria: sem filtro de empresa, so ativos, e so o numero sai (COUNT agrupado pela categoria).</summary>
        [Fact]
        public void ConsultaVeiculosAtivosDaCategoria_SoContagemSemFiltroDeEmpresaESoAtivos()
        {
            CategoriaRepository repositorio = CriarRepositorio();

            string sql = ConsultaPrivada(repositorio, NomeConsultaDaCategoria, IdCategoriaDoTeste).ToQueryString();

            Assert.Matches(ContagemNoSql, sql);
            Assert.Matches(PredicadoDoDisabledAt, sql);
            Assert.Matches(FiltroDaCategoriaNoSql, sql);
            Assert.DoesNotContain(ColunaDeEmpresa, sql);
            Assert.DoesNotContain(FiltroEmpresaNoEf, sql);
            Assert.DoesNotMatch(new Regex(@"\b" + ColunaDePlaca + @"\b"), sql);
        }

        /// <summary>Contagem agrupada para a pagina: uma consulta (GROUP BY categoria), sem filtro de empresa, so ativos, so numeros.
        /// A unica mencao ao id_empresa permitida e a do COUNT(DISTINCT ...) das locadoras; fora dele, nenhuma coluna de empresa aparece.</summary>
        [Fact]
        public void ConsultaVeiculosAtivosPorCategoria_UmaConsultaAgrupadaSemFiltroDeEmpresa()
        {
            CategoriaRepository repositorio = CriarRepositorio();
            List<int> ids = new List<int> { 1, 2, 3 };

            MethodInfo metodo = typeof(CategoriaRepository).GetMethod(NomeConsultaPorCategoria, BindingFlags.NonPublic | BindingFlags.Instance)!;
            object resultado = metodo.Invoke(repositorio, new object[] { ids })!;
            string sql = ((IQueryable<ContagemVeiculosAtivosCategoriaRegistro>)resultado).ToQueryString();

            Assert.Matches(ContagemNoSql, sql);
            Assert.Matches(ContagemDistintaDeEmpresaNoSql, sql);
            Assert.Matches(AgrupamentoNoSql, sql);
            Assert.Matches(PredicadoDoDisabledAt, sql);
            Assert.Matches(FiltroDaCategoriaNoSql, sql);
            string semContagemDistinta = Regex.Replace(sql, @"(?i)COUNT\(DISTINCT[^)]*\)", string.Empty);
            Assert.DoesNotContain(ColunaDeEmpresa, semContagemDistinta);
            Assert.DoesNotContain(FiltroEmpresaNoEf, sql);
            Assert.DoesNotMatch(new Regex(@"\b" + ColunaDePlaca + @"\b"), sql);
        }

        /// <summary>As consultas nao sao publicas: o repositorio nao expoe IQueryable de veiculo para fora.</summary>
        [Fact]
        public void ConsultasDeVeiculos_SaoPrivadas()
        {
            MethodInfo daCategoria = typeof(CategoriaRepository).GetMethod(NomeConsultaDaCategoria, BindingFlags.Public | BindingFlags.Instance)!;
            MethodInfo porCategoria = typeof(CategoriaRepository).GetMethod(NomeConsultaPorCategoria, BindingFlags.Public | BindingFlags.Instance)!;

            Assert.Null(daCategoria);
            Assert.Null(porCategoria);
        }
    }
}
