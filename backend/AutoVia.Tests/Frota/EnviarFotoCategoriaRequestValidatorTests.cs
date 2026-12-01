using AutoVia.Api.Requests.CategoriaFoto;
using AutoVia.Api.Validators;
using AutoVia.Helpers;
using AutoVia.Integrations.Helpers.Armazenamento;
using FluentValidation.Results;
using Microsoft.AspNetCore.Http;
using System.IO;
using System.Threading.Tasks;

namespace AutoVia.Tests.Frota
{
    /// <summary>
    /// Validador do arquivo do envio de foto da categoria: ausente ou vazio (texto novo da categoria), tamanho e tipo conferido pelos
    /// bytes (mensagens do veiculo). Uma mensagem por falha, no campo Foto. JPEG e PNG validos passam.
    /// </summary>
    public sealed class EnviarFotoCategoriaRequestValidatorTests
    {
        private const string NomeCampo = "Foto";
        private const string NomeArquivo = "foto.jpg";
        private const byte BytePadrao = 0x00;
        private static readonly byte[] AssinaturaJpeg = { 0xFF, 0xD8, 0xFF, 0xE0 };
        private static readonly byte[] AssinaturaPng = { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
        private static readonly byte[] ConteudoExe = { 0x4D, 0x5A, 0x90, 0x00 };

        private static IFormFile CriarArquivo(byte[] conteudo, string contentType)
        {
            MemoryStream fluxo = new MemoryStream(conteudo);
            return new FormFile(fluxo, 0, conteudo.Length, ConstantsValues.CampoFotoCategoria, NomeArquivo)
            {
                Headers = new HeaderDictionary(),
                ContentType = contentType
            };
        }

        private static byte[] ComTamanho(byte[] cabecalho, int tamanho)
        {
            byte[] conteudo = new byte[tamanho];
            for (int i = 0; i < cabecalho.Length && i < tamanho; i++)
            {
                conteudo[i] = cabecalho[i];
            }

            for (int i = cabecalho.Length; i < tamanho; i++)
            {
                conteudo[i] = BytePadrao;
            }

            return conteudo;
        }

        private static async Task<ValidationResult> ValidarAsync(IFormFile? foto)
        {
            EnviarFotoCategoriaRequestValidator validador = new EnviarFotoCategoriaRequestValidator();
            EnviarFotoCategoriaRequest request = new EnviarFotoCategoriaRequest { Foto = foto };

            return await validador.ValidateAsync(request);
        }

        private static async Task AssertUmaMensagemAsync(IFormFile? foto, string mensagemEsperada)
        {
            ValidationResult resultado = await ValidarAsync(foto);

            Assert.False(resultado.IsValid);
            Assert.Single(resultado.Errors);
            Assert.Equal(NomeCampo, resultado.Errors[0].PropertyName);
            Assert.Equal(mensagemEsperada, resultado.Errors[0].ErrorMessage);
        }

        [Fact]
        public async Task SemArquivo_RecusaComMensagemDaCategoria()
        {
            await AssertUmaMensagemAsync(null, ConstantsMessage.ErroCategoriaFotoObrigatoria);
        }

        [Fact]
        public async Task ArquivoVazio_RecusaComMensagemDaCategoria()
        {
            await AssertUmaMensagemAsync(CriarArquivo(new byte[0], ConstantsArmazenamento.MimeJpeg), ConstantsMessage.ErroCategoriaFotoObrigatoria);
        }

        [Fact]
        public async Task ArquivoAcimaDoTamanhoMaximo_RecusaComMensagemDeTamanho()
        {
            byte[] acima = ComTamanho(AssinaturaJpeg, ConstantsArmazenamento.TamanhoMaximoFotoBytes + 1);

            await AssertUmaMensagemAsync(CriarArquivo(acima, ConstantsArmazenamento.MimeJpeg), ConstantsMessage.ErroVeiculoFotoTamanho);
        }

        [Fact]
        public async Task ExeRenomeadoComoJpeg_RecusaComMensagemDeFormato()
        {
            await AssertUmaMensagemAsync(CriarArquivo(ConteudoExe, ConstantsArmazenamento.MimeJpeg), ConstantsMessage.ErroVeiculoFotoFormatoInvalido);
        }

        [Fact]
        public async Task TipoJpegComBytesDePng_RecusaComMensagemDeFormato()
        {
            await AssertUmaMensagemAsync(CriarArquivo(AssinaturaPng, ConstantsArmazenamento.MimeJpeg), ConstantsMessage.ErroVeiculoFotoFormatoInvalido);
        }

        [Fact]
        public async Task JpegValido_Passa()
        {
            ValidationResult resultado = await ValidarAsync(CriarArquivo(AssinaturaJpeg, ConstantsArmazenamento.MimeJpeg));

            Assert.True(resultado.IsValid);
        }

        [Fact]
        public async Task PngValido_Passa()
        {
            ValidationResult resultado = await ValidarAsync(CriarArquivo(AssinaturaPng, ConstantsArmazenamento.MimePng));

            Assert.True(resultado.IsValid);
        }
    }
}
