using AutoVia.Communication.Enums;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Log do VendaRepository REAL, sem banco e sem rede: o contexto e descartado antes do uso, entao toda consulta e toda
    /// gravacao falham dentro do repositorio. Prova que cada metodo registra a sua constante e relanca a excecao (decisao de
    /// 16/11/2026: o catch do repositorio registra sempre). A recusa de 404 e de 409 dentro da transacao NAO e alcancada aqui
    /// (precisa de conexao): essa parte e provada pela guarda de codigo em GuardasDeCodigoDaVendaTests e pelo roteiro no PostgreSQL.
    /// </summary>
    public sealed class VendaRepositoryLogTests
    {
        private const int IdVeiculoDoTeste = 8;
        private const int IdEmpresaDoTeste = 4242;
        private const int IdFuncionarioDoTeste = 9;

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        /// <summary>Repositorio real sobre um contexto ja descartado: qualquer uso do banco lanca ObjectDisposedException.</summary>
        private static VendaRepository CriarRepositorioComContextoDescartado(FakeLogService log)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(IdEmpresaDoTeste, IdFuncionarioDoTeste, CargoFuncionario.VENDEDOR, false);
            AutoViaDbContext db = new AutoViaDbContext(Opcoes, contexto);
            db.Dispose();

            return new VendaRepository(db, log);
        }

        private static EfetivacaoVendaPedido CriarPedido()
        {
            EfetivacaoVendaPedido pedido = new EfetivacaoVendaPedido(1, FormaPagamentoVenda.A_VISTA, null, IdFuncionarioDoTeste, new DateOnly(2026, 11, 30));

            return pedido;
        }

        private static void AssertUltimoRegistroEhConstante(FakeLogService log, string mensagemEsperada)
        {
            List<string> entradas = log.Snapshot();

            Assert.NotEmpty(entradas);
            Assert.Contains(mensagemEsperada, entradas[entradas.Count - 1], StringComparison.Ordinal);
        }

        [Fact]
        public async Task EfetivarAsync_ContextoDescartado_RegistraErroEfetivarVendaERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            await Assert.ThrowsAsync<ObjectDisposedException>(() => repositorio.EfetivarAsync(CriarPedido()));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroEfetivarVenda);
        }

        [Fact]
        public async Task FindByIdAsync_FalhaDeLeitura_RegistraBuscarVendaERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            await Assert.ThrowsAsync<ObjectDisposedException>(() => repositorio.FindByIdAsync(1));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroBuscarVenda);
        }

        [Fact]
        public async Task UpdateDocumentacaoAsync_FalhaDeGravacao_RegistraAlterarDocumentacaoERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            await Assert.ThrowsAsync<ObjectDisposedException>(() => repositorio.UpdateDocumentacaoAsync(1, StatusDocumentacaoVenda.PENDENTE, StatusDocumentacaoVenda.EM_TRANSFERENCIA));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroAlterarDocumentacaoVenda);
        }

        [Fact]
        public async Task FindNegociacoesAsync_FalhaDeLeitura_RegistraListarNegociacoesERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            await Assert.ThrowsAsync<ObjectDisposedException>(() => repositorio.FindNegociacoesAsync(null, 0, 20));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroListarNegociacoes);
        }

        [Fact]
        public async Task CountNegociacoesAsync_FalhaDeLeitura_RegistraListarNegociacoesERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            await Assert.ThrowsAsync<ObjectDisposedException>(() => repositorio.CountNegociacoesAsync(null));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroListarNegociacoes);
        }

        [Fact]
        public async Task ResumoAsync_FalhaDeLeitura_RegistraListarNegociacoesERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            await Assert.ThrowsAsync<ObjectDisposedException>(() => repositorio.ResumoAsync(new DateOnly(2026, 11, 1)));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroListarNegociacoes);
        }

        [Fact]
        public async Task FindVeiculosComCapaAsync_FalhaDeLeitura_RegistraListarNegociacoesERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            await Assert.ThrowsAsync<ObjectDisposedException>(() => repositorio.FindVeiculosComCapaAsync(new List<int> { IdVeiculoDoTeste }));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroListarNegociacoes);
        }

        [Fact]
        public void ConsultaNegociacoes_FalhaAoMontarAConsulta_RegistraListarNegociacoesERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            Assert.Throws<ObjectDisposedException>(() => repositorio.ConsultaNegociacoes(null));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroListarNegociacoes);
        }

        /// <summary>A projecao nao toca o contexto: a falha que ela pode ter e um argumento nulo, e o log tem de registrar mesmo assim.</summary>
        [Fact]
        public void Projetar_FalhaAoMontarAProjecao_RegistraListarNegociacoesERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            Assert.Throws<ArgumentNullException>(() => repositorio.Projetar(null!));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroListarNegociacoes);
        }

        [Fact]
        public void ConsultaTravaVeiculo_FalhaAoMontarAConsulta_RegistraEfetivarVendaERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            Assert.Throws<ObjectDisposedException>(() => repositorio.ConsultaTravaVeiculo(IdVeiculoDoTeste));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroEfetivarVenda);
        }

        [Fact]
        public void ConsultaTravaEmpresa_FalhaAoMontarAConsulta_RegistraEfetivarVendaERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            Assert.Throws<ObjectDisposedException>(() => repositorio.ConsultaTravaEmpresa(IdEmpresaDoTeste));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroEfetivarVenda);
        }

        [Fact]
        public void ConsultaVeiculosComCapa_FalhaAoMontarAConsulta_RegistraListarNegociacoesERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            Assert.Throws<ObjectDisposedException>(() => repositorio.ConsultaVeiculosComCapa(new List<int> { IdVeiculoDoTeste }));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroListarNegociacoes);
        }

        [Fact]
        public void ConsultaVeiculosAVenda_FalhaAoMontarAConsulta_RegistraListarNegociacoesERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            Assert.Throws<ObjectDisposedException>(() => repositorio.ConsultaVeiculosAVenda());

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroListarNegociacoes);
        }

        [Fact]
        public void ConsultaVendasComNotaFiscal_FalhaAoMontarAConsulta_RegistraEfetivarVendaERelancaAExcecao()
        {
            FakeLogService log = new FakeLogService();
            VendaRepository repositorio = CriarRepositorioComContextoDescartado(log);

            Assert.Throws<ObjectDisposedException>(() => repositorio.ConsultaVendasComNotaFiscal("NF-001"));

            AssertUltimoRegistroEhConstante(log, ConstantsMessage.ErroEfetivarVenda);
        }
    }
}
