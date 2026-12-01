using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Clientes;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Documento;
using AutoVia.Tests.Fakes;
using FluentValidation;
using System.Linq;
using System.Text;
using Xunit;

namespace AutoVia.Tests.DocumentosCliente
{
    /// <summary>
    /// Servico da leitura da CNH (P2-BE-04, lote 4 de 30/11/2026) com o gateway de mentira: mapeamento da saida, conferencia
    /// manual, tipo decidido pelos bytes, falha do gateway subindo como IntegrationException e nada no log no caminho de sucesso.
    /// </summary>
    public class LeituraCnhServiceTests
    {
        private const string NomeComum = "cnh.jpg";
        private const string NomeComDadoPessoal = "qx7k2m-silva-cnh.jpg";
        private const string NomeDeBaixaConfianca = "cnh-baixa-confianca.jpg";

        private static readonly byte[] JpegValido = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };
        private static readonly byte[] PngValido = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };

        private static (LeituraCnhService Servico, FakeDocumentoOcrGateway Gateway, FakeLogService Log) Criar()
        {
            FakeDocumentoOcrGateway gateway = new FakeDocumentoOcrGateway();
            FakeLogService log = new FakeLogService();

            return (new LeituraCnhService(gateway, log), gateway, log);
        }

        [Fact]
        public async Task LerAsync_CnhLegivel_DevolveOsDadosSugeridosEValidadeEmDdMmYyyy()
        {
            (LeituraCnhService servico, FakeDocumentoOcrGateway _, FakeLogService _) = Criar();

            ReturnLeituraCnhVO retorno = await servico.LerAsync(JpegValido, NomeComum);

            Assert.Equal("12345678901", retorno.NumeroCnh);
            Assert.Equal("B", retorno.Categoria);
            Assert.Equal(new DateOnly(2030, 12, 31), retorno.Validade);
            Assert.Equal("31/12/2030", retorno.ValidadeStr);
            Assert.Equal(0.97m, retorno.ConfiancaGeral);
            Assert.Equal(0.85m, retorno.ConfiancaMinima);
            Assert.False(retorno.RequerConferenciaManual);
        }

        [Fact]
        public async Task LerAsync_NomeDeBaixaConfianca_PedeConferenciaManual()
        {
            (LeituraCnhService servico, FakeDocumentoOcrGateway _, FakeLogService _) = Criar();

            ReturnLeituraCnhVO retorno = await servico.LerAsync(JpegValido, NomeDeBaixaConfianca);

            Assert.True(retorno.RequerConferenciaManual);
            Assert.Equal(0.60m, retorno.ConfiancaGeral);
        }

        [Fact]
        public async Task LerAsync_PngPelosBytes_EnviaOTipoPng()
        {
            (LeituraCnhService servico, FakeDocumentoOcrGateway gateway, FakeLogService _) = Criar();

            await servico.LerAsync(PngValido, "cnh.png");

            Assert.Single(gateway.Imagens);
            Assert.Equal(ConstantsDocumento.TipoPng, gateway.Imagens[0].ContentType);
        }

        /// <summary>M1 (30/11/2026): conteudo que nao e imagem vira recusa de CAMPO (400, campo arquivo), nao 409, e nao chama o gateway.</summary>
        [Fact]
        public async Task LerAsync_ConteudoQueNaoEImagem_EhRecusaDeCampoSemChamarOGateway()
        {
            (LeituraCnhService servico, FakeDocumentoOcrGateway gateway, FakeLogService _) = Criar();
            byte[] pdf = Encoding.ASCII.GetBytes("%PDF-1.4 conteudo");

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => servico.LerAsync(pdf, "cnh.pdf"));

            Assert.Equal(ConstantsMessage.ErroDocumentoImagemTipo, excecao.Message);
            Assert.Contains(excecao.Errors, falha => falha.PropertyName == ConstantsValues.CampoArquivoLeituraCnh);
            Assert.Empty(gateway.Imagens);
        }

        /// <summary>M1 (30/11/2026): nome em branco ou so com espacos vai ao provedor como o nome neutro, nunca como vazio.</summary>
        [Theory]
        [InlineData("")]
        [InlineData("   ")]
        public async Task LerAsync_NomeEmBrancoOuComEspacos_EnviaONomeNeutro(string nome)
        {
            (LeituraCnhService servico, FakeDocumentoOcrGateway gateway, FakeLogService _) = Criar();

            ReturnLeituraCnhVO retorno = await servico.LerAsync(JpegValido, nome);

            Assert.Equal(ConstantsValues.NomeArquivoLeituraCnhPadrao, gateway.Imagens[0].NomeArquivo);
            Assert.Equal("12345678901", retorno.NumeroCnh);
        }

        /// <summary>M1 (30/11/2026): recusa do gateway (BusinessException) sai como recusa de campo, e fica registrada antes.</summary>
        [Fact]
        public async Task LerAsync_RecusaDoGateway_VireRecusaDeCampoERegistraNoLog()
        {
            (LeituraCnhService servico, FakeDocumentoOcrGateway gateway, FakeLogService log) = Criar();
            gateway.ExcecaoLancada = new BusinessException(ConstantsMessage.ErroDocumentoImagemIlegivel);

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => servico.LerAsync(JpegValido, NomeComum));

            Assert.Equal(ConstantsMessage.ErroDocumentoImagemIlegivel, excecao.Message);
            Assert.Contains(log.Erros, erro => erro.Contains(ConstantsMessage.ErroDocumentoLerCnh));
        }

        /// <summary>
        /// M4 (30/11/2026): a excecao cujo texto traz o nome do arquivo, cru e codificado em URL, sai com o nome mascarado no
        /// log e na excecao que sobe.
        /// </summary>
        [Fact]
        public async Task LerAsync_ExcecaoComONomeCruEOCodificado_NaoVazaNoLogNemNaExcecao()
        {
            (LeituraCnhService servico, FakeDocumentoOcrGateway gateway, FakeLogService log) = Criar();
            gateway.ExcecaoLancada = new InvalidOperationException("arquivo qx7k2m silva.jpg e qx7k2m%20silva.jpg falhou");

            Exception excecao = await Assert.ThrowsAsync<Exception>(() => servico.LerAsync(JpegValido, "qx7k2m silva.jpg"));

            Assert.DoesNotContain("qx7k2m", excecao.Message, StringComparison.OrdinalIgnoreCase);
            foreach (string texto in log.Entries.Concat(log.Erros).Append(excecao.ToString()))
            {
                Assert.DoesNotContain("qx7k2m silva", texto, StringComparison.OrdinalIgnoreCase);
                Assert.DoesNotContain("qx7k2m%20silva", texto, StringComparison.OrdinalIgnoreCase);
            }
        }

        [Fact]
        public async Task LerAsync_FalhaDoGateway_SobeComoIntegrationException()
        {
            (LeituraCnhService servico, FakeDocumentoOcrGateway gateway, FakeLogService _) = Criar();
            gateway.ExcecaoLancada = new IntegrationException(ConstantsIntegration.Documento, ConstantsMessage.ErroDocumentoLerCnh);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => servico.LerAsync(JpegValido, NomeComum));

            Assert.Equal(ConstantsMessage.ErroDocumentoLerCnh, excecao.Message);
        }

        /// <summary>
        /// P5 (30/11/2026): com o nome em branco o servico usa o nome neutro "cnh" para o provedor, mas esse valor NAO entra na
        /// lista de mascara: a mensagem de erro continua legivel no log e na excecao que sobe.
        /// </summary>
        [Fact]
        public async Task LerAsync_NomeEmBrancoComFalha_NomeNeutroNaoEhMascarado()
        {
            (LeituraCnhService servico, FakeDocumentoOcrGateway gateway, FakeLogService log) = Criar();
            gateway.ExcecaoLancada = new InvalidOperationException("arquivo cnh nao lido");

            Exception excecao = await Assert.ThrowsAsync<Exception>(() => servico.LerAsync(JpegValido, "   "));

            Assert.Contains("arquivo cnh nao lido", excecao.Message);
            Assert.Contains(log.Erros, erro => erro.Contains("arquivo cnh nao lido"));
        }

        [Fact]
        public async Task LerAsync_Sucesso_NaoGravaNadaNoLogNemONomeDoArquivo()
        {
            (LeituraCnhService servico, FakeDocumentoOcrGateway _, FakeLogService log) = Criar();

            await servico.LerAsync(JpegValido, NomeComDadoPessoal);

            Assert.Empty(log.Entries);
        }
    }
}
