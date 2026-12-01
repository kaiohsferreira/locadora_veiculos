using AutoVia.Api.Controllers;
using AutoVia.Api.Filters;
using AutoVia.Api.Requests.ClienteDocumento;
using AutoVia.Communication.ViewObjects.Clientes;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Tests.Fakes;
using FluentValidation;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Controller da leitura da CNH (P2-BE-04, lote 4 de 30/11/2026, ajustes M2 e M4): cancelamento do cliente nao vira log
    /// de erro; recusa de campo sobe direto; a excecao generica sai com o nome do arquivo mascarado (cru e codificado) no log e
    /// na excecao que sobe; e a acao tem o filtro do teto geral.
    /// </summary>
    public class ClienteCnhLeituraControllerTests
    {
        private const string NomeComEspacos = "qx7k2m silva.jpg";
        private const string NomeComEspacosCodificado = "qx7k2m%20silva.jpg";

        private static readonly byte[] JpegValido = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };

        /// <summary>Servico de leitura de mentira: lanca a excecao configurada, ou devolve um resultado vazio.</summary>
        private sealed class ServicoDeLeituraFalso : ILeituraCnhService
        {
            public Exception? ExcecaoLancada { get; set; }

            public Task<ReturnLeituraCnhVO> LerAsync(byte[] conteudo, string nomeArquivo, CancellationToken cancellationToken = default)
            {
                if (ExcecaoLancada != null)
                {
                    throw ExcecaoLancada;
                }

                return Task.FromResult(new ReturnLeituraCnhVO());
            }
        }

        private static ClienteCnhLeituraController Criar(ServicoDeLeituraFalso servico, FakeLogService log, CancellationToken cancelamento = default)
        {
            ClienteCnhLeituraController controller = new ClienteCnhLeituraController(servico, log);
            controller.ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { RequestAborted = cancelamento } };

            return controller;
        }

        private static LerCnhRequest Requisicao(string nome)
        {
            return new LerCnhRequest { Arquivo = new FormFile(new MemoryStream(JpegValido), 0, JpegValido.Length, "arquivo", nome) };
        }

        /// <summary>M2 (30/11/2026): cancelamento do cliente sobe sem registro de erro.</summary>
        [Fact]
        public async Task LerCnh_CancelamentoDoCliente_SobeSemRegistrarErro()
        {
            ServicoDeLeituraFalso servico = new ServicoDeLeituraFalso { ExcecaoLancada = new OperationCanceledException() };
            FakeLogService log = new FakeLogService();
            CancellationTokenSource cancelamento = new CancellationTokenSource();
            cancelamento.Cancel();
            ClienteCnhLeituraController controller = Criar(servico, log, cancelamento.Token);

            await Assert.ThrowsAsync<OperationCanceledException>(() => controller.LerCnh(Requisicao(NomeComEspacos)));

            Assert.Empty(log.Entries);
            Assert.Empty(log.Erros);
        }

        /// <summary>M4 (30/11/2026): excecao generica cujo texto traz o nome, cru e codificado: log e excecao que sobe sem o nome.</summary>
        [Fact]
        public async Task LerCnh_ExcecaoGenericaComONome_LogEExcecaoSemONome()
        {
            ServicoDeLeituraFalso servico = new ServicoDeLeituraFalso
            {
                ExcecaoLancada = new InvalidOperationException("arquivo " + NomeComEspacos + " e " + NomeComEspacosCodificado + " falhou")
            };
            FakeLogService log = new FakeLogService();
            ClienteCnhLeituraController controller = Criar(servico, log);

            Exception excecao = await Assert.ThrowsAsync<Exception>(() => controller.LerCnh(Requisicao(NomeComEspacos)));

            Assert.DoesNotContain("qx7k2m", excecao.Message, StringComparison.OrdinalIgnoreCase);
            foreach (string texto in log.Entries.Concat(log.Erros).Append(excecao.ToString()))
            {
                Assert.DoesNotContain(NomeComEspacos, texto, StringComparison.OrdinalIgnoreCase);
                Assert.DoesNotContain(NomeComEspacosCodificado, texto, StringComparison.OrdinalIgnoreCase);
            }
        }

        /// <summary>M1 (30/11/2026): recusa de campo do servico sobe direto como 400 (sem virar generica nem 409).</summary>
        [Fact]
        public async Task LerCnh_RecusaDeCampoDoServico_SobeComoValidacao()
        {
            ServicoDeLeituraFalso servico = new ServicoDeLeituraFalso
            {
                ExcecaoLancada = new FluentValidation.ValidationException(ConstantsMessage.ErroDocumentoImagemTipo, new List<FluentValidation.Results.ValidationFailure>())
            };
            ClienteCnhLeituraController controller = Criar(servico, new FakeLogService());

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => controller.LerCnh(Requisicao(NomeComEspacos)));

            Assert.Equal(ConstantsMessage.ErroDocumentoImagemTipo, excecao.Message);
        }

        /// <summary>M1 (30/11/2026): sem arquivo na requisicao (defesa, o validador ja barra) sai como recusa de campo.</summary>
        [Fact]
        public async Task LerCnh_SemArquivoNaRequisicao_EhRecusaDeCampo()
        {
            ClienteCnhLeituraController controller = Criar(new ServicoDeLeituraFalso(), new FakeLogService());

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => controller.LerCnh(new LerCnhRequest()));

            Assert.Contains(excecao.Errors, falha => falha.PropertyName == ConstantsValues.CampoArquivoLeituraCnh);
        }

        /// <summary>M3 (30/11/2026): a acao tem o filtro do teto geral e da concorrencia (roda antes do model binding).</summary>
        [Fact]
        public void LerCnh_TemOFiltroDoTetoGeralEDaConcorrencia()
        {
            MethodInfo acao = typeof(ClienteCnhLeituraController).GetMethod(nameof(ClienteCnhLeituraController.LerCnh))!;

            TypeFilterAttribute? filtro = acao.GetCustomAttribute<TypeFilterAttribute>();

            Assert.NotNull(filtro);
            Assert.Equal(typeof(TetoLeituraCnhFilter), filtro!.ImplementationType);
        }
    }
}
