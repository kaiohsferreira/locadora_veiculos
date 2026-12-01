using AutoMapper;
using AutoVia.Communication.CustomExceptions;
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
using System.Threading.Tasks;

namespace AutoVia.Tests.Frota
{
    /// <summary>
    /// Estouro das tentativas (conta as gravacoes), remocao com a categoria desativada no meio, remocao com troca no meio (registro
    /// informativo), falha do objeto ANTIGO na troca (o envio segue) e a conferencia depois de uma falha na gravacao: so desfaz o objeto
    /// novo quando a releitura mostra que a chave nova nao foi gravada; em qualquer outro caso mantem o objeto e relanca a original.
    /// </summary>
    public sealed class CategoriaFotoRemocaoEConferenciaTests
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
        public async Task EstouroDasTentativas_FazExatamenteOMaximoDeGravacoes()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(1, "categorias/1/foto/antiga.jpg");
            Action<FakeCategoriaRepository>? gancho = null;
            gancho = repositorio =>
            {
                repositorio.DefinirChaveFoto(1, "categorias/1/foto/" + Guid.NewGuid().ToString("N") + ".jpg");
                repositorio.AoIniciarGravacaoChaveFoto = gancho;
            };
            cenario.Repositorio.AoIniciarGravacaoChaveFoto = gancho;

            await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico().EnviarAsync(1, Conteudo(), ConstantsArmazenamento.MimeJpeg));

            Assert.Equal(ConstantsValues.MaximoTentativasGravacaoChaveFotoCategoria, cenario.Repositorio.TentativasDeGravacao);
            Assert.Empty(cenario.Repositorio.ChavesGravadas);
        }

        [Fact]
        public async Task RemocaoComACategoriaDesativadaNoMeio_RemoveOObjetoZeraAChaveERespondeSemErro()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(2, "categorias/2/foto/atual.jpg");
            cenario.Repositorio.AoIniciarGravacaoChaveFoto = repositorio => repositorio.DesativarAsync(2).GetAwaiter().GetResult();

            await cenario.Servico().RemoverAsync(2);

            Assert.Equal(new[] { "categorias/2/foto/atual.jpg" }, cenario.Armazenamento.RemoveKeys.ToArray());
            Categoria? depois = await cenario.Repositorio.FindByIdWithDisabledsAsync(2);
            Assert.NotNull(depois);
            Assert.Null(depois!.ChaveFoto);
            Assert.Equal(new string?[] { null }, cenario.Repositorio.ChavesGravadas.ToArray());
        }

        [Fact]
        public async Task RemocaoComTrocaNoMeio_NaoZeraAChaveNovaERegistraInformativo()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(3, "categorias/3/foto/antiga.jpg");
            cenario.Repositorio.AoIniciarGravacaoChaveFoto = repositorio => repositorio.DefinirChaveFoto(3, "categorias/3/foto/nova.jpg");

            await cenario.Servico().RemoverAsync(3);

            Categoria? depois = await cenario.Repositorio.FindByIdAsync(3);
            Assert.Equal("categorias/3/foto/nova.jpg", depois!.ChaveFoto);
            Assert.Empty(cenario.Repositorio.ChavesGravadas);
            string esperado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogCategoriaFotoRemocaoSemEfeito, 3);
            Assert.Contains(esperado, cenario.Log.Entries);
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains("categorias/", StringComparison.Ordinal));
        }

        [Fact]
        public async Task TrocaComRemocaoDoAntigoQueFalha_OEnvioDaCertoERegistra()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(4, "categorias/9/foto/antiga.jpg");
            cenario.Armazenamento.ChaveQueFalhaNaRemocao = "categorias/9/foto/antiga.jpg";

            AutoVia.Communication.ViewObjects.Frota.ReturnCategoriaVO retorno = await cenario.Servico().EnviarAsync(4, Conteudo(), ConstantsArmazenamento.MimeJpeg);

            Assert.NotNull(retorno);
            Assert.Equal(new[] { cenario.Armazenamento.UploadKeys.Single() }, cenario.Repositorio.ChavesGravadas.ToArray());
            Assert.Contains(cenario.Log.Erros, erro => erro.Contains(ConstantsMessage.ErroRemoverArquivoAntigoFotoCategoria, StringComparison.Ordinal));
        }

        [Fact]
        public async Task FalhaDepoisDaGravacao_ChaveNovaGravada_MantemOObjetoEPropagaAOriginal()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(5, "categorias/5/foto/antiga.jpg");
            cenario.Repositorio.GravarEDepoisFalhar = true;

            InvalidOperationException original = await Assert.ThrowsAsync<InvalidOperationException>(() => cenario.Servico().EnviarAsync(5, Conteudo(), ConstantsArmazenamento.MimeJpeg));

            Assert.Equal("Falha depois da gravacao (teste)", original.Message);
            Assert.Equal(new[] { cenario.Armazenamento.UploadKeys.Single() }, cenario.Repositorio.ChavesGravadas.ToArray());
            Assert.Empty(cenario.Armazenamento.RemoveKeys);
            string esperado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.ErroFotoCategoriaGravadaAposFalha, 5);
            Assert.Contains(cenario.Log.Erros, erro => erro.Contains(esperado, StringComparison.Ordinal));
        }

        [Fact]
        public async Task FalhaNaGravacaoSemGravar_ChaveAntigaContinua_RemoveOObjetoNovo()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(6, "categorias/6/foto/antiga.jpg");
            cenario.Repositorio.FalharAtualizacaoChaveFoto = true;

            await Assert.ThrowsAnyAsync<Exception>(() => cenario.Servico().EnviarAsync(6, Conteudo(), ConstantsArmazenamento.MimeJpeg));

            Assert.Equal(new[] { cenario.Armazenamento.UploadKeys.Single() }, cenario.Armazenamento.RemoveKeys.ToArray());
            Assert.Empty(cenario.Repositorio.ChavesGravadas);
        }

        [Fact]
        public async Task FalhaNaGravacaoEReleituraFalha_MantemOObjetoEPropagaAOriginal()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(7, "categorias/7/foto/antiga.jpg");
            cenario.Repositorio.FalharAtualizacaoChaveFoto = true;
            cenario.Repositorio.AoIniciarGravacaoChaveFoto = repositorio => repositorio.ExcecaoAoBuscarPorId = new InvalidOperationException("leitura indisponivel");

            InvalidOperationException original = await Assert.ThrowsAsync<InvalidOperationException>(() => cenario.Servico().EnviarAsync(7, Conteudo(), ConstantsArmazenamento.MimeJpeg));

            Assert.Equal("Banco indisponivel no teste", original.Message);
            Assert.Empty(cenario.Armazenamento.RemoveKeys);
            string esperado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.ErroConferirFotoCategoriaAposFalha, 7);
            Assert.Contains(cenario.Log.Erros, erro => erro.Contains(esperado, StringComparison.Ordinal));
        }
    }
}
