using AutoVia.Api.Controllers;
using AutoVia.Helpers;
using AutoVia.Api.Filters;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Atributos dos controllers de compras da area da plataforma (alugueis, vendas e visao geral): politica de operadora na classe,
    /// so leitura (GET), sem cache por atributo, teto de leitura e limite de consulta em toda acao, resposta 429 declarada e nenhum
    /// acesso anonimo. Tambem confere por reflexao todo controller cuja rota comeca por api/plataforma. Confere por reflexao, sem
    /// subir a API.
    /// </summary>
    public class AutorizacaoRotasPlataformaComprasTests
    {
        private const string RotaBasePlataforma = "api/plataforma";

        /// <summary>Controllers de compras da plataforma.</summary>
        public static IEnumerable<object[]> ControllersDeCompras()
        {
            yield return new object[] { typeof(PlataformaAluguelController) };
            yield return new object[] { typeof(PlataformaVendaController) };
            yield return new object[] { typeof(PlataformaVisaoGeralController) };
        }

        /// <summary>Controllers de compras da plataforma com a rota esperada de cada um.</summary>
        public static IEnumerable<object[]> RotasDosControllersDeCompras()
        {
            yield return new object[] { typeof(PlataformaAluguelController), "api/plataforma/alugueis" };
            yield return new object[] { typeof(PlataformaVendaController), "api/plataforma/vendas" };
            yield return new object[] { typeof(PlataformaVisaoGeralController), "api/plataforma/visao-geral" };
        }

        [Theory]
        [MemberData(nameof(RotasDosControllersDeCompras))]
        public void Controller_TemAARotaEsperada(Type tipoController, string rotaEsperada)
        {
            RouteAttribute? rota = tipoController.GetCustomAttribute<RouteAttribute>();

            Assert.NotNull(rota);
            Assert.Equal(rotaEsperada, rota!.Template);
        }

        [Theory]
        [MemberData(nameof(ControllersDeCompras))]
        public void Controller_TemAPoliticaDeOperadoraNaClasse(Type tipoController)
        {
            AuthorizeAttribute? autorizacao = tipoController.GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaOperadora, autorizacao!.Policy);
        }

        /// <summary>Toda acao publica e so leitura: tem GET e nenhum verbo de escrita.</summary>
        [Theory]
        [MemberData(nameof(ControllersDeCompras))]
        public void Acoes_SaoSomenteLeitura(Type tipoController)
        {
            MethodInfo[] acoes = AcoesPublicas(tipoController);

            Assert.NotEmpty(acoes);
            foreach (MethodInfo acao in acoes)
            {
                Assert.NotEmpty(acao.GetCustomAttributes<HttpGetAttribute>().ToArray());
                Assert.Empty(acao.GetCustomAttributes().Where(atributo => atributo is HttpPostAttribute || atributo is HttpPutAttribute || atributo is HttpDeleteAttribute || atributo is HttpPatchAttribute).ToArray());
            }
        }

        /// <summary>Toda acao tem o limite de consulta, a resposta sem cache por atributo e o teto de leitura da particao de compras.</summary>
        [Theory]
        [MemberData(nameof(ControllersDeCompras))]
        public void Acoes_TemLimiteDeConsultaSemCacheETetoDeLeitura(Type tipoController)
        {
            MethodInfo[] acoes = AcoesPublicas(tipoController);

            Assert.NotEmpty(acoes);
            foreach (MethodInfo acao in acoes)
            {
                EnableRateLimitingAttribute? limite = acao.GetCustomAttribute<EnableRateLimitingAttribute>();
                ResponseCacheAttribute? cache = acao.GetCustomAttribute<ResponseCacheAttribute>();
                TypeFilterAttribute? teto = acao.GetCustomAttribute<TypeFilterAttribute>();

                Assert.NotNull(limite);
                Assert.Equal(ConstantsValues.PoliticaLimiteConsultaPlataforma, limite!.PolicyName);
                Assert.NotNull(cache);
                Assert.True(cache!.NoStore);
                Assert.NotNull(teto);
                Assert.Equal(typeof(TetoPlataformaComprasLeituraFilter), teto!.ImplementationType);
            }
        }

        /// <summary>Toda acao declara a resposta 429 (limite de consulta ou teto por operador).</summary>
        [Theory]
        [MemberData(nameof(ControllersDeCompras))]
        public void Acoes_DeclaramResposta429(Type tipoController)
        {
            MethodInfo[] acoes = AcoesPublicas(tipoController);

            Assert.NotEmpty(acoes);
            foreach (MethodInfo acao in acoes)
            {
                List<ProducesResponseTypeAttribute> respostas = acao.GetCustomAttributes<ProducesResponseTypeAttribute>().ToList();

                Assert.Contains(respostas, resposta => resposta.StatusCode == StatusCodes.Status429TooManyRequests);
            }
        }

        /// <summary>Nenhuma classe nem acao dos controllers de compras aceita acesso anonimo.</summary>
        [Theory]
        [MemberData(nameof(ControllersDeCompras))]
        public void Controller_NaoTemAllowAnonymousNemAcao(Type tipoController)
        {
            Assert.Empty(tipoController.GetCustomAttributes<AllowAnonymousAttribute>().ToArray());

            foreach (MethodInfo acao in AcoesPublicas(tipoController))
            {
                Assert.Empty(acao.GetCustomAttributes<AllowAnonymousAttribute>().ToArray());
            }
        }

        /// <summary>Cada controller de compras aparece na varredura de controllers da plataforma (rota que comeca por api/plataforma).</summary>
        [Theory]
        [MemberData(nameof(ControllersDeCompras))]
        public void Controller_EstaNaVarreduraDaPlataforma(Type tipoController)
        {
            List<Type> controllers = VarreduraDaPlataforma();

            Assert.Contains(tipoController, controllers);
        }

        /// <summary>Todo controller cuja rota comeca por api/plataforma tem a politica de operadora na classe e nao tem acesso anonimo.</summary>
        [Fact]
        public void TodoControllerDaPlataforma_TemPoliticaNaClasseSemAcessoAnonimo()
        {
            List<Type> controllers = VarreduraDaPlataforma();

            foreach (Type controller in controllers)
            {
                AuthorizeAttribute? autorizacao = controller.GetCustomAttribute<AuthorizeAttribute>();
                string politicaEsperada = controller == typeof(PlataformaLocadoraOpcoesController)
                    ? ConstantsValues.PoliticaEquipePlataforma
                    : ConstantsValues.PoliticaOperadora;

                Assert.NotNull(autorizacao);
                Assert.Equal(politicaEsperada, autorizacao!.Policy);
                Assert.Empty(controller.GetCustomAttributes<AllowAnonymousAttribute>().ToArray());

                foreach (MethodInfo acao in controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly).Where(metodo => !metodo.IsSpecialName))
                {
                    Assert.Empty(acao.GetCustomAttributes<AllowAnonymousAttribute>().ToArray());
                }
            }
        }

        /// <summary>Controllers do assembly da API cuja rota comeca por api/plataforma.</summary>
        private static List<Type> VarreduraDaPlataforma()
        {
            return typeof(PlataformaAluguelController).Assembly.GetTypes()
                .Where(tipo => tipo.IsClass
                    && !tipo.IsAbstract
                    && typeof(ControllerBase).IsAssignableFrom(tipo)
                    && tipo.GetCustomAttribute<RouteAttribute>() is RouteAttribute rota
                    && rota.Template.StartsWith(RotaBasePlataforma, StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        /// <summary>Acoes publicas do controller informado (sem as herdadas de Controller).</summary>
        private static MethodInfo[] AcoesPublicas(Type tipoController)
        {
            return tipoController
                .GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
                .Where(metodo => !metodo.IsSpecialName)
                .ToArray();
        }
    }
}
