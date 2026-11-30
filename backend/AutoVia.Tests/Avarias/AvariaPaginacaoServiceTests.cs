using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Avarias;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Communication.Armazenamento;
using AutoVia.Integrations.Interfaces;
using AutoVia.Tests.Fakes;
using FluentValidation;

namespace AutoVia.Tests.Avarias
{
    public sealed class AvariaPaginacaoServiceTests
    {
        [Fact]
        public async Task DuasPaginasEstaveisComTotalEStorageSomenteDosItensRetornados()
        {
            FakeAvariaPaginacaoRepository repo = CriarRepositorio();
            FakeArmazenamentoGateway storage = new FakeArmazenamentoGateway();
            FakeLogService log = new FakeLogService();
            AvariaPaginacaoService service = new AvariaPaginacaoService(repo, storage, log);
            storage.RegistrarObjeto("vistorias/14/avarias/1/foto");
            PaginaVO<ReturnAvariaVO> primeira = await service.ListarAsync(14, new FiltroPaginacaoVO { TamanhoPagina = 2 });
            Assert.Equal(new[] { 1, 2 }, primeira.Itens.Select(x => x.IdAvaria));
            Assert.Equal(3, primeira.Total);
            Assert.Equal(2, storage.HeadCount);
            Assert.NotNull(primeira.Itens[0].Foto);
            Assert.Null(primeira.Itens[0].ErroFoto);
            Assert.Equal(ConstantsMessage.ErroAvariaFotoSemArquivo, primeira.Itens[1].ErroFoto);
            Assert.Single(log.Entries);
            PaginaVO<ReturnAvariaVO> segunda = await service.ListarAsync(14, new FiltroPaginacaoVO { Pagina = 2, TamanhoPagina = 2 });
            Assert.Equal(new[] { 3 }, segunda.Itens.Select(x => x.IdAvaria));
            Assert.Equal(3, segunda.Total);
            Assert.Equal(3, storage.HeadCount);
            Assert.Equal(AnguloAvaria.FRENTE, primeira.Itens[0].Angulo);
            Assert.Equal(25m, primeira.Itens[0].PosX);
            Assert.Equal(50m, primeira.Itens[0].PosY);
        }

        [Fact]
        public async Task PaginaForaDoTotalNaoConsultaStorageEMantemTotal()
        {
            FakeArmazenamentoGateway storage = new FakeArmazenamentoGateway();
            AvariaPaginacaoService service = new AvariaPaginacaoService(CriarRepositorio(), storage, new FakeLogService());
            PaginaVO<ReturnAvariaVO> pagina = await service.ListarAsync(14, new FiltroPaginacaoVO { Pagina = 99 });
            Assert.Empty(pagina.Itens);
            Assert.Equal(3, pagina.Total);
            Assert.Equal(99, pagina.Pagina);
            Assert.Equal(20, pagina.TamanhoPagina);
            Assert.Equal(0, storage.HeadCount);
        }

        [Fact]
        public async Task SaidaSemFotoNaoCriaErroNemLogDeFotoAusente()
        {
            FakeAvariaPaginacaoRepository repo = CriarRepositorio();
            repo.Vistorias[0].Tipo = TipoVistoria.SAIDA;
            FakeLogService log = new FakeLogService();
            AvariaPaginacaoService service = new AvariaPaginacaoService(repo, new FakeArmazenamentoGateway(), log);
            PaginaVO<ReturnAvariaVO> pagina = await service.ListarAsync(14, new FiltroPaginacaoVO());
            Assert.All(pagina.Itens, item => { Assert.Null(item.Foto); Assert.Null(item.ErroFoto); });
            Assert.Empty(log.Entries);
        }

        [Theory]
        [InlineData(0, 20)]
        [InlineData(-1, 20)]
        [InlineData(1, 0)]
        [InlineData(1, 101)]
        [InlineData(int.MaxValue, 100)]
        public async Task FiltroInvalidoRecusadoAntesDeRepositorioEStorage(int pagina, int tamanho)
        {
            FakeAvariaPaginacaoRepository repo = CriarRepositorio();
            FakeArmazenamentoGateway storage = new FakeArmazenamentoGateway();
            AvariaPaginacaoService service = new AvariaPaginacaoService(repo, storage, new FakeLogService());
            await Assert.ThrowsAsync<ValidationException>(() => service.ListarAsync(14, new FiltroPaginacaoVO { Pagina = pagina, TamanhoPagina = tamanho }));
            Assert.Equal(0, repo.ConsultaCount);
            Assert.Equal(0, storage.HeadCount);
        }

        [Theory]
        [InlineData(false)]
        [InlineData(true)]
        public async Task VistoriaDesativadaOuAlheiaNaoConsultaPaginaOuStorage(bool desativada)
        {
            FakeAvariaPaginacaoRepository repo = CriarRepositorio();
            if (desativada) repo.Vistorias[0].Disable();
            else repo.IdEmpresa = 2;
            FakeArmazenamentoGateway storage = new FakeArmazenamentoGateway();
            AvariaPaginacaoService service = new AvariaPaginacaoService(repo, storage, new FakeLogService());
            await Assert.ThrowsAsync<NotFoundException>(() => service.ListarAsync(14, new FiltroPaginacaoVO()));
            Assert.Equal(0, repo.PaginaCount);
            Assert.Equal(0, storage.HeadCount);
        }

