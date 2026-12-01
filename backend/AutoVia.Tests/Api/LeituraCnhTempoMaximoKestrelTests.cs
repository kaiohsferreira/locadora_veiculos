using AutoVia.Api.Extensions;
using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Documento;
using AutoVia.Integrations.Entities;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Documento;
using AutoVia.Integrations.Interfaces;
using AutoVia.Integrations.Services;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Sockets;
using System.Text;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Prova do tempo maximo da leitura da CNH com o Kestrel REAL (E1 e S2, 30/11/2026). Um envio lento (1 KB a cada 100 ms,
    /// acima da taxa minima do Kestrel) que nao termina. Provas: (i) o servidor corta a conexao com ZERO bytes de resposta;
    /// (ii) o corte acontece no tempo certo (nao antes do tempo maximo e nao muito depois); (iii) o mesmo envio com tempo maximo
    /// MAIOR nao e cortado na mesma janela (a causa e o teto); (iv) a vaga volta; (v) o log so e lido depois de a requisicao
    /// cortada terminar no servidor, e nele NAO ha erro, mas ha a contagem do estouro (informacao). O envio usa socket cru.
    /// </summary>
    public sealed class LeituraCnhTempoMaximoKestrelTests
    {
        private const string Rota = "/api/clientes/leitura-cnh";
        private const string CampoArquivo = "arquivo";
        private const string NomeCnh = "cnh.jpg";
        private const string TipoJpeg = "image/jpeg";
        private const string ModeloDeTeste = "modelo-teste-do-tempo";
        private const string ChaveApiKeyDeTeste = "chave-de-teste-do-tempo";
        private const string TempoMaximoDeUmSegundo = "1";
        private const string TempoMaximoDeTrintaSegundos = "30";
        private const string LimiteAlto = "1000";
        private const string FronteiraDoEnvio = "fronteira-do-envio-lento";
        private const string FimDeLinha = "\r\n";
        private const int TentativasDaLeituraSeguinte = 50;
        private const int IntervaloDasTentativasMs = 100;
        private const int TamanhoDoBlocoEmBytes = 1024;
        private const int TamanhoDeclaradoDoEnvio = 3 * 1024 * 1024;
        private const int TempoDeEsperaDoFimMs = 15000;
        private const int IntervaloDoEnvioLentoMs = 100;
        private const int TamanhoDoBufferDeLeitura = 1024;
        private const int MargemDeFechamentoMs = 2000;
        private const int TempoMaximoDoCorteMs = 10000;
        private const int JanelaDeEnvioSemCorteMs = 3000;
        private const int TempoMaximoEmMilissegundos = 1000;

        private static readonly byte[] JpegValido = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };

        /// <summary>Marca o fim da requisicao da CNH no servidor: o filtro de inicio roda por fora de tudo, e marca ao sair.</summary>
        public sealed class FimDaRequisicao
        {
            private readonly TaskCompletionSource<bool> _terminou = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);

            public Task Terminou => _terminou.Task;

            public void Marcar()
            {
                _terminou.TrySetResult(true);
            }
        }

        /// <summary>Filtro de inicio de teste: envolve o pipeline e marca o fim da requisicao da CNH, depois de tudo (inclusive do ErrorHandlingMiddleware).</summary>
        private sealed class FiltroDeFimDaRequisicao : IStartupFilter
        {
            private readonly FimDaRequisicao _fim;

            public FiltroDeFimDaRequisicao(FimDaRequisicao fim)
            {
                _fim = fim;
            }

            public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next)
            {
                return app =>
                {
                    app.Use(async (contexto, proximo) =>
                    {
                        try
                        {
                            await proximo(contexto);
                        }
                        finally
                        {
                            if (contexto.Request.Path.StartsWithSegments(Rota))
                            {
                                _fim.Marcar();
                            }
                        }
                    });
                    next(app);
                };
            }
        }

        /// <summary>Servidor real: Kestrel em porta dinamica, tempo maximo informado, gateway REAL com provedor FAKE e log em memoria.</summary>
        private sealed class LeituraCnhTempoKestrelWebFactory : AutenticacaoWebFactory
        {
            private readonly string _tempoMaximo;

            public LeituraCnhTempoKestrelWebFactory(string tempoMaximo)
            {
                _tempoMaximo = tempoMaximo;
                UseKestrel(0);
            }

            public FakeLogService Log { get; } = new FakeLogService();

            public FimDaRequisicao Fim { get; } = new FimDaRequisicao();

            protected override void AjustarConfiguracao(Dictionary<string, string?> valores)
            {
                base.AjustarConfiguracao(valores);
                valores[ConstantsValues.ChaveLimiteLeituraCnh] = LimiteAlto;
                valores[ConstantsValues.ChaveTetoLeituraCnhPorMinuto] = LimiteAlto;
                valores[ConstantsValues.ChaveTempoMaximoLeituraCnhSegundos] = _tempoMaximo;
            }

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);

                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<ILogService>();
                    services.AddSingleton<ILogService>(Log);
                    services.RemoveAll<IIntegrationResolver>();
                    services.AddSingleton<IIntegrationResolver>(new IntegrationResolver(CriarRepositorioDocumento(), new MemoryCache(new MemoryCacheOptions()), Log));
                    services.AddSingleton<IStartupFilter>(new FiltroDeFimDaRequisicao(Fim));
                });
            }
        }

        /// <summary>Integracao DOCUMENTO em memoria, com a mesma configuracao do seed de SANDBOX (provedor FAKE).</summary>
        private static FakeIntegrationRepository CriarRepositorioDocumento()
        {
            Integration integration = new Integration
            {
                IdIntegration = 1,
                Codigo = ConstantsIntegration.Documento,
                Nome = "Documento de teste",
                Ambiente = AmbienteIntegracao.SANDBOX,
                BaseUrl = "https://sandbox.exemplo.com.br",
                TimeoutMs = 15000,
                Ativo = true
            };

            Dictionary<string, string> valores = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                { ConstantsDocumento.ChaveProvedor, ConstantsDocumento.ProvedorFake },
                { ConstantsDocumento.ChaveModeloOcr, ModeloDeTeste },
                { ConstantsDocumento.ChaveConfiancaMinima, "0.85" },
                { ConstantsDocumento.ChaveApiKey, ChaveApiKeyDeTeste }
            };

            foreach (KeyValuePair<string, string> item in valores)
            {
                integration.Settings.Add(new IntegrationSetting
                {
                    Chave = item.Key,
                    Valor = item.Value,
                    Protegido = item.Key == ConstantsDocumento.ChaveApiKey
                });
            }

            FakeIntegrationRepository repositorio = new FakeIntegrationRepository();
            repositorio.Add(integration);

            return repositorio;
        }

        /// <summary>Formulario JPEG valido e curto, para a leitura seguinte que deve passar.</summary>
        private static MultipartFormDataContent FormularioJpegValido()
        {
            MultipartFormDataContent formulario = new MultipartFormDataContent();
            ByteArrayContent arquivo = new ByteArrayContent(JpegValido);
            arquivo.Headers.ContentType = new MediaTypeHeaderValue(TipoJpeg);
            formulario.Add(arquivo, CampoArquivo, NomeCnh);

            return formulario;
        }

        /// <summary>Resultado do envio lento: se o servidor fechou antes do limite, quantos bytes de resposta chegaram e quanto tempo levou.</summary>
        private sealed class ResultadoDoEnvio
        {
            public ResultadoDoEnvio(bool fechou, int bytesDeResposta, long milissegundos)
            {
                Fechou = fechou;
                BytesDeResposta = bytesDeResposta;
                Milissegundos = milissegundos;
            }

            public bool Fechou { get; }

            public int BytesDeResposta { get; }

            public long Milissegundos { get; }
        }

        /// <summary>
        /// Manda o envio lento por socket cru, ate o servidor fechar a conexao ou ate o limite. Conta os bytes que chegam de volta:
        /// uma resposta (400, 500...) seguida de fechamento NAO e o corte do teto.
        /// </summary>
        private static async Task<ResultadoDoEnvio> EnviarLentoAteOServidorFecharAsync(Uri enderecoBase, TimeSpan limite)
        {
            using TcpClient tcp = new TcpClient();
            await tcp.ConnectAsync(enderecoBase.Host, enderecoBase.Port);
            using NetworkStream rede = tcp.GetStream();
            Stopwatch cronometro = Stopwatch.StartNew();

            string cabecalho = "POST " + Rota + " HTTP/1.1" + FimDeLinha
                + "Host: " + enderecoBase.Host + ":" + enderecoBase.Port + FimDeLinha
                + "Content-Type: multipart/form-data; boundary=" + FronteiraDoEnvio + FimDeLinha
                + "Content-Length: " + TamanhoDeclaradoDoEnvio + FimDeLinha
                + FimDeLinha;
            await rede.WriteAsync(Encoding.ASCII.GetBytes(cabecalho));

            string inicioDaParte = "--" + FronteiraDoEnvio + FimDeLinha
                + "Content-Disposition: form-data; name=\"" + CampoArquivo + "\"; filename=\"" + NomeCnh + "\"" + FimDeLinha
                + "Content-Type: " + TipoJpeg + FimDeLinha
                + FimDeLinha;
            await rede.WriteAsync(Encoding.ASCII.GetBytes(inicioDaParte));

            byte[] bloco = new byte[TamanhoDoBlocoEmBytes];
            byte[] buffer = new byte[TamanhoDoBufferDeLeitura];
            Task<int> leituraDoServidor = rede.ReadAsync(buffer, 0, buffer.Length);
            bool escritaFalhou = false;

            while (cronometro.Elapsed < limite && !leituraDoServidor.IsCompleted)
            {
                try
                {
                    await rede.WriteAsync(bloco);
                }
                catch (IOException)
                {
                    escritaFalhou = true;
                    break;
                }

                await Task.Delay(IntervaloDoEnvioLentoMs);
            }

            if (escritaFalhou && !leituraDoServidor.IsCompleted)
            {
                await Task.WhenAny(leituraDoServidor, Task.Delay(MargemDeFechamentoMs));
            }

            if (!leituraDoServidor.IsCompleted)
            {
                return new ResultadoDoEnvio(false, 0, cronometro.ElapsedMilliseconds);
            }

            int bytes;

            try
            {
                bytes = await leituraDoServidor;
            }
            catch (IOException)
            {
                // Leitura que termina com IOException conta como zero bytes. Uma resposta 500 seguida de reset tambem passa aqui;
                // quem a pega e a conferencia do log (Assert.Empty dos erros), logo abaixo.
                bytes = 0;
            }

            return new ResultadoDoEnvio(true, bytes, cronometro.ElapsedMilliseconds);
        }

        [Fact]
        public async Task LerCnh_EnvioQueNaoTermina_CortaNoTempoSemNenhumByteDeRespostaESemErroNoLog()
        {
            using LeituraCnhTempoKestrelWebFactory fabrica = new LeituraCnhTempoKestrelWebFactory(TempoMaximoDeUmSegundo);
            fabrica.StartServer();
            using HttpClient cliente = fabrica.CreateClient();

            // (i) corte sem nenhum byte de resposta: nem 400, nem 500, nem a linha "HTTP/1.1".
            ResultadoDoEnvio corte = await EnviarLentoAteOServidorFecharAsync(cliente.BaseAddress!, TimeSpan.FromMilliseconds(TempoMaximoEmMilissegundos + TempoMaximoDoCorteMs));
            Assert.True(corte.Fechou);
            Assert.Equal(0, corte.BytesDeResposta);

            // (ii) no tempo certo: nao antes do tempo maximo configurado, e nao muito depois (janela folgada para maquina carregada).
            Assert.InRange(corte.Milissegundos, (long)TempoMaximoEmMilissegundos, (long)TempoMaximoDoCorteMs);

            // Pre-condicao de (iv) e (v): a requisicao cortada terminou no servidor (condicao, sem espera fixa).
            Task terminou = await Task.WhenAny(fabrica.Fim.Terminou, Task.Delay(TempoDeEsperaDoFimMs));
            Assert.Same(fabrica.Fim.Terminou, terminou);

            // (iv) a vaga volta: uma leitura seguinte do mesmo IP passa.
            HttpStatusCode status = HttpStatusCode.TooManyRequests;
            for (int i = 0; i < TentativasDaLeituraSeguinte && status != HttpStatusCode.OK; i++)
            {
                using MultipartFormDataContent formulario = FormularioJpegValido();
                using HttpResponseMessage resposta = await cliente.PostAsync(Rota, formulario);
                status = resposta.StatusCode;

                if (status != HttpStatusCode.OK)
                {
                    await Task.Delay(IntervaloDasTentativasMs);
                }
            }
            Assert.Equal(HttpStatusCode.OK, status);

            // (v) nenhum ERRO no log; a contagem do estouro aparece como informacao (S5c).
            Assert.Empty(fabrica.Log.Erros);
            string estouro = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogLeituraCnhEstouroTempo, 1);
            Assert.Contains(fabrica.Log.Entries, (string entrada) => entrada.Contains(estouro, StringComparison.Ordinal));
        }

        [Fact]
        public async Task LerCnh_MesmoEnvioComTempoMaiorQueJanela_NaoEhCortado()
        {
            using LeituraCnhTempoKestrelWebFactory fabrica = new LeituraCnhTempoKestrelWebFactory(TempoMaximoDeTrintaSegundos);
            fabrica.StartServer();
            using HttpClient cliente = fabrica.CreateClient();

            // (iii) com tempo maximo de 30 s, o mesmo envio nao e cortado na janela em que o de 1 s foi: a causa e o teto.
            ResultadoDoEnvio semCorte = await EnviarLentoAteOServidorFecharAsync(cliente.BaseAddress!, TimeSpan.FromMilliseconds(JanelaDeEnvioSemCorteMs));
            Assert.False(semCorte.Fechou);
            Assert.Equal(0, semCorte.BytesDeResposta);
        }
    }
}
