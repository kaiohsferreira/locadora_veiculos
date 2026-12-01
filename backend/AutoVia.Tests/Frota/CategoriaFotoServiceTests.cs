using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Core.Profiles;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Helpers.Armazenamento;
using AutoVia.Tests.Fakes;
using FluentValidation;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Frota
{
    /// <summary>
    /// Envio, troca e remocao da foto da categoria (CategoriaFotoService): ordem do envio, compensacao quando a gravacao falha,
    /// objeto antigo que falha sem derrubar a operacao, categoria desativada (404), remocao sem foto (sem efeito) e falha do
    /// armazenamento na remocao (nada muda). Chave e URL nunca vao para o log.
    /// </summary>
    public sealed class CategoriaFotoServiceTests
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
                FotoCategoriaService fotos = new FotoCategoriaService(Armazenamento, Log);

                return new CategoriaFotoService(Repositorio, Processador, Armazenamento, Contexto, Mapper, fotos, Log);
            }

            public void AdicionarCategoria(int id, string? chave = null, bool ativa = true)
            {
                Categoria categoria = new Categoria
                {
                    IdCategoria = id,
                    Nome = "SUV " + id,
                    ValorDiariaBase = 100m,
                    ChaveFoto = chave,
                    CreatedAt = DateTime.Now,
                    UpdatedAt = DateTime.Now,
                    DisabledAt = ativa ? null : DateTime.Now
                };

                Repositorio.Adicionar(categoria);
            }
        }

        private static byte[] ConteudoQualquer()
        {
            return new byte[] { 0xFF, 0xD8, 0xFF, 0xE0 };
        }

        [Fact]
        public async Task Enviar_CategoriaDesativadaOuInexistente_Responde404SemTocarNoArmazenamento()
        {
            Cenario cenario = new Cenario();
            cenario.AdicionarCategoria(1, null, ativa: false);

            await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico().EnviarAsync(1, ConteudoQualquer(), ConstantsArmazenamento.MimeJpeg));
            await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico().EnviarAsync(99, ConteudoQualquer(), ConstantsArmazenamento.MimeJpeg));

            Assert.Equal(0, cenario.Processador.ChamadasCount);
            Assert.Equal(0, cenario.Armazenamento.UploadCount);
        }

        [Fact]
        public async Task Enviar_PrimeiraFoto_EnviaRecodificadaGravaAChaveENaoRemoveNada()
        {
            Cenario cenario = new Cenario();
            cenario.AdicionarCategoria(3);

            AutoVia.Communication.ViewObjects.Frota.ReturnCategoriaVO retorno = await cenario.Servico().EnviarAsync(3, ConteudoQualquer(), ConstantsArmazenamento.MimeJpeg);

            Assert.Equal(ConstantsValues.LadoMaximoFotoCategoriaPixels, cenario.Processador.UltimoLadoMaximo);
            Assert.Single(cenario.Armazenamento.UploadKeys);
            string chave = cenario.Armazenamento.UploadKeys[0];
            Assert.StartsWith("categorias/3/foto/", chave, StringComparison.Ordinal);
            Assert.EndsWith(".jpg", chave, StringComparison.Ordinal);
            Assert.Equal(FakeProcessadorFotoService.ConteudoRecodificado, cenario.Armazenamento.UploadConteudos[0]);
            Assert.Equal(ConstantsArmazenamento.MimeJpeg, cenario.Armazenamento.UploadContentTypes[0]);
            Assert.Equal(new[] { chave }, cenario.Repositorio.ChavesGravadas.ToArray());
            Assert.Empty(cenario.Armazenamento.RemoveKeys);
            Assert.NotNull(retorno.FotoCategoria);
            Assert.Null(retorno.ErroFotoCategoria);
        }

        [Fact]
        public async Task Enviar_RegistraInformativoSoComIdsSemChaveNemUrl()
        {
            Cenario cenario = new Cenario();
            cenario.AdicionarCategoria(4);

            await cenario.Servico().EnviarAsync(4, ConteudoQualquer(), ConstantsArmazenamento.MimeJpeg);

            string chave = cenario.Armazenamento.UploadKeys[0];
            string esperado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogCategoriaFotoEnviada, 4, cenario.Contexto.IdFuncionario);
            Assert.Contains(esperado, cenario.Log.Entries);
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(chave, StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains("https://", StringComparison.Ordinal));
        }

        [Fact]
        public async Task Enviar_Troca_RemoveOObjetoAntigoDepoisDeGravarONovo()
        {
            Cenario cenario = new Cenario();
            cenario.AdicionarCategoria(5, "categorias/5/foto/antiga.jpg");

            await cenario.Servico().EnviarAsync(5, ConteudoQualquer(), ConstantsArmazenamento.MimeJpeg);

            Assert.Single(cenario.Repositorio.ChavesGravadas);
            Assert.Equal(cenario.Armazenamento.UploadKeys[0], cenario.Repositorio.ChavesGravadas[0]);
            Assert.Equal(new[] { "categorias/5/foto/antiga.jpg" }, cenario.Armazenamento.RemoveKeys.ToArray());
        }

        [Fact]
        public async Task Enviar_FalhaAoGravarAChave_RemoveOObjetoNovoEPropagaAFalha()
        {
            Cenario cenario = new Cenario();
            cenario.AdicionarCategoria(6);
            cenario.Repositorio.FalharAtualizacaoChaveFoto = true;

            await Assert.ThrowsAnyAsync<Exception>(() => cenario.Servico().EnviarAsync(6, ConteudoQualquer(), ConstantsArmazenamento.MimeJpeg));

            Assert.Single(cenario.Armazenamento.UploadKeys);
            Assert.Equal(new[] { cenario.Armazenamento.UploadKeys[0] }, cenario.Armazenamento.RemoveKeys.ToArray());
            Assert.Empty(cenario.Repositorio.ChavesGravadas);
            Assert.Contains(cenario.Log.Erros, erro => erro.Contains(ConstantsMessage.ErroEnviarFotoCategoria, StringComparison.Ordinal));
        }

        [Fact]
        public async Task Enviar_FalhaAoRemoverOAntigo_NaoDerrubaAOperacao()
        {
            Cenario cenario = new Cenario();
            cenario.AdicionarCategoria(7, "categorias/7/foto/antiga.jpg");
            cenario.Armazenamento.FalharRemocao = true;

            AutoVia.Communication.ViewObjects.Frota.ReturnCategoriaVO retorno = await cenario.Servico().EnviarAsync(7, ConteudoQualquer(), ConstantsArmazenamento.MimeJpeg);

            Assert.NotNull(retorno);
            Assert.Equal(new[] { cenario.Armazenamento.UploadKeys[0] }, cenario.Repositorio.ChavesGravadas.ToArray());
            Assert.Contains(cenario.Log.Erros, erro => erro.Contains(ConstantsMessage.ErroRemoverArquivoAntigoFotoCategoria, StringComparison.Ordinal));
        }

        [Fact]
        public async Task Enviar_ProcessadorRecusa_NaoEnviaNadaESemRegistroDeErro()
        {
            Cenario cenario = new Cenario();
            cenario.AdicionarCategoria(8);
            cenario.Processador.Falha = new ValidationException(ConstantsMessage.ErroVeiculoFotoFormatoInvalido);

            await Assert.ThrowsAsync<ValidationException>(() => cenario.Servico().EnviarAsync(8, ConteudoQualquer(), ConstantsArmazenamento.MimeJpeg));

            Assert.Equal(0, cenario.Armazenamento.UploadCount);
            Assert.Empty(cenario.Log.Erros);
        }

        [Fact]
        public async Task Remover_SemFoto_NaoChamaOArmazenamentoNemGrava()
        {
            Cenario cenario = new Cenario();
            cenario.AdicionarCategoria(9);

            await cenario.Servico().RemoverAsync(9);

            Assert.Empty(cenario.Armazenamento.RemoveKeys);
            Assert.Empty(cenario.Repositorio.ChavesGravadas);
        }

        [Fact]
        public async Task Remover_ComFoto_RemoveOObjetoDepoisZeraAChaveERegistraInformativo()
        {
            Cenario cenario = new Cenario();
            cenario.AdicionarCategoria(10, "categorias/10/foto/atual.jpg");

            await cenario.Servico().RemoverAsync(10);

            Assert.Equal(new[] { "categorias/10/foto/atual.jpg" }, cenario.Armazenamento.RemoveKeys.ToArray());
            Assert.Equal(new string?[] { null }, cenario.Repositorio.ChavesGravadas.ToArray());
            string esperado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogCategoriaFotoRemovida, 10, cenario.Contexto.IdFuncionario);
            Assert.Contains(esperado, cenario.Log.Entries);
        }

        [Fact]
        public async Task Remover_FalhaDoArmazenamento_PropagaEMantemAChave()
        {
            Cenario cenario = new Cenario();
            cenario.AdicionarCategoria(11, "categorias/11/foto/atual.jpg");
            cenario.Armazenamento.FalharRemocao = true;

            await Assert.ThrowsAnyAsync<Exception>(() => cenario.Servico().RemoverAsync(11));

            Assert.Empty(cenario.Repositorio.ChavesGravadas);
            Assert.Contains(cenario.Log.Erros, erro => erro.Contains(ConstantsMessage.ErroRemoverFotoCategoria, StringComparison.Ordinal));
        }

        [Fact]
        public async Task Remover_CategoriaDesativada_Responde404()
        {
            Cenario cenario = new Cenario();
            cenario.AdicionarCategoria(12, "categorias/12/foto/atual.jpg", ativa: false);

            await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico().RemoverAsync(12));

            Assert.Empty(cenario.Armazenamento.RemoveKeys);
        }
    }
}
