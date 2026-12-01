using AutoMapper;
using AutoVia.Api.Controllers;
using AutoVia.Core.Profiles;
using AutoVia.Helpers;
using AutoVia.Integrations.Helpers.Armazenamento;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Logging.Abstractions;
using System.Reflection;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Rotas e atributos da foto da categoria: PUT e DELETE {id}/foto no PlataformaCategoriaController (multipart, teto do corpo, limite
    /// proprio por IP, NoStore, sem rota anonima); GET publicos de CategoriaController com o limite de leitura publica e NoStore;
    /// constantes do teto do corpo (igual ao do veiculo); perfil do AutoMapper valido.
    /// </summary>
    public class CategoriaFotoRotasTests
    {
        [Fact]
        public void Plataforma_EnviarFoto_EhPutComIdERespeitaMultipartLimiteENoStore()
        {
            MethodInfo envio = typeof(PlataformaCategoriaController).GetMethod(nameof(PlataformaCategoriaController.EnviarFoto))!;

            HttpPutAttribute? put = envio.GetCustomAttribute<HttpPutAttribute>();
            ConsumesAttribute? consumes = envio.GetCustomAttribute<ConsumesAttribute>();
            RequestSizeLimitAttribute? limite = envio.GetCustomAttribute<RequestSizeLimitAttribute>();
            EnableRateLimitingAttribute? limiteRequisicoes = envio.GetCustomAttribute<EnableRateLimitingAttribute>();
            ResponseCacheAttribute? cache = envio.GetCustomAttribute<ResponseCacheAttribute>();

            Assert.NotNull(put);
            Assert.Equal("{id:int}/foto", put!.Template);
            Assert.NotNull(consumes);
            Assert.Contains(ConstantsValues.TipoMultipartFormData, consumes!.ContentTypes);
            Assert.NotNull(limite);
            Microsoft.AspNetCore.Http.Metadata.IRequestSizeLimitMetadata metadado = limite!;
            Assert.Equal<long?>(ConstantsValues.TamanhoMaximoCorpoFotoCategoria, metadado.MaxRequestBodySize);
            Assert.NotNull(limiteRequisicoes);
            Assert.Equal(ConstantsValues.PoliticaLimiteEnvioFotoCategoria, limiteRequisicoes!.PolicyName);
            Assert.NotNull(cache);
            Assert.True(cache!.NoStore);
            Assert.False(Attribute.IsDefined(envio, typeof(AllowAnonymousAttribute)));
        }

        [Fact]
        public void Plataforma_RemoverFoto_EhDeleteComIdENaoEAnonima()
        {
            MethodInfo remocao = typeof(PlataformaCategoriaController).GetMethod(nameof(PlataformaCategoriaController.RemoverFoto))!;

            HttpDeleteAttribute? delete = remocao.GetCustomAttribute<HttpDeleteAttribute>();

            Assert.NotNull(delete);
            Assert.Equal("{id:int}/foto", delete!.Template);
            Assert.False(Attribute.IsDefined(remocao, typeof(AllowAnonymousAttribute)));
            EnableRateLimitingAttribute? limiteRemocao = remocao.GetCustomAttribute<EnableRateLimitingAttribute>();
            Assert.NotNull(limiteRemocao);
            Assert.Equal(ConstantsValues.PoliticaLimiteEnvioFotoCategoria, limiteRemocao!.PolicyName);
        }

        [Fact]
        public void Plataforma_ControllerContinuaExigindoPoliticaOperadora()
        {
            AuthorizeAttribute? autorizacao = typeof(PlataformaCategoriaController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaOperadora, autorizacao!.Policy);
        }

        [Theory]
        [InlineData(nameof(CategoriaController.GetAll))]
        [InlineData(nameof(CategoriaController.GetById))]
        public void GetPublico_TemLimiteDeLeituraPublicaENoStore(string nomeMetodo)
        {
            MethodInfo leitura = typeof(CategoriaController).GetMethod(nomeMetodo)!;

            EnableRateLimitingAttribute? limite = leitura.GetCustomAttribute<EnableRateLimitingAttribute>();
            ResponseCacheAttribute? cache = leitura.GetCustomAttribute<ResponseCacheAttribute>();

            Assert.NotNull(limite);
            Assert.Equal(ConstantsValues.PoliticaLimiteLeituraPublicaCategorias, limite!.PolicyName);
            Assert.NotEqual(ConstantsValues.PoliticaLimiteLeituraPublica, limite.PolicyName);
            Assert.NotNull(cache);
            Assert.True(cache!.NoStore);
            Assert.True(Attribute.IsDefined(leitura, typeof(AllowAnonymousAttribute)));
        }

        [Fact]
        public void TetoDoCorpoDaFotoDaCategoria_E_IgualAoDoVeiculoEAoLimiteDoArmazenamentoMaisAFolga()
        {
            Assert.Equal(ConstantsValues.TamanhoMaximoCorpoFotoVeiculo, ConstantsValues.TamanhoMaximoCorpoFotoCategoria);
            Assert.Equal(
                ConstantsArmazenamento.TamanhoMaximoFotoBytes + ConstantsValues.FolgaCorpoMultipartFotoVeiculo,
                ConstantsValues.TamanhoMaximoCorpoFotoCategoria);
        }

        [Fact]
        public void ConstantesDaFotoDaCategoria_TemOsValoresDaDecisao()
        {
            Assert.Equal(960, ConstantsValues.LadoMaximoFotoCategoriaPixels);
            Assert.Equal("categorias/{0}/foto/{1}.jpg", ConstantsValues.FormatoChaveFotoCategoria);
            Assert.Equal("AutoViaEnvioFotoCategoria", ConstantsValues.PoliticaLimiteEnvioFotoCategoria);
            Assert.Equal("Categorias:LimiteEnvioFotoPorMinuto", ConstantsValues.ChaveLimiteEnvioFotoCategoria);
            Assert.Equal(20, ConstantsValues.LimiteEnvioFotoCategoriaPorMinutoPadrao);
            Assert.Equal("foto", ConstantsValues.CampoFotoCategoria);
            Assert.Equal("AutoViaLeituraPublicaCategorias", ConstantsValues.PoliticaLimiteLeituraPublicaCategorias);
            Assert.Equal("Categorias:LimiteLeituraPublicaPorMinuto", ConstantsValues.ChaveLimiteLeituraPublicaCategorias);
            Assert.Equal(60, ConstantsValues.LimiteLeituraPublicaCategoriasPorMinutoPadrao);
            Assert.Equal(3, ConstantsValues.MaximoTentativasGravacaoChaveFotoCategoria);
        }

        [Fact]
        public void MensagemDaFotoObrigatoriaDaCategoria_TemOTextoAprovado()
        {
            Assert.Equal("Envie uma foto da categoria em JPG ou PNG.", ConstantsMessage.ErroCategoriaFotoObrigatoria);
        }

        [Theory]
        [InlineData(nameof(CategoriaController.GetAll))]
        [InlineData(nameof(CategoriaController.GetById))]
        public void GetPublico_DeclaraORetorno429(string nomeMetodo)
        {
            MethodInfo leitura = typeof(CategoriaController).GetMethod(nomeMetodo)!;

            Assert.Contains(leitura.GetCustomAttributes<ProducesResponseTypeAttribute>(),
                atributo => atributo.StatusCode == StatusCodes.Status429TooManyRequests);
        }

        [Fact]
        public void CategoriaProfile_ComChaveEFotoIgnoradas_EhValidoNoAutoMapper()
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<CategoriaProfile>(), NullLoggerFactory.Instance);

            configuracao.AssertConfigurationIsValid();
        }
    }
}
