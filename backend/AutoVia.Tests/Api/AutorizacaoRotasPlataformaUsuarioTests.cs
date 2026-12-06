using AutoVia.Api.Controllers;
using AutoVia.Api.Filters;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using Microsoft.AspNetCore.RateLimiting;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Autorizacao e rotas da area da plataforma: politica Operadora na classe ou na acao, rota base, nenhuma acao anonima, resposta
    /// sem cache (no-store), limite por IP da politica certa em cada acao, o 429 declarado e o filtro de limite por operador. A
    /// tabela cobre TODAS as acoes da plataforma e as de cadastro de categoria (POST e PUT) com o filtro esperado e a politica de
    /// limite por IP esperada; a guarda por reflexao falha quando uma acao com politica Operadora nao tem filtro de teto por operador.
    /// </summary>
    public class AutorizacaoRotasPlataformaUsuarioTests
    {
        private static readonly Type[] Controllers = new Type[] { typeof(PlataformaFuncionarioController), typeof(PlataformaClienteController) };

        /// <summary>Filtros de teto por operador da area da plataforma (a guarda aceita so estes).</summary>
        private static readonly Type[] FiltrosDeTetoPorOperador = new Type[]
        {
            typeof(TetoPlataformaPessoasLeituraFilter),
            typeof(TetoPlataformaBuscaClientesFilter),
            typeof(TetoPlataformaEscritaFilter),
            typeof(TetoPlataformaLocadorasLeituraFilter),
            typeof(TetoPlataformaLeituraCategoriasFilter),
            typeof(TetoPlataformaComprasLeituraFilter)
        };

        /// <summary>Quantas acoes com politica Operadora existem hoje no assembly da API (piso: a guarda nao pode passar em branco).</summary>
        private const int AcoesComPoliticaOperadoraEsperadas = 23;

        [Fact]
        public void Controllers_ExigemPoliticaOperadoraNaClasse()
        {
            foreach (Type controller in Controllers)
            {
                AuthorizeAttribute? autorizacao = controller.GetCustomAttribute<AuthorizeAttribute>();

                Assert.NotNull(autorizacao);
                Assert.Equal(ConstantsValues.PoliticaOperadora, autorizacao!.Policy);
            }
        }

        [Fact]
        public void Controllers_RotaBaseDaPlataforma()
        {
            Assert.Equal("api/plataforma/funcionarios", typeof(PlataformaFuncionarioController).GetCustomAttribute<RouteAttribute>()!.Template);
            Assert.Equal("api/plataforma/clientes", typeof(PlataformaClienteController).GetCustomAttribute<RouteAttribute>()!.Template);
        }

        [Fact]
        public void Acoes_NaoSaoAnonimasETemRespostaSemCache()
        {
            foreach (MethodInfo acao in AcoesDeUsuarios())
            {
                Assert.False(Attribute.IsDefined(acao, typeof(AllowAnonymousAttribute), true), acao.Name);

                ResponseCacheAttribute? cache = acao.GetCustomAttribute<ResponseCacheAttribute>();

                Assert.NotNull(cache);
                Assert.True(cache!.NoStore, acao.Name);
            }
        }

        [Fact]
        public void Buscas_TemLimitePorIpDaConsultaEATrocaDaEscrita()
        {
            Assert.Equal(ConstantsValues.PoliticaLimiteConsultaPlataforma, NomeDaPoliticaDeLimite(typeof(PlataformaFuncionarioController), nameof(PlataformaFuncionarioController.Buscar)));
            Assert.Equal(ConstantsValues.PoliticaLimiteConsultaPlataforma, NomeDaPoliticaDeLimite(typeof(PlataformaClienteController), nameof(PlataformaClienteController.Buscar)));
            Assert.Equal(ConstantsValues.PoliticaLimiteEscritaPlataforma, NomeDaPoliticaDeLimite(typeof(PlataformaFuncionarioController), nameof(PlataformaFuncionarioController.AlterarSituacao)));
        }

        /// <summary>Cada acao da plataforma e do cadastro de categoria tem o filtro de teto por operador esperado e a politica de limite por IP esperada.</summary>
        [Fact]
        public void Acoes_TemOFiltroDeTetoEALimiteDePoliticaCertos()
        {
            List<(Type Controller, string Acao, Type FiltroEsperado, string PoliticaEsperada)> tabela = new List<(Type, string, Type, string)>
            {
                (typeof(PlataformaFuncionarioController), nameof(PlataformaFuncionarioController.Buscar), typeof(TetoPlataformaPessoasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaFuncionarioController), nameof(PlataformaFuncionarioController.AlterarSituacao), typeof(TetoPlataformaEscritaFilter), ConstantsValues.PoliticaLimiteEscritaPlataforma),
                (typeof(PlataformaClienteController), nameof(PlataformaClienteController.Buscar), typeof(TetoPlataformaBuscaClientesFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaClienteController), nameof(PlataformaClienteController.AlterarSituacao), typeof(TetoPlataformaEscritaFilter), ConstantsValues.PoliticaLimiteEscritaPlataforma),
                (typeof(PlataformaLocadoraController), nameof(PlataformaLocadoraController.GetAll), typeof(TetoPlataformaLocadorasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaLocadoraController), nameof(PlataformaLocadoraController.GetById), typeof(TetoPlataformaLocadorasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaLocadoraController), nameof(PlataformaLocadoraController.AlterarSituacao), typeof(TetoPlataformaEscritaFilter), ConstantsValues.PoliticaLimiteEscritaPlataforma),
                (typeof(PlataformaCategoriaController), nameof(PlataformaCategoriaController.GetAll), typeof(TetoPlataformaLeituraCategoriasFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaCategoriaController), nameof(PlataformaCategoriaController.AlterarSituacao), typeof(TetoPlataformaEscritaFilter), ConstantsValues.PoliticaLimiteEscritaPlataforma),
                (typeof(PlataformaCategoriaController), nameof(PlataformaCategoriaController.EnviarFoto), typeof(TetoPlataformaEscritaFilter), ConstantsValues.PoliticaLimiteEnvioFotoCategoria),
                (typeof(PlataformaCategoriaController), nameof(PlataformaCategoriaController.RemoverFoto), typeof(TetoPlataformaEscritaFilter), ConstantsValues.PoliticaLimiteEnvioFotoCategoria),
                (typeof(CategoriaController), nameof(CategoriaController.Insert), typeof(TetoPlataformaEscritaFilter), ConstantsValues.PoliticaLimiteEscritaPlataforma),
                (typeof(CategoriaController), nameof(CategoriaController.Update), typeof(TetoPlataformaEscritaFilter), ConstantsValues.PoliticaLimiteEscritaPlataforma),
                (typeof(PlataformaAluguelController), nameof(PlataformaAluguelController.GetReservas), typeof(TetoPlataformaComprasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaAluguelController), nameof(PlataformaAluguelController.GetReservaPorId), typeof(TetoPlataformaComprasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaAluguelController), nameof(PlataformaAluguelController.GetLocacoes), typeof(TetoPlataformaComprasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaAluguelController), nameof(PlataformaAluguelController.GetLocacaoPorId), typeof(TetoPlataformaComprasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaVendaController), nameof(PlataformaVendaController.GetVendas), typeof(TetoPlataformaComprasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaVendaController), nameof(PlataformaVendaController.GetVendaPorId), typeof(TetoPlataformaComprasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaVendaController), nameof(PlataformaVendaController.GetPropostas), typeof(TetoPlataformaComprasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaVendaController), nameof(PlataformaVendaController.GetPropostaPorId), typeof(TetoPlataformaComprasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaVisaoGeralController), nameof(PlataformaVisaoGeralController.Consultar), typeof(TetoPlataformaComprasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma),
                (typeof(PlataformaLocadoraOpcoesController), nameof(PlataformaLocadoraOpcoesController.GetOpcoes), typeof(TetoPlataformaLocadorasLeituraFilter), ConstantsValues.PoliticaLimiteConsultaPlataforma)
            };

            foreach ((Type controller, string acao, Type filtroEsperado, string politicaEsperada) in tabela)
            {
                Assert.Equal(filtroEsperado, FiltroDaAcao(controller, acao));
                Assert.Equal(politicaEsperada, NomeDaPoliticaDeLimite(controller, acao));
            }
        }

        /// <summary>Guarda: toda acao (na classe ou no metodo) com politica de plataforma (Operadora ou EquipePlataforma) tem um filtro de teto por operador. Acao nova sem teto falha aqui.</summary>
        [Fact]
        public void Guarda_TodaAcaoComPoliticaOperadoraTemFiltroDeTeto()
        {
            List<string> semTeto = new List<string>();
            List<string> encontradas = new List<string>();

            foreach (Type controller in typeof(PlataformaFuncionarioController).Assembly.GetTypes().Where(EhController))
            {
                bool politicaNaClasse = PoliticaDePlataformaEm(controller);

                foreach (MethodInfo acao in controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
                {
                    if (!EhAcaoHttp(acao) || !(politicaNaClasse || PoliticaDePlataformaEm(acao)))
                    {
                        continue;
                    }

                    string nome = controller.Name + "." + acao.Name;
                    encontradas.Add(nome);

                    if (!acao.GetCustomAttributes<TypeFilterAttribute>().Any(filtro => FiltrosDeTetoPorOperador.Contains(filtro.ImplementationType)))
                    {
                        semTeto.Add(nome);
                    }
                }
            }

            Assert.True(encontradas.Count >= AcoesComPoliticaOperadoraEsperadas, $"Acoes com politica Operadora encontradas: {encontradas.Count}.");
            Assert.Empty(semTeto);
        }

        [Fact]
        public void Acoes_DeclaramO429()
        {
            foreach (MethodInfo acao in AcoesDeUsuarios())
            {
                List<ProducesResponseTypeAttribute> declarados = acao.GetCustomAttributes<ProducesResponseTypeAttribute>().ToList();

                Assert.Contains(declarados, atributo => atributo.StatusCode == StatusCodes.Status429TooManyRequests);
            }
        }

        private static IEnumerable<MethodInfo> AcoesDeUsuarios()
        {
            yield return typeof(PlataformaFuncionarioController).GetMethod(nameof(PlataformaFuncionarioController.Buscar))!;
            yield return typeof(PlataformaFuncionarioController).GetMethod(nameof(PlataformaFuncionarioController.AlterarSituacao))!;
            yield return typeof(PlataformaClienteController).GetMethod(nameof(PlataformaClienteController.Buscar))!;
        }

        /// <summary>Indica se o tipo e um controller de API (classe concreta que herda de ControllerBase).</summary>
        private static bool EhController(Type tipo)
        {
            return tipo.IsClass && !tipo.IsAbstract && typeof(ControllerBase).IsAssignableFrom(tipo);
        }

        /// <summary>Indica se a acao e um endpoint HTTP (tem atributo de verbo).</summary>
        private static bool EhAcaoHttp(MethodInfo acao)
        {
            return acao.GetCustomAttributes<HttpMethodAttribute>().Any();
        }

        /// <summary>Indica se o tipo ou o metodo tem a politica Operadora.</summary>
        private static bool PoliticaOperadoraEm(MemberInfo membro)
        {
            return membro.GetCustomAttributes<AuthorizeAttribute>().Any(autorizacao => autorizacao.Policy == ConstantsValues.PoliticaOperadora);
        }

        /// <summary>Politica de plataforma: a da operadora ou a da equipe de suporte (PlataformaLocadoraOpcoes, leitura da lista de locadoras).</summary>
        private static bool PoliticaDePlataformaEm(MemberInfo membro)
        {
            return membro.GetCustomAttributes<AuthorizeAttribute>().Any(autorizacao => autorizacao.Policy == ConstantsValues.PoliticaOperadora || autorizacao.Policy == ConstantsValues.PoliticaEquipePlataforma);
        }

        private static string? NomeDaPoliticaDeLimite(Type controller, string nomeAcao)
        {
            return controller.GetMethod(nomeAcao)!.GetCustomAttribute<EnableRateLimitingAttribute>()?.PolicyName;
        }

        private static Type? FiltroDaAcao(Type controller, string nomeAcao)
        {
            TypeFilterAttribute? filtro = controller.GetMethod(nomeAcao)!.GetCustomAttributes<TypeFilterAttribute>()
                .FirstOrDefault(atributo => FiltrosDeTetoPorOperador.Contains(atributo.ImplementationType));

            return filtro?.ImplementationType;
        }
    }
}
