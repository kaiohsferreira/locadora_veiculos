using AutoVia.Communication.ViewObjects.Clientes;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Threading;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// E5 (30/11/2026): segunda leitura SIMULTANEA do mesmo IP recebe 429 com a mensagem de limite; outro IP passa. O servico de
    /// leitura e de mentira: segura a primeira chamada ate o teste liberar, e nas demais devolve na hora.
    /// </summary>
    public sealed class LeituraCnhSimultaneaHttpTests
    {
        private const string Rota = "/api/clientes/leitura-cnh";
        private const string CampoArquivo = "arquivo";
        private const string NomeCnh = "cnh.jpg";
        private const string TipoJpeg = "image/jpeg";
        private const string IpDaPrimeira = "10.1.1.1";
        private const string IpDaOutraLeitura = "10.1.1.2";
        private const string LimiteAlto = "1000";
        private const int TempoDeEsperaMs = 5000;
        private const int IntervaloDaEsperaMs = 10;

        private static readonly byte[] JpegValido = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };

        /// <summary>Servico de mentira: a primeira chamada fica presa em _liberarPrimeira; as seguintes voltam na hora.</summary>
        private sealed class LeituraCnhSegurandoAPrimeira : ILeituraCnhService
        {
            private readonly TaskCompletionSource<bool> _liberarPrimeira = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            private int _chamadas;

            public int Chamadas => Volatile.Read(ref _chamadas);

            public void LiberarPrimeira()
            {
                _liberarPrimeira.TrySetResult(true);
            }

            public async Task<ReturnLeituraCnhVO> LerAsync(byte[] conteudo, string nomeArquivo, CancellationToken cancellationToken = default)
            {
                int numero = Interlocked.Increment(ref _chamadas);

                if (numero == 1)
                {
                    await _liberarPrimeira.Task;
                }

                return new ReturnLeituraCnhVO { ValidadeStr = string.Empty };
            }
        }

        /// <summary>Servidor de teste com o servico de mentira e o log em memoria; limites altos para o teste so olhar a vaga por IP.</summary>
        private sealed class LeituraCnhSimultaneaWebFactory : AutenticacaoWebFactory
        {
            public LeituraCnhSimultaneaWebFactory()
            {
            }

            public FakeLogService Log { get; } = new FakeLogService();

            public LeituraCnhSegurandoAPrimeira Leitura { get; } = new LeituraCnhSegurandoAPrimeira();

            protected override void AjustarConfiguracao(Dictionary<string, string?> valores)
            {
                base.AjustarConfiguracao(valores);
                valores[ConstantsValues.ChaveLimiteLeituraCnh] = LimiteAlto;
                valores[ConstantsValues.ChaveTetoLeituraCnhPorMinuto] = LimiteAlto;
            }

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);

                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<ILogService>();
                    services.AddSingleton<ILogService>(Log);
                    services.RemoveAll<ILeituraCnhService>();
                    services.AddSingleton<ILeituraCnhService>(Leitura);
                });
            }
        }

        /// <summary>Formulario JPEG valido, com o IP informado no cabecalho que o servidor de teste usa como IP do cliente.</summary>
        private static HttpRequestMessage PedidoDeLeitura(string ip)
        {
            MultipartFormDataContent formulario = new MultipartFormDataContent();
            ByteArrayContent arquivo = new ByteArrayContent(JpegValido);
            arquivo.Headers.ContentType = new MediaTypeHeaderValue(TipoJpeg);
            formulario.Add(arquivo, CampoArquivo, NomeCnh);

            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Post, Rota) { Content = formulario };
            requisicao.Headers.TryAddWithoutValidation(AutenticacaoWebFactory.CabecalhoIpClienteDeTeste, ip);

            return requisicao;
        }

        [Fact]
        public async Task LerCnh_SegundaLeituraSimultaneaDoMesmoIp_Recebe429ComAMensagemDeLimite_OutroIpPassa()
        {
            using LeituraCnhSimultaneaWebFactory fabrica = new LeituraCnhSimultaneaWebFactory();
            fabrica.StartServer();
            using HttpClient cliente = fabrica.CreateClient();

            using HttpRequestMessage primeira = PedidoDeLeitura(IpDaPrimeira);
            Task<HttpResponseMessage> tarefaPrimeira = cliente.SendAsync(primeira);

            Stopwatch cronometro = Stopwatch.StartNew();
            while (fabrica.Leitura.Chamadas == 0 && cronometro.ElapsedMilliseconds < TempoDeEsperaMs)
            {
                await Task.Delay(IntervaloDaEsperaMs);
            }
            Assert.Equal(1, fabrica.Leitura.Chamadas);

            using HttpRequestMessage segunda = PedidoDeLeitura(IpDaPrimeira);
            using HttpResponseMessage respostaSegunda = await cliente.SendAsync(segunda);
            string textoSegunda = await respostaSegunda.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.TooManyRequests, respostaSegunda.StatusCode);
            Assert.Contains(ConstantsMessage.ErroLimiteRequisicoes, textoSegunda, StringComparison.Ordinal);
            Assert.Equal(1, fabrica.Leitura.Chamadas);

            using HttpRequestMessage outroIp = PedidoDeLeitura(IpDaOutraLeitura);
            using HttpResponseMessage respostaOutroIp = await cliente.SendAsync(outroIp);

            Assert.Equal(HttpStatusCode.OK, respostaOutroIp.StatusCode);

            fabrica.Leitura.LiberarPrimeira();
            using HttpResponseMessage respostaPrimeira = await tarefaPrimeira;

            Assert.Equal(HttpStatusCode.OK, respostaPrimeira.StatusCode);
        }
    }
}
