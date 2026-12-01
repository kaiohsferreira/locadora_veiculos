using AutoVia.Helpers;
using AutoVia.Integrations.Helpers.Documento;
using System;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Teto de corpo da leitura da CNH (P4, lote 4 de 30/11/2026) com o Kestrel REAL (o TestServer nao aplica o teto):
    /// um arquivo JPEG valido acima do teto ([RequestSizeLimit] = 4 MB mais a folga multipart) e recusado com 400 no formato
    /// do projeto, sem texto do framework. Sem isso, o teste de multipart malformado passaria mesmo sem o limite.
    /// </summary>
    public class LeituraCnhKestrelHttpTests
    {
        private const string Rota = "/api/clientes/leitura-cnh";
        private const string CampoArquivo = "arquivo";
        private const string TipoJpeg = "image/jpeg";
        private const string NomeCnh = "cnh.jpg";
        private const string TipoProblema = "application/problem+json";
        private const string TextoDoFramework = "Request body";
        private const string CampoErros = "errors";
        private const string CampoCorpo = "corpo";

        private static readonly byte[] CabecalhoJpeg = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };

        [Fact]
        public async Task LerCnh_JpegValidoAcimaDoTetoNoKestrel_Devolve400ComErrosDoCorpo()
        {
            using LimiteCorpoKestrelHttpTests.LimiteCorpoKestrelWebFactory fabrica = new LimiteCorpoKestrelHttpTests.LimiteCorpoKestrelWebFactory();
            fabrica.StartServer();
            using HttpClient cliente = fabrica.CreateClient();

            int limite = ConstantsDocumento.TamanhoMaximoBytes + ConstantsValues.FolgaCorpoMultipartFotoVeiculo;
            byte[] imagem = new byte[limite + 1];
            Array.Copy(CabecalhoJpeg, imagem, CabecalhoJpeg.Length);
            using MultipartFormDataContent formulario = new MultipartFormDataContent();
            ByteArrayContent arquivo = new ByteArrayContent(imagem);
            arquivo.Headers.ContentType = new MediaTypeHeaderValue(TipoJpeg);
            formulario.Add(new StringContent("valor"), "outro");
            formulario.Add(arquivo, CampoArquivo, NomeCnh);

            using HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Post, Rota) { Content = formulario };
            requisicao.Headers.ExpectContinue = true;
            using HttpResponseMessage resposta = await cliente.SendAsync(requisicao);
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(TipoProblema, resposta.Content.Headers.ContentType?.MediaType);
            Assert.DoesNotContain(TextoDoFramework, texto, StringComparison.OrdinalIgnoreCase);

            using JsonDocument documento = JsonDocument.Parse(texto);
            Assert.True(documento.RootElement.GetProperty(CampoErros).TryGetProperty(CampoCorpo, out _));
        }
    }
}
