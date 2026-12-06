using AutoVia.Api.Controllers;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Autorizacao e rotas do PlataformaLocadoraController: politica Operadora na classe, rota base, nenhuma acao anonima, resposta
    /// sem cache (no-store), limite por IP da politica certa em cada acao e o 429 declarado. A guarda geral de api/plataforma
    /// confere todos os controllers da plataforma por reflexao.
    /// </summary>
    public class AutorizacaoRotasPlataformaLocadoraTests
    {
        private static readonly string[] AcoesDaPlataformaLocadora = new string[] { nameof(PlataformaLocadoraController.GetAll), nameof(PlataformaLocadoraController.GetById), nameof(PlataformaLocadoraController.AlterarSituacao) };

        [Fact]
        public void Controller_ExigePoliticaOperadoraNaClasse()
        {
            AuthorizeAttribute? autorizacao = typeof(PlataformaLocadoraController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaOperadora, autorizacao!.Policy);
        }

        [Fact]
        public void Controller_RotaBasePlataformaLocadoras()
        {
            RouteAttribute? rota = typeof(PlataformaLocadoraController).GetCustomAttribute<RouteAttribute>();

            Assert.NotNull(rota);
            Assert.Equal("api/plataforma/locadoras", rota!.Template);
        }

        [Fact]
        public void Acoes_NaoSaoAnonimas()
        {
            foreach (string nome in AcoesDaPlataformaLocadora)
            {
                MethodInfo acao = typeof(PlataformaLocadoraController).GetMethod(nome)!;

                Assert.False(Attribute.IsDefined(acao, typeof(AllowAnonymousAttribute), true), nome);
            }
        }

        [Fact]
        public void Acoes_TemRespostaSemCache()
        {
            foreach (string nome in AcoesDaPlataformaLocadora)
            {
                ResponseCacheAttribute? cache = typeof(PlataformaLocadoraController).GetMethod(nome)!.GetCustomAttribute<ResponseCacheAttribute>();

                Assert.NotNull(cache);
                Assert.True(cache!.NoStore, nome);
            }
        }

        [Fact]
        public void Leituras_TemLimitePorIpDaConsultaEEscritaTemDaEscrita()
        {
            Assert.Equal(ConstantsValues.PoliticaLimiteConsultaPlataforma, NomeDaPoliticaDeLimite(nameof(PlataformaLocadoraController.GetAll)));
            Assert.Equal(ConstantsValues.PoliticaLimiteConsultaPlataforma, NomeDaPoliticaDeLimite(nameof(PlataformaLocadoraController.GetById)));
            Assert.Equal(ConstantsValues.PoliticaLimiteEscritaPlataforma, NomeDaPoliticaDeLimite(nameof(PlataformaLocadoraController.AlterarSituacao)));
        }

        [Fact]
        public void Acoes_DeclaramO429()
        {
            foreach (string nome in AcoesDaPlataformaLocadora)
            {
                List<ProducesResponseTypeAttribute> declarados = typeof(PlataformaLocadoraController).GetMethod(nome)!
                    .GetCustomAttributes<ProducesResponseTypeAttribute>()
                    .ToList();

                Assert.Contains(declarados, declaracao => declaracao.StatusCode == StatusCodes.Status429TooManyRequests);
            }
        }

        [Fact]
        public void Rotas_SaoDoJeitoDaPlataforma()
        {
            HttpPatchAttribute? patch = typeof(PlataformaLocadoraController).GetMethod(nameof(PlataformaLocadoraController.AlterarSituacao))!.GetCustomAttribute<HttpPatchAttribute>();

            Assert.NotNull(patch);
            Assert.Equal("{id:int}/situacao", patch!.Template);
        }

        [Fact]
        public void GuardaGeral_TodoControllerDaPlataformaTemPoliticaOperadoraNaClasseENenhumaAcaoAnonima()
        {
            List<Type> controllers = typeof(PlataformaLocadoraController).Assembly.GetTypes()
                .Where(tipo => tipo.IsClass && !tipo.IsAbstract && typeof(ControllerBase).IsAssignableFrom(tipo))
                .Where(tipo => EhRotaDaPlataforma(tipo))
                .ToList();

            Assert.Contains(typeof(PlataformaLocadoraController), controllers);
            Assert.Contains(typeof(PlataformaCategoriaController), controllers);

            foreach (Type controller in controllers)
            {
                AuthorizeAttribute? autorizacao = controller.GetCustomAttribute<AuthorizeAttribute>();
                string politicaEsperada = controller == typeof(PlataformaLocadoraOpcoesController)
                    ? ConstantsValues.PoliticaEquipePlataforma
                    : ConstantsValues.PoliticaOperadora;

                Assert.NotNull(autorizacao);
                Assert.Equal(politicaEsperada, autorizacao!.Policy);

                foreach (MethodInfo acao in controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
                {
                    Assert.False(Attribute.IsDefined(acao, typeof(AllowAnonymousAttribute), true), controller.Name + "." + acao.Name);
                }
            }
        }

        private static bool EhRotaDaPlataforma(Type controller)
        {
            RouteAttribute? rota = controller.GetCustomAttribute<RouteAttribute>();

            return rota != null && rota.Template.StartsWith("api/plataforma", StringComparison.OrdinalIgnoreCase);
        }

        private static string? NomeDaPoliticaDeLimite(string nomeAcao)
        {
            return typeof(PlataformaLocadoraController).GetMethod(nomeAcao)!.GetCustomAttribute<EnableRateLimitingAttribute>()?.PolicyName;
        }
    }
}
