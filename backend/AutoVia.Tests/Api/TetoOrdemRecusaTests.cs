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

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Ordem dos tetos na busca de clientes (contrato plataforma-usuarios, "ordem_na_busca_de_clientes"): os quatro tetos sao
    /// conferidos antes de consumir (TentarBuscaClientes), entao uma recusa pela operadora nao gasta o teto do funcionario. Prova
    /// pelo filtro real: a recusa da operadora nao consome o minuto do funcionario, que segue com a passagem que sobrou para outra
    /// empresa, e so depois dessa passagem a recusa aponta o teto do funcionario.
    /// </summary>
    public class TetoOrdemRecusaTests
    {
        private const int IdEmpresaOperadora = 9;
        private const int IdEmpresaOutra = 10;
        private const int IdFuncionarioA = 11;
        private const int LimiteFuncionarioMinuto = 2;
        private const int LimiteEmpresaMinuto = 1;
        private const int LimiteFolgado = 1000;
        private const int RecusasDaOperadora = 2;

        private static ResourceExecutingContext CriarContexto()
        {
            ActionContext acao = new ActionContext(new DefaultHttpContext(), new RouteData(), new ActionDescriptor());

            return new ResourceExecutingContext(acao, new List<IFilterMetadata>(), new List<IValueProviderFactory>());
        }

        [Fact]
        public async Task RecusaDaOperadora_NaoGastaOTetoDoFuncionario()
        {
            using TetoPlataformaPorOperador teto = new TetoPlataformaPorOperador(LimiteFolgado, LimiteFuncionarioMinuto, LimiteFolgado, LimiteEmpresaMinuto, LimiteFolgado, LimiteFolgado, LimiteFolgado, LimiteFolgado);
            FakeLogService log = new FakeLogService();
            ResourceExecutionDelegate proximo = () => Task.FromResult<ResourceExecutedContext>(null!);
            IContextoEmpresa contextoDaEmpresa = ContextoEmpresaDeTeste.CriarComFuncionario(IdEmpresaOperadora, IdFuncionarioA, CargoFuncionario.ADMINISTRADOR, true);
            TetoPlataformaBuscaClientesFilter filtroDaEmpresa = new TetoPlataformaBuscaClientesFilter(teto, contextoDaEmpresa, log);

            await filtroDaEmpresa.OnResourceExecutionAsync(CriarContexto(), proximo);

            await Assert.ThrowsAsync<LimiteExcedidoException>(() => filtroDaEmpresa.OnResourceExecutionAsync(CriarContexto(), proximo));
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => filtroDaEmpresa.OnResourceExecutionAsync(CriarContexto(), proximo));

            List<string> registros = log.Snapshot();
            Assert.Equal(RecusasDaOperadora, registros.Count);
            Assert.All(registros, linha => Assert.Contains(ConstantsValues.NomeTetoBuscaClientesEmpresaMinuto, linha));
            Assert.DoesNotContain(registros, linha => linha.Contains(ConstantsValues.NomeTetoBuscaClientesMinuto));

            IContextoEmpresa contextoDeOutraEmpresa = ContextoEmpresaDeTeste.CriarComFuncionario(IdEmpresaOutra, IdFuncionarioA, CargoFuncionario.ADMINISTRADOR, true);
            TetoPlataformaBuscaClientesFilter filtroDeOutraEmpresa = new TetoPlataformaBuscaClientesFilter(teto, contextoDeOutraEmpresa, log);

            await filtroDeOutraEmpresa.OnResourceExecutionAsync(CriarContexto(), proximo);

            await Assert.ThrowsAsync<LimiteExcedidoException>(() => filtroDeOutraEmpresa.OnResourceExecutionAsync(CriarContexto(), proximo));
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesMinuto, log.Snapshot().Last());
        }
    }
}
