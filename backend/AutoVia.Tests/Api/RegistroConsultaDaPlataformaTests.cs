using AutoVia.Api.Extensions;
using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.Routing;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Registros da consulta da plataforma (B-ajustes 7). Cada teste confere que a entrada gravada e EXATAMENTE o texto montado com
    /// string.Format sobre a constante do registro, com os valores esperados, e que so uma entrada desse registro foi gravada.
    /// Assim o registro so leva ids, a rota (controller e acao, ou metodo e caminho) e os numeros, nunca dado pessoal.
    /// Registros cobertos: LogConsultaPlataformaLeitura (leitura da equipe, Y1 e Y2), LogFiltroLocadoraRecusado (Y3) e
    /// LogGravacaoEquipeRecusada (Y4).
    /// </summary>
    public class RegistroConsultaDaPlataformaTests
    {
        /// <summary>Empresa da equipe da plataforma nos testes. Diferente do id do funcionario (1), para a prova contrária trocar um pelo outro aparecer.</summary>
        private const int IdEmpresaEquipeDeTeste = 5;

        /// <summary>Empresa de quem nao e da equipe nos testes (locadora comum). Diferente do id do funcionario (1), para a prova contrária trocar um pelo outro aparecer.</summary>
        private const int IdEmpresaLocadoraDeTeste = 7;

        /// <summary>Locadora escolhida pela equipe e pedida por quem nao e da equipe.</summary>
        private const int IdLocadoraDeTeste = 3;

        /// <summary>Quantidade de itens que a acao devolve na leitura da equipe.</summary>
        private const int ItensDeTeste = 2;

        /// <summary>Nome do controller nos valores de rota (texto que vira a primeira parte da rota no registro).</summary>
        private const string ControllerDeTeste = "Veiculo";

        /// <summary>Nome da acao nos valores de rota (texto que vira a segunda parte da rota no registro).</summary>
        private const string AcaoDeTeste = "Listar";

        /// <summary>Separador entre controller e acao no nome fixo da rota do registro.</summary>
        private const string SeparadorDaRotaDeTeste = ".";

        /// <summary>Nome fixo da rota esperado no registro: controller e acao.</summary>
        private const string RotaDeTeste = ControllerDeTeste + SeparadorDaRotaDeTeste + AcaoDeTeste;

        /// <summary>Caminho da requisicao de gravacao recusada.</summary>
        private const string CaminhoDeTeste = "/api/teste-recusa";

        /// <summary>Limite folgado da cota de consulta, para que a cota nao interfira nos testes de registro.</summary>
        private const int Folgado = 1000;

        [Fact]
        public async Task Y1_EquipeComLocadora_GravaUmaLeituraComIdsRotaELocadoraENumeroDeItens()
        {
            FakeLogService log = new FakeLogService();
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(IdEmpresaEquipeDeTeste, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);
            Dictionary<string, object?> argumentos = new Dictionary<string, object?> { [ConstantsValues.NomeParametroIdLocadora] = IdLocadoraDeTeste };
            ActionExecutingContext executando = CriarExecutando(argumentos);
            List<int> itens = Enumerable.Repeat(0, ItensDeTeste).ToList();

            using TetoConsultaPadrao teto = new TetoConsultaPadrao(Folgado, Folgado, Folgado, Folgado);
            FiltroConsultaDaPlataformaFilter filtro = new FiltroConsultaDaPlataformaFilter(teto, contexto, log);

            await filtro.OnActionExecutionAsync(executando, ProximoQueDevolve(executando, itens));

            string esperado = string.Format(
                ConstantsMessage.LogConsultaPlataformaLeitura,
                ContextoEmpresaDeTeste.IdFuncionarioPadrao,
                RotaDeTeste,
                IdLocadoraDeTeste.ToString(CultureInfo.InvariantCulture),
                ItensDeTeste.ToString(CultureInfo.InvariantCulture));

            List<string> entradas = log.Snapshot();
            Assert.Single(entradas);
            Assert.Equal(esperado, entradas[0]);
        }

        [Fact]
        public async Task Y2_EquipeSemLocadora_GravaUmaLeituraComTodasAsLocadorasENumeroDeItens()
        {
            FakeLogService log = new FakeLogService();
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(IdEmpresaEquipeDeTeste, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);
            Dictionary<string, object?> argumentos = new Dictionary<string, object?>();
            ActionExecutingContext executando = CriarExecutando(argumentos);
            List<int> itens = Enumerable.Repeat(0, ItensDeTeste).ToList();

            using TetoConsultaPadrao teto = new TetoConsultaPadrao(Folgado, Folgado, Folgado, Folgado);
            FiltroConsultaDaPlataformaFilter filtro = new FiltroConsultaDaPlataformaFilter(teto, contexto, log);

            await filtro.OnActionExecutionAsync(executando, ProximoQueDevolve(executando, itens));

            string esperado = string.Format(
                ConstantsMessage.LogConsultaPlataformaLeitura,
                ContextoEmpresaDeTeste.IdFuncionarioPadrao,
                RotaDeTeste,
                ConstantsValues.LocadoraTodasNoRegistro,
                ItensDeTeste.ToString(CultureInfo.InvariantCulture));

            List<string> entradas = log.Snapshot();
            Assert.Single(entradas);
            Assert.Equal(esperado, entradas[0]);
        }

        [Fact]
        public async Task Y3_NaoEquipeComIdLocadora_RecusaEGravaUmRegistroSoComIds()
        {
            FakeLogService log = new FakeLogService();
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(IdEmpresaLocadoraDeTeste, CargoFuncionario.ADMINISTRADOR, false, TipoFuncionario.LOCADORA);
            Dictionary<string, object?> argumentos = new Dictionary<string, object?> { [ConstantsValues.NomeParametroIdLocadora] = IdLocadoraDeTeste };
            ActionExecutingContext executando = CriarExecutando(argumentos);

            using TetoConsultaPadrao teto = new TetoConsultaPadrao(Folgado, Folgado, Folgado, Folgado);
            FiltroConsultaDaPlataformaFilter filtro = new FiltroConsultaDaPlataformaFilter(teto, contexto, log);

            await Assert.ThrowsAsync<AcessoNegadoException>(() => filtro.OnActionExecutionAsync(executando, ProximoQueDevolve(executando, new List<int>())));

            string esperado = string.Format(
                ConstantsMessage.LogFiltroLocadoraRecusado,
                ContextoEmpresaDeTeste.IdFuncionarioPadrao,
                RotaDeTeste,
                IdLocadoraDeTeste.ToString(CultureInfo.InvariantCulture));

            List<string> entradas = log.Snapshot();
            Assert.Single(entradas);
            Assert.Equal(esperado, entradas[0]);
        }

        [Fact]
        public async Task Y4_EquipeGravacaoSemMarca_RecusaEGravaUmRegistroComMetodoERota()
        {
            FakeLogService log = new FakeLogService();
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(IdEmpresaEquipeDeTeste, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);
            RecusarGravacaoDaPlataformaFilter filtro = new RecusarGravacaoDaPlataformaFilter(contexto, log);
            ActionContext acao = CriarAcaoDeGravacao(HttpMethods.Post, CaminhoDeTeste);
            ResourceExecutingContext recurso = new ResourceExecutingContext(acao, new List<IFilterMetadata>(), new List<IValueProviderFactory>());

            await Assert.ThrowsAsync<AcessoNegadoException>(() => filtro.OnResourceExecutionAsync(recurso, ProximoDeRecurso(acao)));

            string esperado = string.Format(
                ConstantsMessage.LogGravacaoEquipeRecusada,
                ContextoEmpresaDeTeste.IdFuncionarioPadrao,
                HttpMethods.Post,
                CaminhoDeTeste);

            List<string> entradas = log.Snapshot();
            Assert.Single(entradas);
            Assert.Equal(esperado, entradas[0]);
        }

        /// <summary>Contexto de acao com a rota de controller e acao de teste e os argumentos informados.</summary>
        private static ActionExecutingContext CriarExecutando(Dictionary<string, object?> argumentos)
        {
            RouteData rota = new RouteData();
            rota.Values[ConstantsValues.NomeRotaController] = ControllerDeTeste;
            rota.Values[ConstantsValues.NomeRotaAction] = AcaoDeTeste;

            DefaultHttpContext http = new DefaultHttpContext();
            ActionContext acao = new ActionContext(http, rota, new ActionDescriptor());

            return new ActionExecutingContext(acao, new List<IFilterMetadata>(), argumentos, new object());
        }

        /// <summary>Contexto de gravacao: a requisicao com o metodo e o caminho informados, sem metadados (acao nao anonima e nao marcada).</summary>
        private static ActionContext CriarAcaoDeGravacao(string metodo, string caminho)
        {
            DefaultHttpContext http = new DefaultHttpContext();
            http.Request.Method = metodo;
            http.Request.Path = caminho;

            ActionDescriptor descritor = new ActionDescriptor
            {
                EndpointMetadata = new List<object>()
            };

            return new ActionContext(http, new RouteData(), descritor);
        }

        /// <summary>Proximo passo da acao: devolve o contexto executado com o resultado informado (lista da leitura da equipe).</summary>
        private static ActionExecutionDelegate ProximoQueDevolve(ActionExecutingContext executando, object valor)
        {
            return () =>
            {
                ActionExecutedContext executado = new ActionExecutedContext(executando, executando.Filters, executando.Controller);
                executado.Result = new ObjectResult(valor);

                return Task.FromResult(executado);
            };
        }

        /// <summary>Proximo passo do recurso: devolve o contexto executado (nao deve ser chamado quando a gravacao e recusada).</summary>
        private static ResourceExecutionDelegate ProximoDeRecurso(ActionContext acao)
        {
            return () => Task.FromResult(new ResourceExecutedContext(acao, new List<IFilterMetadata>()));
        }
    }
}
