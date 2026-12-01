using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Conferencia, pelo SQL gerado (ToQueryString, sem banco), das consultas nomeadas da tela 10 (lote 4 de 30/11/2026): as ordens
    /// encerradas tem a condicao de desativado, a saida nao nula e o filtro "Empresa" do contexto; as abertas usam a saida nula.
    /// As soma e as contagens por tipo sao provadas no PostgreSQL (suite AutoVia.Tests.Postgres).
    /// </summary>
    public class ResultadoFrotaConsultasSqlTests
    {
        private const string FiltroEmpresa = "ef_filter__IdEmpresaContexto";
        private const string DesativadoNulo = "m.disabled_at IS NULL";
        private const string SaidaNaoNula = "m.data_saida IS NOT NULL";
        private const string SaidaNula = "m.data_saida IS NULL";
        private const int EmpresaA = 4242;
        private static readonly DateOnly De = new DateOnly(2026, 11, 1);
        private static readonly DateOnly Ate = new DateOnly(2026, 11, 21);

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        /// <summary>Repositorio da tela 10 sobre um contexto de empresa real (a locadora informada).</summary>
        private static ResultadoFrotaRepository CriarRepositorio(int idEmpresa)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(idEmpresa, 1, CargoFuncionario.ADMINISTRADOR, false);
            AutoViaDbContext db = new AutoViaDbContext(Opcoes, contexto);

            return new ResultadoFrotaRepository(db, new FakeLogService());
        }

        [Fact]
        public void OrdensEncerradas_TemDesativadoSaidaNaoNulaEFiltroDaEmpresa()
        {
            string sql = CriarRepositorio(EmpresaA).ConsultaOrdensEncerradasNoPeriodo(De, Ate).ToQueryString();

            Assert.Contains(DesativadoNulo, sql);
            Assert.Contains(SaidaNaoNula, sql);
            Assert.Contains(FiltroEmpresa, sql);
        }

        [Fact]
        public void OrdensAbertas_UsamSaidaNulaEFiltroDaEmpresa()
        {
            string sql = CriarRepositorio(EmpresaA).ConsultaOrdensAbertasDaLocadora().ToQueryString();

            Assert.Contains(DesativadoNulo, sql);
            Assert.Contains(SaidaNula, sql);
            Assert.Contains(FiltroEmpresa, sql);
        }

        [Fact]
        public void OrdensEncerradas_NaoTrazemAsOrdensAbertas()
        {
            string sql = CriarRepositorio(EmpresaA).ConsultaOrdensEncerradasNoPeriodo(De, Ate).ToQueryString();

            Assert.DoesNotContain(SaidaNula, sql);
        }
    }
}