        [Fact]
        public async Task FalhaStoragePreservaExcecaoDeIntegracaoComLogSanitizado()
        {
            FakeLogService log = new FakeLogService();
            FakeArmazenamentoGateway storage = new FakeArmazenamentoGateway { FalharObterUrl = true };
            AvariaPaginacaoService service = new AvariaPaginacaoService(CriarRepositorio(), storage, log);
            await Assert.ThrowsAsync<IntegrationException>(() => service.ListarAsync(14, new FiltroPaginacaoVO()));
            Assert.Single(log.Entries);
            Assert.Contains(nameof(IntegrationException), log.Entries[0]);
            Assert.DoesNotContain("vistorias/", log.Entries[0]);
            Assert.DoesNotContain("https://", log.Entries[0]);
            Assert.Equal(1, storage.HeadCount);
        }

        [Fact]
        public async Task ExcecaoStorageComUrlETokenFicticiosNaoVazaNoLog()
        {
            FakeLogService log = new FakeLogService();
            AvariaPaginacaoService service = new AvariaPaginacaoService(CriarRepositorio(), new GatewayComErroSensivel(), log);
            await Assert.ThrowsAsync<IntegrationException>(() => service.ListarAsync(14, new FiltroPaginacaoVO()));
            Assert.Single(log.Entries);
            Assert.Contains(nameof(IntegrationException), log.Entries[0]);
            Assert.DoesNotContain(GatewayComErroSensivel.MensagemFicticia, log.Entries[0]);
            Assert.DoesNotContain("token-ficticio", log.Entries[0]);
            Assert.DoesNotContain("storage.example", log.Entries[0]);
        }

        private sealed class GatewayComErroSensivel : IArmazenamentoGateway
        {
            public const string MensagemFicticia = "https://storage.example/vistorias/14/avarias/1/foto?token=token-ficticio";
            private readonly FakeArmazenamentoGateway _interno = new FakeArmazenamentoGateway();

            public Task<ArquivoArmazenado?> ObterUrlAsync(string chave, CancellationToken cancellationToken = default)
            {
                throw new IntegrationException(nameof(GatewayComErroSensivel), MensagemFicticia);
            }

            public Task<ArquivoArmazenado> EnviarAsync(string chave, byte[] conteudo, string contentType, CancellationToken cancellationToken = default)
            {
                return _interno.EnviarAsync(chave, conteudo, contentType, cancellationToken);
            }

            public Task RemoverAsync(string chave, CancellationToken cancellationToken = default)
            {
                return _interno.RemoverAsync(chave, cancellationToken);
            }

            public Task<IReadOnlyDictionary<string, ArquivoArmazenado>> AssinarUrlsAsync(IReadOnlyCollection<string> chaves, CancellationToken cancellationToken = default)
            {
                return _interno.AssinarUrlsAsync(chaves, cancellationToken);
            }
        }

        [Fact]
        public async Task CancelamentoPropagadoSemConsultarStorage()
        {
            using CancellationTokenSource cancelamento = new CancellationTokenSource();
            cancelamento.Cancel();
            FakeArmazenamentoGateway storage = new FakeArmazenamentoGateway();
            AvariaPaginacaoService service = new AvariaPaginacaoService(CriarRepositorio(), storage, new FakeLogService());
            await Assert.ThrowsAnyAsync<OperationCanceledException>(() => service.ListarAsync(14, new FiltroPaginacaoVO(), cancelamento.Token));
            Assert.Equal(0, storage.HeadCount);
        }

        internal static FakeAvariaPaginacaoRepository CriarRepositorio()
        {
            FakeAvariaPaginacaoRepository repo = new FakeAvariaPaginacaoRepository();
            repo.Vistorias.Add(new Vistoria { IdVistoria = 14, Tipo = TipoVistoria.ENTRADA, Locacao = new Locacao { Veiculo = new Veiculo { IdEmpresa = 1 } } });
            repo.Avarias.Add(new Avaria { IdVistoria = 14, IdAvaria = 3 });
            repo.Avarias.Add(new Avaria { IdVistoria = 14, IdAvaria = 1, Angulo = AnguloAvaria.FRENTE, PosX = 25m, PosY = 50m });
            repo.Avarias.Add(new Avaria { IdVistoria = 14, IdAvaria = 2 });
            Avaria desativada = new Avaria { IdVistoria = 14, IdAvaria = 4 };
            desativada.Disable();
            repo.Avarias.Add(desativada);
            repo.Avarias.Add(new Avaria { IdVistoria = 999, IdAvaria = 5 });
            return repo;
        }
    }
}
