using AutoVia.Api.Requests.ClienteDocumento;
using AutoVia.Api.Validators;
using AutoVia.Helpers;
using AutoVia.Integrations.Helpers.Documento;
using Microsoft.AspNetCore.Http;
using System.Globalization;
using System.Linq;
using System.Text;
using Xunit;

namespace AutoVia.Tests.DocumentosCliente
{
    /// <summary>
    /// Validador da leitura da CNH (P2-BE-04, lote 4 de 30/11/2026): arquivo obrigatorio, vazio, ate 4 MB (inclusive) e JPG ou
    /// PNG decidido pelos primeiros bytes. O tipo declarado pelo navegador nao decide nada.
    /// </summary>
    public class LerCnhRequestValidatorTests
    {
        private static readonly byte[] JpegValido = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };
        private static readonly byte[] PngValido = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };

        private static LerCnhRequest Requisicao(byte[]? conteudo, string nome = "cnh.jpg")
        {
            IFormFile? arquivo = conteudo == null
                ? null
                : new FormFile(new MemoryStream(conteudo), 0, conteudo.Length, "arquivo", nome);

            return new LerCnhRequest { Arquivo = arquivo };
        }

        private static async Task<List<string>> MensagensAsync(LerCnhRequest requisicao)
        {
            FluentValidation.Results.ValidationResult resultado = await new LerCnhRequestValidator().ValidateAsync(requisicao);

            return resultado.Errors.Select(erro => erro.ErrorMessage).ToList();
        }

        [Fact]
        public async Task ArquivoAusente_FalhaComAMensagemDeObrigatorio()
        {
            List<string> mensagens = await MensagensAsync(Requisicao(null));

            Assert.Contains(ConstantsMessage.ErroDocumentoImagemObrigatoria, mensagens);
        }

        [Fact]
        public async Task ArquivoVazio_FalhaComAMensagemDeObrigatorio()
        {
            List<string> mensagens = await MensagensAsync(Requisicao(new byte[0]));

            Assert.Contains(ConstantsMessage.ErroDocumentoImagemObrigatoria, mensagens);
        }

        [Fact]
        public async Task Jpg_Passa()
        {
            Assert.Empty(await MensagensAsync(Requisicao(JpegValido)));
        }

        [Fact]
        public async Task Png_Passa()
        {
            Assert.Empty(await MensagensAsync(Requisicao(PngValido, "cnh.png")));
        }

        [Fact]
        public async Task ConteudoDePdfComNomeDeJpg_FalhaComAMensagemDeTipo()
        {
            List<string> mensagens = await MensagensAsync(Requisicao(Encoding.ASCII.GetBytes("%PDF-1.4 conteudo"), "cnh.jpg"));

            Assert.Contains(ConstantsMessage.ErroDocumentoImagemTipo, mensagens);
        }

        [Fact]
        public async Task JpegComNomeDePdf_PassaPoisOTipoEDoConteudo()
        {
            Assert.Empty(await MensagensAsync(Requisicao(JpegValido, "cnh.pdf")));
        }

        [Fact]
        public async Task MaisDe4Mb_FalhaComAMensagemDeTamanho()
        {
            byte[] grande = CriarImagemDeTamanho(ConstantsDocumento.TamanhoMaximoBytes + 1);

            List<string> mensagens = await MensagensAsync(Requisicao(grande));

            Assert.Contains(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.ErroDocumentoImagemTamanho, ConstantsDocumento.TamanhoMaximoMb), mensagens);
        }

        [Fact]
        public async Task ExatamenteDe4Mb_Passa()
        {
            byte[] limite = CriarImagemDeTamanho(ConstantsDocumento.TamanhoMaximoBytes);

            Assert.Empty(await MensagensAsync(Requisicao(limite)));
        }

        /// <summary>Imagem JPEG sintetica do tamanho pedido: so o cabecalho e real, o resto e zero.</summary>
        private static byte[] CriarImagemDeTamanho(int tamanho)
        {
            byte[] conteudo = new byte[tamanho];
            Array.Copy(JpegValido, conteudo, JpegValido.Length);

            return conteudo;
        }
    }
}
