using AutoVia.Api.Extensions;
using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Helpers;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Connections;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.Routing;
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Threading;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Filtro da leitura da CNH (E2, E7, S5a, S5b e S5c, 30/11/2026). Cobre: o Abort que lanca (log, vaga volta); a recusa
    /// agregada sem IP; a excecao marcada como tratada so no estouro, so para a excecao do corte e so quando o Abort deu certo;
    /// e a contagem agregada dos estouros. O HttpContext usa um IHttpRequestLifetimeFeature cujo Abort e de teste.
    /// </summary>
    public sealed class TetoLeituraCnhFilterTests
    {
        private const string MensagemDeAbortFalha = "Abort falhou de proposito no teste";
        private const string MensagemDaExcecaoDeNegocio = "falha que nao e do corte";
        private const string IpDeTeste = "10.0.0.1";
        private const int TempoDeEsperaDoLogMs = 5000;
        private const int IntervaloDaEsperaDoLogMs = 10;
        private const int TempoMaximoDoTesteMs = 50;
        private const int TempoMaximoLongoDoTesteSegundos = 30;
        private const int LimitePorJanelaDoTeste = 60;
        private const int SimultaneasDoTeste = 4;

        /// <summary>
        /// Ciclo de vida da requisicao com um token DE VERDADE: o Abort executa a acao informada e, em seguida, cancela o
        /// RequestAborted (como o Kestrel faz). Assim, o cancelamento com o token da requisicao e real nos testes.
        /// </summary>
        private sealed class CicloDeVidaDeTeste : IHttpRequestLifetimeFeature
        {
            private readonly Action _aoAbortar;
            private readonly CancellationTokenSource _origem = new CancellationTokenSource();

            public CicloDeVidaDeTeste(Action aoAbortar)
            {
                _aoAbortar = aoAbortar;
                RequestAborted = _origem.Token;
            }

            public CancellationToken RequestAborted { get; set; }

            public void Abort()
            {
                _aoAbortar();
                _origem.Cancel();
            }
        }

        private static TetoLeituraCnhFilter CriarFiltro(TetoLeituraCnh teto, FakeLogService log)
        {
            RegistroRecusasLimiteLeitura registro = new RegistroRecusasLimiteLeitura(log, new FakeTimeProvider(DateTimeOffset.UtcNow));

            return new TetoLeituraCnhFilter(teto, log, registro);
        }

        private static TetoLeituraCnh CriarTeto(TimeSpan tempoMaximo)
        {
            return new TetoLeituraCnh(LimitePorJanelaDoTeste, SimultaneasDoTeste, TimeSpan.FromMinutes(1), tempoMaximo);
        }

        /// <summary>HttpContext com o IP de teste e um Abort que executa a acao informada.</summary>
        private static DefaultHttpContext CriarHttpContext(Action aoAbortar)
        {
            DefaultHttpContext httpContext = new DefaultHttpContext();
            httpContext.Features.Set<IHttpRequestLifetimeFeature>(new CicloDeVidaDeTeste(aoAbortar));
            httpContext.Connection.RemoteIpAddress = IPAddress.Parse(IpDeTeste);

            return httpContext;
        }

        /// <summary>Contexto do recurso (sem filtros de verdade) para o HttpContext informado.</summary>
        private static ResourceExecutingContext CriarExecutando(HttpContext httpContext, out ActionContext acao, out List<IFilterMetadata> filtros)
        {
            acao = new ActionContext(httpContext, new RouteData(), new ActionDescriptor());
            filtros = new List<IFilterMetadata>();

            return new ResourceExecutingContext(acao, filtros, new List<IValueProviderFactory>());
        }

        /// <summary>
        /// E7 (30/11/2026): recusa do teto (sem vaga do total) cai no registro agregado da CNH, com a contagem e sem o IP. A
        /// recusa continua sendo LimiteExcedidoException e a acao nao roda.
        /// </summary>
        [Fact]
        public async Task OnResourceExecutionAsync_RecusaDoTeto_RegistraAgregadoSemIpESemExecutarAAcao()
        {
            FakeLogService log = new FakeLogService();
            using TetoLeituraCnh teto = CriarTeto(TimeSpan.FromSeconds(TempoMaximoLongoDoTesteSegundos));
            for (int i = 0; i < SimultaneasDoTeste; i++)
            {
                Assert.True(teto.TentarOcupar());
            }
            TetoLeituraCnhFilter filtro = CriarFiltro(teto, log);
            ResourceExecutingContext executando = CriarExecutando(CriarHttpContext(() => { }), out ActionContext acao, out List<IFilterMetadata> filtros);
            bool executou = false;
            ResourceExecutionDelegate proximo = () =>
            {
                executou = true;
                return Task.FromResult(new ResourceExecutedContext(acao, filtros));
            };

            await Assert.ThrowsAsync<LimiteExcedidoException>(() => filtro.OnResourceExecutionAsync(executando, proximo));

            Assert.False(executou);
            string esperado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogLeituraCnhRecusaLimite, 1);
            string registro = Assert.Single(log.Erros);
            Assert.Contains(esperado, registro, StringComparison.Ordinal);
            Assert.DoesNotContain(IpDeTeste, registro, StringComparison.Ordinal);
        }

        /// <summary>E2 (30/11/2026): o Abort que lanca, na thread do temporizador, vira log e nao derruba nada; a vaga volta.</summary>
        [Fact]
        public async Task OnResourceExecutionAsync_AbortLancaComTempoEstourado_LogaEDevolveAsVagasSemDerrubar()
        {
            FakeLogService log = new FakeLogService();
            using TetoLeituraCnh teto = CriarTeto(TimeSpan.FromMilliseconds(TempoMaximoDoTesteMs));
            TetoLeituraCnhFilter filtro = CriarFiltro(teto, log);
            TaskCompletionSource<bool> segurar = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            DefaultHttpContext httpContext = CriarHttpContext(() => throw new InvalidOperationException(MensagemDeAbortFalha));
            ResourceExecutingContext executando = CriarExecutando(httpContext, out ActionContext acao, out List<IFilterMetadata> filtros);
            ResourceExecutionDelegate proximo = async () =>
            {
                await EsperaComLimite.AguardarAsync(segurar.Task);

                return new ResourceExecutedContext(acao, filtros);
            };

            Task tarefa = filtro.OnResourceExecutionAsync(executando, proximo);
            await EsperarAteAsync(() => log.Erros.Count > 0);
            segurar.SetResult(true);

            await tarefa;

            Assert.Contains(log.Erros, (string erro) => erro.Contains(ConstantsMessage.ErroDocumentoAbortarLeituraCnh, StringComparison.Ordinal));
            for (int i = 0; i < SimultaneasDoTeste; i++)
            {
                Assert.True(teto.TentarOcupar());
            }
            Assert.False(teto.TentarOcupar());
        }

        /// <summary>
        /// S5b (1): estouro com a excecao de cancelamento guardada pelo MVC no ResourceExecutedContext: fica marcada como tratada,
        /// e o estouro entra na contagem agregada (S5c), como informacao (nao como erro).
        /// </summary>
        [Fact]
        public async Task OnResourceExecutionAsync_EstouroComExcecaoDeCancelamento_FicaTratadaEContaOEstouro()
        {
            FakeLogService log = new FakeLogService();
            using TetoLeituraCnh teto = CriarTeto(TimeSpan.FromMilliseconds(TempoMaximoDoTesteMs));
            TetoLeituraCnhFilter filtro = CriarFiltro(teto, log);
            TaskCompletionSource<bool> segurar = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            DefaultHttpContext httpContext = CriarHttpContext(() => segurar.TrySetResult(true));
            ResourceExecutingContext executando = CriarExecutando(httpContext, out ActionContext acao, out List<IFilterMetadata> filtros);
            ResourceExecutedContext? executado = null;
            ResourceExecutionDelegate proximo = async () =>
            {
                await EsperaComLimite.AguardarAsync(segurar.Task);
                executado = new ResourceExecutedContext(acao, filtros) { Exception = new TaskCanceledException("Cancelado pelo teste", null, httpContext.RequestAborted) };

                return executado;
            };

            await filtro.OnResourceExecutionAsync(executando, proximo);

            Assert.NotNull(executado);
            Assert.True(executado!.ExceptionHandled);
            string esperado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogLeituraCnhEstouroTempo, 1);
            Assert.Contains(log.Entries, (string entrada) => entrada.Contains(esperado, StringComparison.Ordinal));
            Assert.Empty(log.Erros);
        }

        /// <summary>
        /// Estouro com IOException simples guardada pelo MVC: nao fica tratada (IOException sem ConnectionAbortedException na cadeia
        /// nao e do corte). O estouro continua contado.
        /// </summary>
        [Fact]
        public async Task OnResourceExecutionAsync_EstouroComIOExceptionSimples_NaoFicaTratada()
        {
            FakeLogService log = new FakeLogService();
            using TetoLeituraCnh teto = CriarTeto(TimeSpan.FromMilliseconds(TempoMaximoDoTesteMs));
            TetoLeituraCnhFilter filtro = CriarFiltro(teto, log);
            TaskCompletionSource<bool> segurar = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            DefaultHttpContext httpContext = CriarHttpContext(() => segurar.TrySetResult(true));
            ResourceExecutingContext executando = CriarExecutando(httpContext, out ActionContext acao, out List<IFilterMetadata> filtros);
            ResourceExecutedContext? executado = null;
            ResourceExecutionDelegate proximo = async () =>
            {
                await EsperaComLimite.AguardarAsync(segurar.Task);
                executado = new ResourceExecutedContext(acao, filtros) { Exception = new IOException(MensagemDaExcecaoDeNegocio) };

                return executado;
            };

            await filtro.OnResourceExecutionAsync(executando, proximo);

            Assert.NotNull(executado);
            Assert.False(executado!.ExceptionHandled);
            Assert.NotNull(executado.Exception);
            string esperado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogLeituraCnhEstouroTempo, 1);
            Assert.Contains(log.Entries, (string entrada) => entrada.Contains(esperado, StringComparison.Ordinal));
        }

        /// <summary>
        /// Estouro com OperationCanceledException de OUTRO token (cancelado, mas nao o da requisicao): nao fica tratada.
        /// </summary>
        [Fact]
        public async Task OnResourceExecutionAsync_EstouroComCancelamentoDeOutroToken_NaoFicaTratada()
        {
            FakeLogService log = new FakeLogService();
            using TetoLeituraCnh teto = CriarTeto(TimeSpan.FromMilliseconds(TempoMaximoDoTesteMs));
            TetoLeituraCnhFilter filtro = CriarFiltro(teto, log);
            TaskCompletionSource<bool> segurar = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            DefaultHttpContext httpContext = CriarHttpContext(() => segurar.TrySetResult(true));
            ResourceExecutingContext executando = CriarExecutando(httpContext, out ActionContext acao, out List<IFilterMetadata> filtros);
            ResourceExecutedContext? executado = null;
            ResourceExecutionDelegate proximo = async () =>
            {
                await EsperaComLimite.AguardarAsync(segurar.Task);
                CancellationTokenSource outraOrigem = new CancellationTokenSource();
                outraOrigem.Cancel();
                executado = new ResourceExecutedContext(acao, filtros) { Exception = new OperationCanceledException(outraOrigem.Token) };

                return executado;
            };

            await filtro.OnResourceExecutionAsync(executando, proximo);

            Assert.NotNull(executado);
            Assert.False(executado!.ExceptionHandled);
            Assert.NotNull(executado.Exception);
        }

        /// <summary>S5b (2): excecao SEM estouro (a leitura terminou dentro do tempo) nao fica tratada: segue o caminho normal.</summary>
        [Fact]
        public async Task OnResourceExecutionAsync_ExcecaoSemEstouro_NaoFicaTratada()
        {
            FakeLogService log = new FakeLogService();
            using TetoLeituraCnh teto = CriarTeto(TimeSpan.FromSeconds(TempoMaximoLongoDoTesteSegundos));
            TetoLeituraCnhFilter filtro = CriarFiltro(teto, log);
            ResourceExecutingContext executando = CriarExecutando(CriarHttpContext(() => { }), out ActionContext acao, out List<IFilterMetadata> filtros);
            ResourceExecutedContext executado = new ResourceExecutedContext(acao, filtros) { Exception = new TaskCanceledException() };

            await filtro.OnResourceExecutionAsync(executando, () => Task.FromResult(executado));

            Assert.False(executado.ExceptionHandled);
            Assert.NotNull(executado.Exception);
        }

        /// <summary>S5b (3): estouro com excecao que NAO e do corte nao fica tratada: segue o caminho normal (e o log do middleware).</summary>
        [Fact]
        public async Task OnResourceExecutionAsync_EstouroComExcecaoDeNegocio_NaoFicaTratada()
        {
            FakeLogService log = new FakeLogService();
            using TetoLeituraCnh teto = CriarTeto(TimeSpan.FromMilliseconds(TempoMaximoDoTesteMs));
            TetoLeituraCnhFilter filtro = CriarFiltro(teto, log);
            TaskCompletionSource<bool> segurar = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            DefaultHttpContext httpContext = CriarHttpContext(() => segurar.TrySetResult(true));
            ResourceExecutingContext executando = CriarExecutando(httpContext, out ActionContext acao, out List<IFilterMetadata> filtros);
            ResourceExecutedContext? executado = null;
            ResourceExecutionDelegate proximo = async () =>
            {
                await EsperaComLimite.AguardarAsync(segurar.Task);
                executado = new ResourceExecutedContext(acao, filtros) { Exception = new InvalidOperationException(MensagemDaExcecaoDeNegocio) };

                return executado;
            };

            await filtro.OnResourceExecutionAsync(executando, proximo);

            Assert.NotNull(executado);
            Assert.False(executado!.ExceptionHandled);
            Assert.NotNull(executado.Exception);
        }

        /// <summary>
        /// Se o Abort falha, a conexao nao caiu e a excecao NAO fica tratada, mesmo sendo uma excecao do corte (cadeia com
        /// ConnectionAbortedException, que ExcecaoDoCorteCnh.Eh aceita sem depender do token). Assim, o unico motivo para ela
        /// nao ficar tratada e o Abort ter falhado. A excecao continua no contexto e o erro do Abort vai para o log.
        /// </summary>
        [Fact]
        public async Task OnResourceExecutionAsync_AbortFalhaComExcecaoDoCorte_NaoFicaTratada()
        {
            FakeLogService log = new FakeLogService();
            using TetoLeituraCnh teto = CriarTeto(TimeSpan.FromMilliseconds(TempoMaximoDoTesteMs));
            TetoLeituraCnhFilter filtro = CriarFiltro(teto, log);
            TaskCompletionSource<bool> segurar = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            DefaultHttpContext httpContext = CriarHttpContext(() =>
            {
                segurar.TrySetResult(true);

                throw new InvalidOperationException(MensagemDeAbortFalha);
            });
            ResourceExecutingContext executando = CriarExecutando(httpContext, out ActionContext acao, out List<IFilterMetadata> filtros);
            ResourceExecutedContext? executado = null;
            Exception excecaoDoCorte = new TaskCanceledException("The request was aborted", new ConnectionAbortedException("The connection was aborted by the application"));
            ResourceExecutionDelegate proximo = async () =>
            {
                await EsperaComLimite.AguardarAsync(segurar.Task);
                executado = new ResourceExecutedContext(acao, filtros) { Exception = excecaoDoCorte };

                return executado;
            };

            await filtro.OnResourceExecutionAsync(executando, proximo);

            Assert.True(ExcecaoDoCorteCnh.Eh(excecaoDoCorte, CancellationToken.None));
            Assert.NotNull(executado);
            Assert.False(executado!.ExceptionHandled);
            Assert.Same(excecaoDoCorte, executado.Exception);
            Assert.Contains(log.Erros, (string erro) => erro.Contains(ConstantsMessage.ErroDocumentoAbortarLeituraCnh, StringComparison.Ordinal));
        }

        /// <summary>Espera, com limite, uma condicao sobre o log (sem Thread.Sleep fixo).</summary>
        private static async Task EsperarAteAsync(Func<bool> condicao)
        {
            Stopwatch cronometro = Stopwatch.StartNew();
            while (!condicao() && cronometro.ElapsedMilliseconds < TempoDeEsperaDoLogMs)
            {
                await Task.Delay(IntervaloDaEsperaDoLogMs);
            }
        }
    }
}
