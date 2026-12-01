using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Helpers.Armazenamento;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Globalization;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Tests.Frota
{
    /// <summary>
    /// Regras da gravacao conferida da foto da categoria: a ordem das chamadas ao armazenamento, a troca com falha ao gravar, a
    /// compensacao (CancellationToken.None e a excecao ORIGINAL preservada), categoria que some no meio, falha do armazenamento no
    /// envio, dois envios ao mesmo tempo, estouro das tentativas e a remocao com troca no meio.
    /// </summary>
    public sealed class CategoriaFotoConcorrenciaTests
    {
        private sealed class Cenario
        {
            public FakeCategoriaRepository Repositorio { get; } = new FakeCategoriaRepository();
            public FakeProcessadorFotoService Processador { get; } = new FakeProcessadorFotoService();
            public FakeArmazenamentoGateway Armazenamento { get; } = new FakeArmazenamentoGateway();
            public FakeLogService Log { get; } = new FakeLogService();
            public IContextoEmpresa Contexto { get; } = ContextoEmpresaDeTeste.Criar(empresaOperadora: true);
            public IMapper Mapper { get; } = new MapperConfiguration(cfg => cfg.AddProfile<CategoriaProfile>(), NullLoggerFactory.Instance).CreateMapper();

            public CategoriaFotoService Servico()
            {
                return new CategoriaFotoService(Repositorio, Processador, Armazenamento, Contexto, Mapper, new FotoCategoriaService(Armazenamento, Log), Log);
            }

            public void Adicionar(int id, string? chave)
            {
                Repositorio.Adicionar(new Categoria
                {
                    IdCategoria = id,
                    Nome = "SUV " + id,
                    ValorDiariaBase = 100m,
                    ChaveFoto = chave,
                    CreatedAt = DateTime.Now,
                    UpdatedAt = DateTime.Now
                });
            }
        }

        private static byte[] Conteudo()
        {
            return new byte[] { 0xFF, 0xD8, 0xFF, 0xE0 };
        }

        [Fact]
        public async Task TrocaComFalhaAoGravar_SoOObjetoNovoSaiEOAntigoFica()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(1, "categorias/1/foto/antiga.jpg");
            cenario.Repositorio.FalharAtualizacaoChaveFoto = true;

            await Assert.ThrowsAsync<InvalidOperationException>(() => cenario.Servico().EnviarAsync(1, Conteudo(), ConstantsArmazenamento.MimeJpeg));

            string nova = cenario.Armazenamento.UploadKeys.Single();
            Assert.Equal(new[] { "enviar:" + nova, "remover:" + nova }, cenario.Armazenamento.Sequencia.ToArray());
            Assert.DoesNotContain(cenario.Armazenamento.Sequencia, operacao => operacao.Contains("antiga", StringComparison.Ordinal));
        }

        [Fact]
        public async Task CompensacaoUsaCancellationTokenNone_MesmoComTokenDaRequisicao()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(2, null);
            cenario.Repositorio.FalharAtualizacaoChaveFoto = true;
            using CancellationTokenSource cancelamento = new CancellationTokenSource();

            await Assert.ThrowsAsync<InvalidOperationException>(() => cenario.Servico().EnviarAsync(2, Conteudo(), ConstantsArmazenamento.MimeJpeg, cancelamento.Token));

            Assert.Equal(CancellationToken.None, cenario.Armazenamento.UltimoTokenRemocao);
        }

        [Fact]
        public async Task FalhaNaCompensacao_PropagaAExcecaoOriginalERegistraSemChaveNemUrl()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(3, null);
            cenario.Repositorio.FalharAtualizacaoChaveFoto = true;
            cenario.Armazenamento.FalharRemocao = true;

            InvalidOperationException original = await Assert.ThrowsAsync<InvalidOperationException>(() => cenario.Servico().EnviarAsync(3, Conteudo(), ConstantsArmazenamento.MimeJpeg));

            Assert.Equal("Banco indisponivel no teste", original.Message);
            string esperado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.ErroDesfazerEnvioFotoCategoria, 3);
            Assert.Contains(cenario.Log.Erros, erro => erro.Contains(esperado, StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Erros, erro => erro.Contains("categorias/", StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Erros, erro => erro.Contains("https://", StringComparison.Ordinal));
        }

        [Fact]
        public async Task CategoriaSomeDepoisDoEnvio_DesfazOObjetoNovoERespondeNaoEncontrada()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(4, null);
            cenario.Repositorio.AoIniciarGravacaoChaveFoto = repositorio => repositorio.DesativarAsync(4).GetAwaiter().GetResult();

            await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico().EnviarAsync(4, Conteudo(), ConstantsArmazenamento.MimeJpeg));

            string nova = cenario.Armazenamento.UploadKeys.Single();
            Assert.Equal(new[] { "enviar:" + nova, "remover:" + nova }, cenario.Armazenamento.Sequencia.ToArray());
            Assert.Empty(cenario.Repositorio.ChavesGravadas);
        }

        [Fact]
        public async Task FalhaDoArmazenamentoNoEnvio_NadaGravadoENadaRemovido_ErroDeIntegracaoSobe()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(5, "categorias/5/foto/antiga.jpg");
            cenario.Armazenamento.FalharEnvioIntegracao = true;

            await Assert.ThrowsAsync<IntegrationException>(() => cenario.Servico().EnviarAsync(5, Conteudo(), ConstantsArmazenamento.MimeJpeg));

            Assert.Empty(cenario.Repositorio.ChavesGravadas);
            Assert.Empty(cenario.Armazenamento.RemoveKeys);
        }

        [Fact]
        public async Task DoisEnviosAoMesmoTempo_GravaOUltimoERemoveOObjetoDaChaveLidaPorUltimo()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(6, "categorias/6/foto/antiga.jpg");
            cenario.Repositorio.AoIniciarGravacaoChaveFoto = repositorio => repositorio.DefinirChaveFoto(6, "categorias/6/foto/concorrente.jpg");

            await cenario.Servico().EnviarAsync(6, Conteudo(), ConstantsArmazenamento.MimeJpeg);

            string nova = cenario.Armazenamento.UploadKeys.Single();
            Assert.Equal(new[] { nova }, cenario.Repositorio.ChavesGravadas.ToArray());
            Assert.Equal(new[] { "enviar:" + nova, "remover:categorias/6/foto/concorrente.jpg" }, cenario.Armazenamento.Sequencia.ToArray());
            Assert.DoesNotContain("categorias/6/foto/antiga.jpg", cenario.Armazenamento.RemoveKeys);
        }

        [Fact]
        public async Task EstouroDasTentativas_DesfazOEnvioERespondeConflito()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(7, "categorias/7/foto/antiga.jpg");
            Action<FakeCategoriaRepository>? gancho = null;
            gancho = repositorio =>
            {
                repositorio.DefinirChaveFoto(7, "categorias/7/foto/" + Guid.NewGuid().ToString("N") + ".jpg");
                repositorio.AoIniciarGravacaoChaveFoto = gancho;
            };
            cenario.Repositorio.AoIniciarGravacaoChaveFoto = gancho;

            await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico().EnviarAsync(7, Conteudo(), ConstantsArmazenamento.MimeJpeg));

            string nova = cenario.Armazenamento.UploadKeys.Single();
            Assert.Equal(new[] { "enviar:" + nova, "remover:" + nova }, cenario.Armazenamento.Sequencia.ToArray());
            Assert.Empty(cenario.Repositorio.ChavesGravadas);
        }

        [Fact]
        public async Task RemocaoComTrocaNoMeio_NaoZeraAChaveNovaERespondeSemErro()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(8, "categorias/8/foto/antiga.jpg");
            cenario.Repositorio.AoIniciarGravacaoChaveFoto = repositorio => repositorio.DefinirChaveFoto(8, "categorias/8/foto/nova.jpg");

            await cenario.Servico().RemoverAsync(8);

            Assert.Equal(new[] { "categorias/8/foto/antiga.jpg" }, cenario.Armazenamento.RemoveKeys.ToArray());
            Assert.Empty(cenario.Repositorio.ChavesGravadas);
            Categoria? depois = await cenario.Repositorio.FindByIdAsync(8);
            Assert.Equal("categorias/8/foto/nova.jpg", depois!.ChaveFoto);
        }
    }
}
