using AutoVia.Api.Extensions;
using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.Routing;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Ordem dos tetos na busca de clientes (contrato plataforma-usuarios, "ordem_na_busca_de_clientes"): o teto do funcionario
    /// e consumido ANTES do teto da operadora. Quando a operadora recusa, o funcionario ja gastou o dele. Prova pelo filtro real:
    /// a terceira tentativa e recusada pelo teto do funcionario (e nao pela operadora), porque a recusa anterior consumiu o minuto dele.
    /// </summary>
    public class TetoOrdemRecusaTests
    {
        private const int IdEmpresaOperadora = 9;
        private const int IdFuncionarioA = 11;
        private const int LimiteFuncionarioMinuto = 2;
        private const int LimiteEmpresaMinuto = 1;
        private const int LimiteFolgado = 1000;
        private const string TextoTetoFuncionarioMinuto = "BUSCA_CLIENTES_MINUTO";
        private const string TextoTetoEmpresaMinuto = "BUSCA_CLIENTES_OPERADORA_MINUTO";

        private static ResourceExecutingContext CriarContexto()
        {
            ActionContext acao = new ActionContext(new DefaultHttpContext(), new RouteData(), new ActionDescriptor());

            return new ResourceExecutingContext(acao, new List<IFilterMetadata>(), new List<IValueProviderFactory>());
        }

        [Fact]
        public async Task RecusaDaOperadora_JaConsumiuOTetoDoFuncionario()
        {
            using TetoPlataformaPorOperador teto = new TetoPlataformaPorOperador(LimiteFolgado, LimiteFuncionarioMinuto, LimiteFolgado, LimiteEmpresaMinuto, LimiteFolgado, LimiteFolgado, LimiteFolgado, LimiteFolgado);
            FakeLogService log = new FakeLogService();
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.CriarComFuncionario(IdEmpresaOperadora, IdFuncionarioA, CargoFuncionario.ADMINISTRADOR, true);
            TetoPlataformaBuscaClientesFilter filtro = new TetoPlataformaBuscaClientesFilter(teto, contexto, log);
            ResourceExecutionDelegate proximo = () => Task.FromResult<ResourceExecutedContext>(null!);

            await filtro.OnResourceExecutionAsync(CriarContexto(), proximo);

            await Assert.ThrowsAsync<LimiteExcedidoException>(() => filtro.OnResourceExecutionAsync(CriarContexto(), proximo));
            Assert.Contains(TextoTetoEmpresaMinuto, log.Snapshot().Last());

            await Assert.ThrowsAsync<LimiteExcedidoException>(() => filtro.OnResourceExecutionAsync(CriarContexto(), proximo));
            Assert.Contains(TextoTetoFuncionarioMinuto, log.Snapshot().Last());
        }
    }
}
