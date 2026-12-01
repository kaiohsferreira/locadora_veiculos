using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System.Reflection;
using Xunit.Abstractions;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL das consultas de funcionario da plataforma (CPF e e-mail, EmpresaRepository): sem o filtro de locadora,
    /// com DisabledAt nulo, e o e-mail comparado em minusculas (lower). Provado por ToQueryString, sem banco.
    /// A consulta base e privada (a guarda por metodo so reconhece public e private); aqui ela e chamada por reflexao.
    /// </summary>
    public class EmpresaFuncionarioEmailSqlTests
    {
        private readonly ITestOutputHelper _saida;

        public EmpresaFuncionarioEmailSqlTests(ITestOutputHelper saida)
        {
            _saida = saida;
        }

        /// <summary>Chama a consulta base privada ConsultaFuncionariosDaPlataforma do repositorio real, sem banco.</summary>
        private static IQueryable<Funcionario> ConsultaDaPlataforma(EmpresaRepository repositorio)
        {
            MethodInfo? metodo = typeof(EmpresaRepository).GetMethod("ConsultaFuncionariosDaPlataforma", BindingFlags.NonPublic | BindingFlags.Instance);
            Assert.NotNull(metodo);
            IQueryable<Funcionario>? consulta = metodo!.Invoke(repositorio, null) as IQueryable<Funcionario>;
            Assert.NotNull(consulta);

            return consulta!;
        }

        [Fact]
        public void ConsultaFuncionariosDaPlataforma_SemFiltroDeEmpresaESoAtivosNaoDesativados()
        {
            DbContextOptions<AutoViaDbContext> opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
                .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
                .Options;
            FakeLogService log = new FakeLogService();
            ContextoEmpresa contexto = new ContextoEmpresa(log);
            using AutoViaDbContext db = new AutoViaDbContext(opcoes, contexto);
            EmpresaRepository repositorio = new EmpresaRepository(db, log);

            contexto.Definir(42, 1, CargoFuncionario.ATENDENTE, false);
            string sql = ConsultaDaPlataforma(repositorio).ToQueryString();
            _saida.WriteLine(sql);

            Assert.Contains("FROM funcionario", sql);
            Assert.Contains("disabled_at IS NULL", sql);
            Assert.DoesNotContain("ef_filter__IdEmpresaContexto", sql);
            Assert.DoesNotContain("IdEmpresaContexto", sql);
        }

        /// <summary>
        /// Decisao U3 (Kaio): funcionario desativado pela equipe (Ativo falso, DisabledAt nulo) continua segurando o e-mail. A clausula WHERE
        /// filtra so DisabledAt; a coluna ativo aparece no SELECT (lista de colunas), e so a clausula WHERE e conferida.
        /// </summary>
        [Fact]
        public void ConsultaFuncionariosComEmail_NaoFiltraPelaColunaAtivo_SoPeloDisabledAt()
        {
            DbContextOptions<AutoViaDbContext> opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
                .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
                .Options;
            FakeLogService log = new FakeLogService();
            ContextoEmpresa contexto = new ContextoEmpresa(log);
            using AutoViaDbContext db = new AutoViaDbContext(opcoes, contexto);
            EmpresaRepository repositorio = new EmpresaRepository(db, log);

            contexto.Definir(42, 1, CargoFuncionario.ATENDENTE, false);
            string sql = repositorio.ConsultaFuncionariosComEmail("ana@exemplo.com").ToQueryString();
            _saida.WriteLine(sql);

            int inicioWhere = sql.IndexOf("WHERE", StringComparison.OrdinalIgnoreCase);
            Assert.True(inicioWhere >= 0, sql);
            string clausulaWhere = sql.Substring(inicioWhere);
            Assert.DoesNotContain("ativo", clausulaWhere, StringComparison.OrdinalIgnoreCase);
            Assert.Contains("disabled_at IS NULL", clausulaWhere);
        }

        [Fact]
        public void ConsultaFuncionariosComEmail_CompareLowerEDesativadoNulo_SemFiltroDeEmpresa()
        {
            DbContextOptions<AutoViaDbContext> opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
                .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
                .Options;
            FakeLogService log = new FakeLogService();
            ContextoEmpresa contexto = new ContextoEmpresa(log);
            using AutoViaDbContext db = new AutoViaDbContext(opcoes, contexto);
            EmpresaRepository repositorio = new EmpresaRepository(db, log);

            contexto.Definir(42, 1, CargoFuncionario.ATENDENTE, false);
            string sql = repositorio.ConsultaFuncionariosComEmail("ana@exemplo.com").ToQueryString();
            _saida.WriteLine(sql);

            Assert.Matches(@"lower\(\w+\.email\)", sql);
            Assert.Contains("email IS NOT NULL", sql, StringComparison.OrdinalIgnoreCase);
            Assert.Contains("disabled_at IS NULL", sql);
            Assert.DoesNotContain("ef_filter__IdEmpresaContexto", sql);
            Assert.DoesNotContain("IdEmpresaContexto", sql);
        }
    }
}
