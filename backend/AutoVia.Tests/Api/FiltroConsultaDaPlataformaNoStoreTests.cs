using AutoVia.Api.Extensions;
using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.Routing;
using Microsoft.Net.Http.Headers;
using System;
using System.Collections.Generic;
using System.IO;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// No-store da equipe tambem nas respostas de erro (P1, 04/12/2026). O DefaultHttpContext nao dispara os callbacks de OnStarting,
    /// por isso o teste usa um IHttpResponseFeature que guarda os callbacks e os dispara depois de limpar os cabecalhos, como o
    /// Clear() do escritor de erro. Prova: a equipe registra o callback, o callback roda depois da limpeza e o no-store volta;
    /// quem nao e da equipe nao ganha callback nem no-store.
    /// </summary>
    public sealed class FiltroConsultaDaPlataformaNoStoreTests
    {
        private const int IdEmpresaDeTeste = 1;
        private const int IdFuncionarioDeTeste = 2;
        private const int Folgado = 1000;

        /// <summary>Resposta falsa: guarda os callbacks de OnStarting e os dispara em ordem, como o servidor faz ao enviar os cabecalhos.</summary>
        private sealed class RespostaDeTesteComCallbacks : IHttpResponseFeature
        {
            private readonly List<KeyValuePair<Func<object, Task>, object>> _onStarting = new List<KeyValuePair<Func<object, Task>, object>>();

            public int StatusCode { get; set; } = StatusCodes.Status200OK;

            public string? ReasonPhrase { get; set; }

            public IHeaderDictionary Headers { get; set; } = new HeaderDictionary();

            public Stream Body { get; set; } = new MemoryStream();

            public bool HasStarted { get; private set; }

            public int QuantidadeDeCallbacks
            {
                get
                {
                    return _onStarting.Count;
                }
            }

            public void OnStarting(Func<object, Task> callback, object state)
            {
                _onStarting.Add(new KeyValuePair<Func<object, Task>, object>(callback, state));
            }

            public void OnCompleted(Func<object, Task> callback, object state)
            {
            }

            /// <summary>Dispara os callbacks registrados, como o servidor faz quando a resposta comeca a sair.</summary>
            public async Task DispararOnStarting()
            {
                HasStarted = true;

                foreach (KeyValuePair<Func<object, Task>, object> registro in _onStarting)
                {
                    await registro.Key(registro.Value);
                }
            }
        }

        /// <summary>Contexto de empresa de teste: so a equipe muda entre os cenarios.</summary>
        private sealed class ContextoDeTesteNoStore : IContextoEmpresa
        {
            public ContextoDeTesteNoStore(bool equipe)
            {
                EquipeSuporteAutovia = equipe;
            }

            public int IdEmpresa { get; } = IdEmpresaDeTeste;

            public int IdFuncionario { get; } = IdFuncionarioDeTeste;

            public int IdCliente { get; } = 0;

            public CargoFuncionario? Cargo { get; } = null;

            public bool EmpresaOperadora { get; } = true;

            public bool PodeVerValores { get; } = false;

            public bool EquipeSuporteAutovia { get; }

            public bool VisaoPlataforma { get; } = false;

            public int? IdLocadoraConsulta { get; } = null;

            public void Definir(int idEmpresa, int idFuncionario, CargoFuncionario cargo, bool empresaOperadora, TipoFuncionario tipo = TipoFuncionario.LOCADORA)
            {
            }

            public void DefinirCliente(int idCliente)
            {
            }

            public void DefinirVisaoPlataforma(int? idLocadora)
            {
            }

            public bool PodeLerEmpresa(int idEmpresaDoRegistro)
            {
                return idEmpresaDoRegistro == IdEmpresa;
            }
        }

        /// <summary>Executa o OnResourceExecutionAsync do filtro para o contexto de empresa informado e devolve a resposta falsa.</summary>
        private static async Task<RespostaDeTesteComCallbacks> ExecutarRecurso(bool equipe)
        {
            RespostaDeTesteComCallbacks resposta = new RespostaDeTesteComCallbacks();
            FeatureCollection features = new FeatureCollection();
            features.Set<IHttpResponseFeature>(resposta);
            DefaultHttpContext httpContext = new DefaultHttpContext(features);

            ActionContext acao = new ActionContext(httpContext, new RouteData(), new ActionDescriptor());
            List<IFilterMetadata> filtros = new List<IFilterMetadata>();
            ResourceExecutingContext executando = new ResourceExecutingContext(acao, filtros, new List<IValueProviderFactory>());
            ResourceExecutedContext executado = new ResourceExecutedContext(acao, filtros);

            using TetoConsultaPadrao teto = new TetoConsultaPadrao(Folgado, Folgado, Folgado, Folgado);
            FiltroConsultaDaPlataformaFilter filtro = new FiltroConsultaDaPlataformaFilter(teto, new ContextoDeTesteNoStore(equipe), new FakeLogService());

            await filtro.OnResourceExecutionAsync(executando, () => Task.FromResult(executado));

            return resposta;
        }

        /// <summary>
        /// Equipe: o filtro registra o callback; a limpeza dos cabecalhos (como o Clear() do escritor de erro) apaga o no-store;
        /// o callback roda e o no-store volta. Assim, um 404, 429, 400 ou 500 da equipe sai com no-store.
        /// </summary>
        [Fact]
        public async Task OnResourceExecutionAsync_Equipe_RegistraCallbackERestauraNoStoreAposALimpeza()
        {
            RespostaDeTesteComCallbacks resposta = await ExecutarRecurso(true);

            Assert.Equal(1, resposta.QuantidadeDeCallbacks);
            Assert.Equal(ConstantsValues.CacheControlSemArmazenamento, resposta.Headers[HeaderNames.CacheControl].ToString());

            resposta.Headers.Clear();

            Assert.False(resposta.Headers.ContainsKey(HeaderNames.CacheControl));

            await resposta.DispararOnStarting();

            Assert.Equal(ConstantsValues.CacheControlSemArmazenamento, resposta.Headers[HeaderNames.CacheControl].ToString());
        }

        /// <summary>Contexto de recurso com a resposta falsa informada (a mesma acao e o mesmo filtro de todas as chamadas do teste).</summary>
        private static ResourceExecutingContext CriarExecutando(RespostaDeTesteComCallbacks resposta)
        {
            FeatureCollection features = new FeatureCollection();
            features.Set<IHttpResponseFeature>(resposta);
            DefaultHttpContext httpContext = new DefaultHttpContext(features);

            ActionContext acao = new ActionContext(httpContext, new RouteData(), new ActionDescriptor());

            return new ResourceExecutingContext(acao, new List<IFilterMetadata>(), new List<IValueProviderFactory>());
        }

        /// <summary>Contexto executado correspondente ao recurso informado, devolvido pelo proximo passo do pipeline.</summary>
        private static ResourceExecutedContext CriarExecutado(ResourceExecutingContext executando)
        {
            return new ResourceExecutedContext(executando, executando.Filters);
        }

        /// <summary>
        /// Teto de 1: a 1a chamada da equipe passa; a 2a e recusada (LimiteExcedidoException), mas a resposta recusada ja tem o
        /// callback registrado. Depois da limpeza dos cabecalhos e do disparo, o no-store volta.
        /// </summary>
        [Fact]
        public async Task OnResourceExecutionAsync_EquipeRecusadaPelaCota_TemNoStoreAposALimpeza()
        {
            using TetoConsultaPadrao teto = new TetoConsultaPadrao(1, 1, 1, 1);
            FiltroConsultaDaPlataformaFilter filtro = new FiltroConsultaDaPlataformaFilter(teto, new ContextoDeTesteNoStore(true), new FakeLogService());

            RespostaDeTesteComCallbacks primeira = new RespostaDeTesteComCallbacks();
            ResourceExecutingContext executandoPrimeira = CriarExecutando(primeira);
            await filtro.OnResourceExecutionAsync(executandoPrimeira, () => Task.FromResult(CriarExecutado(executandoPrimeira)));

            RespostaDeTesteComCallbacks segunda = new RespostaDeTesteComCallbacks();
            ResourceExecutingContext executandoSegunda = CriarExecutando(segunda);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => filtro.OnResourceExecutionAsync(executandoSegunda, () => Task.FromResult(CriarExecutado(executandoSegunda))));

            Assert.Equal(1, segunda.QuantidadeDeCallbacks);

            segunda.Headers.Clear();
            Assert.False(segunda.Headers.ContainsKey(HeaderNames.CacheControl));

            await segunda.DispararOnStarting();

            Assert.Equal(ConstantsValues.CacheControlSemArmazenamento, segunda.Headers[HeaderNames.CacheControl].ToString());
        }

        /// <summary>Quem nao e da equipe: nenhum callback e nenhum no-store, como antes.</summary>
        [Fact]
        public async Task OnResourceExecutionAsync_ForaDaEquipe_NaoRegistraCallbackENemNoStore()
        {
            RespostaDeTesteComCallbacks resposta = await ExecutarRecurso(false);

            Assert.Equal(0, resposta.QuantidadeDeCallbacks);
            Assert.False(resposta.Headers.ContainsKey(HeaderNames.CacheControl));
        }
    }
}
