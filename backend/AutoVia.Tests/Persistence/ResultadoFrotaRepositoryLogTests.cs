using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Log e relancamento dos repositorios da tela 10 e do recebido por origem do painel financeiro: cada consulta que falha
    /// registra a sua mensagem de log e relanca a excecao. Sem banco: a conexao aponta para uma porta sem servico (Port=1).
    /// </summary>
    public class ResultadoFrotaRepositoryLogTests
    {
        private const string ConexaoInacessivel = "Host=localhost;Port=1;Database=teste_sem_banco;Username=teste;Password=teste";
        private const int EmpresaDoTeste = 4242;
        private const int IdFuncionarioDoTeste = 9;
        private static readonly DateOnly De = new DateOnly(2026, 11, 1);
        private static readonly DateOnly Ate = new DateOnly(2026, 11, 21);

        private static AutoViaDbContext CriarDb()
        {
            DbContextOptions<AutoViaDbContext> opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
                .UseNpgsql(ConexaoInacessivel)
                .Options;
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(EmpresaDoTeste, IdFuncionarioDoTeste, CargoFuncionario.ADMINISTRADOR, false);

            return new AutoViaDbContext(opcoes, contexto);
        }

        [Fact]
        public async Task SomarCustoPorTipo_FalhaDeConsulta_RegistraOLogERelanca()
        {
            FakeLogService log = new FakeLogService();
            using AutoViaDbContext db = CriarDb();
            ResultadoFrotaRepository repositorio = new ResultadoFrotaRepository(db, log);

            await Assert.ThrowsAnyAsync<Exception>(() => repositorio.SomarCustoEncerradasPorTipoAsync(De, Ate));

            Assert.Contains(log.Entries, entrada => entrada.StartsWith(ConstantsMessage.ErroConsultarCustoResultadoFrota, StringComparison.Ordinal));
        }

        [Fact]
        public async Task ListarPeriodosDasOrdens_FalhaDeConsulta_RegistraOLogERelanca()
        {
            FakeLogService log = new FakeLogService();
            using AutoViaDbContext db = CriarDb();
            ResultadoFrotaRepository repositorio = new ResultadoFrotaRepository(db, log);

            await Assert.ThrowsAnyAsync<Exception>(() => repositorio.ListarPeriodosOrdensEncerradasAsync(De, Ate));

            Assert.Contains(log.Entries, entrada => entrada.StartsWith(ConstantsMessage.ErroConsultarCustoResultadoFrota, StringComparison.Ordinal));
        }

        [Fact]
        public async Task ContarOrdensAbertasPorTipo_FalhaDeConsulta_RegistraOLogERelanca()
        {
            FakeLogService log = new FakeLogService();
            using AutoViaDbContext db = CriarDb();
            ResultadoFrotaRepository repositorio = new ResultadoFrotaRepository(db, log);

            await Assert.ThrowsAnyAsync<Exception>(() => repositorio.ContarOrdensAbertasPorTipoAsync());

            Assert.Contains(log.Entries, entrada => entrada.StartsWith(ConstantsMessage.ErroConsultarCustoResultadoFrota, StringComparison.Ordinal));
        }

        [Fact]
        public async Task RecebidoPorOrigem_FalhaDeConsulta_RegistraOLogERelanca()
        {
            FakeLogService log = new FakeLogService();
            using AutoViaDbContext db = CriarDb();
            PainelFinanceiroRepository repositorio = new PainelFinanceiroRepository(db, log);

            await Assert.ThrowsAnyAsync<Exception>(() => repositorio.ObterRecebidoPorOrigemAsync(De, Ate));

            Assert.Contains(log.Entries, entrada => entrada.StartsWith(ConstantsMessage.ErroLogPainelFinanceiro, StringComparison.Ordinal));
        }
    }
}
