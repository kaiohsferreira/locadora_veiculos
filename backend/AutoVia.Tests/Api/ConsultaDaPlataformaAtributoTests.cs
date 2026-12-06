using AutoVia.Api.Controllers;
using AutoVia.Api.Filters;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Regras de uso do atributo [ConsultaDaPlataforma] por reflexao: so vale em metodo, so aparece em acao HttpGet e nunca
    /// em acao anonima (a consulta da plataforma e da equipe autenticada, com cota e no-store).
    /// </summary>
    public class ConsultaDaPlataformaAtributoTests
    {
        [Fact]
        public void ConsultaDaPlataforma_SoValeEmMetodo()
        {
            AttributeUsageAttribute? uso = typeof(ConsultaDaPlataformaAttribute).GetCustomAttribute<AttributeUsageAttribute>();

            Assert.NotNull(uso);
            Assert.Equal(AttributeTargets.Method, uso!.ValidOn);
        }

        [Fact]
        public void ConsultaDaPlataforma_SoAparecEmHttpGet_EEmAcaoNaoAnonima()
        {
            List<string> erros = new List<string>();

            foreach (Type controller in typeof(PlataformaAluguelController).Assembly.GetTypes().Where(tipo => tipo.IsClass && !tipo.IsAbstract && typeof(ControllerBase).IsAssignableFrom(tipo)))
            {
                bool anonimoNaClasse = controller.IsDefined(typeof(AllowAnonymousAttribute), true);

                foreach (MethodInfo acao in controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
                {
                    if (!acao.IsDefined(typeof(ConsultaDaPlataformaAttribute), true))
                    {
                        continue;
                    }

                    string nome = controller.Name + "." + acao.Name;

                    if (!acao.IsDefined(typeof(HttpGetAttribute), true))
                    {
                        erros.Add(nome + " nao e HttpGet");
                    }

                    if (anonimoNaClasse || acao.IsDefined(typeof(AllowAnonymousAttribute), true))
                    {
                        erros.Add(nome + " e anonima");
                    }
                }
            }

            Assert.Empty(erros);
        }

        /// <summary>
        /// Lista fechada das acoes com [ConsultaDaPlataforma] no assembly da API, no formato Controller.Acao. Cada fatia da visao
        /// acrescenta as suas; uma acao nova com o atributo fora desta lista reprova, e uma desta lista que perde o atributo reprova.
        /// </summary>
        private static readonly string[] AcoesComConsultaDaPlataforma = new string[]
        {
            "AvariaController.GetById",
            "AvariaController.GetFotoUrl",
            "AvariaController.Listar",
            "AvariaPaginacaoController.Listar",
            "ClienteVerificacaoController.ListarDocumentos",
            "ClienteVerificacaoController.ListarFila",
            "ClienteVerificacaoController.ObterVerificacao",
            "ContratoLocacaoController.ObterContrato",
            "CustoResultadoFrotaController.GetCustoResultado",
            "LocacaoController.GetById",
            "LocacaoController.GetRetirada",
            "LocacaoController.ListarDevolucoesPendentes",
            "ManutencaoController.Alertas",
            "MultasLocacaoController.Listar",
            "ManutencaoController.Listar",
            "ManutencaoController.Resumo",
            "PainelController.GetVisaoGeral",
            "PainelFinanceiroController.GetIndicadores",
            "PainelFinanceiroController.GetTitulos",
            "PainelOperacionalController.GetHojeAsync",
            "SeguroController.GetAll",
            "SeguroController.GetById",
            "SinistroController.GetAll",
            "SinistroController.GetById",
            "SinistroController.GetHistorico",
            "VeiculoController.GetAll",
            "VeiculoController.GetById",
            "VeiculoFotoController.GetAll",
            "VendaController.GetById",
            "VendaController.GetNegociacoes",
            "VendaController.GetResumo",
            "VistoriaController.GetEntrada",
            "VistoriaSaidaController.GetContexto",
            "VistoriaSaidaController.GetSaida",
        };

        [Fact]
        public void ConsultaDaPlataforma_SoNasAcoesDaLista()
        {
            List<string> encontradas = new List<string>();

            foreach (Type controller in typeof(PlataformaAluguelController).Assembly.GetTypes().Where(tipo => tipo.IsClass && !tipo.IsAbstract && typeof(ControllerBase).IsAssignableFrom(tipo)))
            {
                foreach (MethodInfo acao in controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
                {
                    if (acao.IsDefined(typeof(ConsultaDaPlataformaAttribute), true))
                    {
                        encontradas.Add(controller.Name + "." + acao.Name);
                    }
                }
            }

            List<string> esperadas = new List<string>(AcoesComConsultaDaPlataforma);
            esperadas.Sort(StringComparer.Ordinal);
            encontradas.Sort(StringComparer.Ordinal);

            Assert.Equal(esperadas, encontradas);
        }

        /// <summary>
        /// Nenhuma acao com [ConsultaDaPlataforma], nem o controller dela, pode ter um [ResponseCache] que sobrescreva o no-store do
        /// filtro. O [ResponseCache(NoStore = true, Location = None)] sem duracao e sem perfil e aceito (ja e no-store). Qualquer
        /// outro, como Duration = 60, reprova a acao ou o controller.
        /// </summary>
        [Fact]
        public void ConsultaDaPlataforma_SemResponseCacheQueSobrescrevaONoStore()
        {
            List<string> erros = new List<string>();

            foreach (Type controller in typeof(PlataformaAluguelController).Assembly.GetTypes().Where(tipo => tipo.IsClass && !tipo.IsAbstract && typeof(ControllerBase).IsAssignableFrom(tipo)))
            {
                foreach (MethodInfo acao in controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
                {
                    if (!acao.IsDefined(typeof(ConsultaDaPlataformaAttribute), true))
                    {
                        continue;
                    }

                    string nome = controller.Name + "." + acao.Name;

                    if (ResponseCacheQueSobrescreve(acao))
                    {
                        erros.Add(nome + " (acao)");
                    }

                    if (ResponseCacheQueSobrescreve(controller))
                    {
                        erros.Add(nome + " (controller)");
                    }
                }
            }

            Assert.Empty(erros);
        }

        /// <summary>Verdadeiro quando o alvo tem um ResponseCache que nao e apenas no-store (sem duracao, local nem perfil).</summary>
        private static bool ResponseCacheQueSobrescreve(MemberInfo alvo)
        {
            ResponseCacheAttribute? cache = alvo.GetCustomAttribute<ResponseCacheAttribute>(true);

            if (cache == null)
            {
                return false;
            }

            return !(cache.NoStore && cache.Duration == 0 && cache.Location == ResponseCacheLocation.None && cache.CacheProfileName == null);
        }
    }
}
