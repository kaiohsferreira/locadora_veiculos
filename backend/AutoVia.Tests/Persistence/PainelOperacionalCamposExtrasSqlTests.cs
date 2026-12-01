using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Consultas novas da tela 15 (lote 4 de 30/11/2026) traduzidas pelo EF sem banco (ToQueryString): devolucoes concluidas
    /// (FINALIZADA, data_devolucao_efetiva no intervalo, sem desativadas) e locacoes sem vistoria ENTRADA ativa (NOT EXISTS).
    /// Ambas com o filtro "Empresa" ligado. NAO prova o resultado no PostgreSQL (isso e da suite AutoVia.Tests.Postgres).
    /// </summary>
    public class PainelOperacionalCamposExtrasSqlTests
    {
        private const int EmpresaDoTeste = 4242;
        private const int IdFuncionarioDoTeste = 9;
        private const string FiltroEmpresa = "ef_filter__IdEmpresaContexto";
        private const string DisabledAtNulo = "disabled_at IS NULL";
        private const string StatusFinalizadaNoSql = "'FINALIZADA'";
        private const string StatusEmAndamentoNoSql = "'EM_ANDAMENTO'";
        private const string ColunaDevolucaoEfetivaNoSql = "data_devolucao_efetiva";
        private const string OperadorMaiorOuIgualNoSql = " >= ";
        private const string OperadorMenorNoSql = " < ";
        private const string OperadorMenorOuIgualNoSql = " <= ";
        private const string OperadorMaiorNoSql = " > ";
        private const string TipoEntradaNoSql = "'ENTRADA'";
        private const string NaoExisteNoSql = @"NOT \(EXISTS|NOT EXISTS";

        private static readonly DateTime InicioDoDia = new DateTime(2026, 11, 20, 0, 0, 0);
        private static readonly DateTime InicioDoProximoDia = new DateTime(2026, 11, 21, 0, 0, 0);

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        private static PainelOperacionalRepository CriarRepositorio()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(EmpresaDoTeste, IdFuncionarioDoTeste, CargoFuncionario.GESTOR_FROTA, false);
            AutoViaDbContext db = new AutoViaDbContext(Opcoes, contexto);

            return new PainelOperacionalRepository(db, new FakeLogService());
        }

        [Fact]
        public void ConsultaDevolucoesConcluidas_SoFinalizadaNoIntervaloSemDesativadasEComFiltroDaLocadora()
        {
            string sql = CriarRepositorio().ConsultaDevolucoesConcluidas(InicioDoDia, InicioDoProximoDia).ToQueryString();

            Assert.Contains(StatusFinalizadaNoSql, sql);
            Assert.DoesNotContain(StatusEmAndamentoNoSql, sql);
            Assert.Contains(ColunaDevolucaoEfetivaNoSql, sql);
            // E6 (30/11/2026): a janela e [inicio, fim): inicio inclusivo (>=) e fim exclusivo (<), sem <= nem > no lugar.
            Assert.Contains(ColunaDevolucaoEfetivaNoSql + OperadorMaiorOuIgualNoSql, sql);
            Assert.Contains(ColunaDevolucaoEfetivaNoSql + OperadorMenorNoSql, sql);
            Assert.DoesNotContain(ColunaDevolucaoEfetivaNoSql + OperadorMenorOuIgualNoSql, sql);
            Assert.DoesNotContain(ColunaDevolucaoEfetivaNoSql + OperadorMaiorNoSql, sql);
            Assert.Contains(DisabledAtNulo, sql);
            Assert.Contains(FiltroEmpresa, sql);
        }

        [Fact]
        public void ConsultaLocacoesSemVistoriaEntrada_ExisteVistoriaEntradaAtivaEmNaoExistsComFiltroDaLocadora()
        {
            string sql = CriarRepositorio().ConsultaLocacoesSemVistoriaEntrada(new List<int> { 1, 2 }).ToQueryString();

            Assert.Matches(NaoExisteNoSql, sql);
            Assert.Contains(TipoEntradaNoSql, sql);
            Assert.Contains(DisabledAtNulo, sql);
            Assert.Contains(FiltroEmpresa, sql);
        }
    }
}
