using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.Routing;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Testes unitarios do RecusarGravacaoDaPlataformaFilter: a equipe so le (GET, HEAD, OPTIONS passam) e tem a gravacao
    /// recusada com 403 e registro quando a acao nao e anonima nem marcada; quem nao e da equipe segue como hoje; acao
    /// anonima e acao marcada passam mesmo para a equipe.
    /// </summary>
    public class RecusarGravacaoDaPlataformaFilterTests
    {
        private const int IdOperadora = 5;

        [Theory]
        [InlineData("GET")]
        [InlineData("HEAD")]
        [InlineData("OPTIONS")]
        public async Task Equipe_Leitura_Passa(string metodo)
        {
            FakeLogService log = new FakeLogService();
            RecusarGravacaoDaPlataformaFilter filtro = new RecusarGravacaoDaPlataformaFilter(ContextoDaEquipe(), log);
            ActionContext acao = CriarAcao(metodo, new List<object>());
            ProximoDeTeste proximo = new ProximoDeTeste(acao);

            await filtro.OnResourceExecutionAsync(CriarRecurso(acao), proximo.Delegate);

            Assert.True(proximo.Chamado);
        }

        [Fact]
        public async Task Equipe_PostSemMarca_RecusaCom403ERegistra()
        {
            FakeLogService log = new FakeLogService();
            RecusarGravacaoDaPlataformaFilter filtro = new RecusarGravacaoDaPlataformaFilter(ContextoDaEquipe(), log);
            ActionContext acao = CriarAcao("POST", new List<object>());
            ProximoDeTeste proximo = new ProximoDeTeste(acao);

            AcessoNegadoException excecao = await Assert.ThrowsAsync<AcessoNegadoException>(() => filtro.OnResourceExecutionAsync(CriarRecurso(acao), proximo.Delegate));

            Assert.Equal(ConstantsMessage.ErroEquipePlataformaSomenteConsulta, excecao.Message);
            Assert.False(proximo.Chamado);
            Assert.Contains(log.Entries, entrada => entrada.Contains("POST", System.StringComparison.Ordinal));
        }

        [Fact]
        public async Task NaoEquipe_Post_Passa()
        {
            RecusarGravacaoDaPlataformaFilter filtro = new RecusarGravacaoDaPlataformaFilter(ContextoDeLocadora(), new FakeLogService());
            ActionContext acao = CriarAcao("POST", new List<object>());
            ProximoDeTeste proximo = new ProximoDeTeste(acao);

            await filtro.OnResourceExecutionAsync(CriarRecurso(acao), proximo.Delegate);

            Assert.True(proximo.Chamado);
        }

        [Fact]
        public async Task Equipe_PostAnonimo_Passa()
        {
            RecusarGravacaoDaPlataformaFilter filtro = new RecusarGravacaoDaPlataformaFilter(ContextoDaEquipe(), new FakeLogService());
            ActionContext acao = CriarAcao("POST", new List<object> { new AllowAnonymousAttribute() });
            ProximoDeTeste proximo = new ProximoDeTeste(acao);

            await filtro.OnResourceExecutionAsync(CriarRecurso(acao), proximo.Delegate);

            Assert.True(proximo.Chamado);
        }

        [Fact]
        public async Task Equipe_PostMarcado_Passa()
        {
            RecusarGravacaoDaPlataformaFilter filtro = new RecusarGravacaoDaPlataformaFilter(ContextoDaEquipe(), new FakeLogService());
            ActionContext acao = CriarAcao("POST", new List<object> { new PermiteGravacaoDaPlataformaAttribute() });
            ProximoDeTeste proximo = new ProximoDeTeste(acao);

            await filtro.OnResourceExecutionAsync(CriarRecurso(acao), proximo.Delegate);

            Assert.True(proximo.Chamado);
        }

        /// <summary>Contexto da equipe da plataforma: operadora e tipo AUTOVIA (EquipeSuporteAutovia verdadeiro).</summary>
        private static IContextoEmpresa ContextoDaEquipe()
        {
            return ContextoEmpresaDeTeste.Criar(IdOperadora, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);
        }

        /// <summary>Contexto de quem nao e da equipe: funcionario LOCADORA, mesmo na operadora.</summary>
        private static IContextoEmpresa ContextoDeLocadora()
        {
            return ContextoEmpresaDeTeste.Criar(IdOperadora, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.LOCADORA);
        }

        private static ActionContext CriarAcao(string metodo, List<object> metadados)
        {
            DefaultHttpContext http = new DefaultHttpContext();
            http.Request.Method = metodo;
            http.Request.Path = "/api/teste-recusa";

            ActionDescriptor descritor = new ActionDescriptor
            {
                EndpointMetadata = metadados
            };

            return new ActionContext(http, new RouteData(), descritor);
        }

        private static ResourceExecutingContext CriarRecurso(ActionContext acao)
        {
            return new ResourceExecutingContext(acao, new List<IFilterMetadata>(), new List<IValueProviderFactory>());
        }

        /// <summary>Proximo passo do pipeline de recurso: marca se foi chamado e devolve o contexto executado.</summary>
        private sealed class ProximoDeTeste
        {
            public ProximoDeTeste(ActionContext acao)
            {
                Delegate = () =>
                {
                    Chamado = true;

                    return Task.FromResult(new ResourceExecutedContext(acao, new List<IFilterMetadata>()));
                };
            }

            public bool Chamado { get; private set; }

            public ResourceExecutionDelegate Delegate { get; }
        }
    }
}
