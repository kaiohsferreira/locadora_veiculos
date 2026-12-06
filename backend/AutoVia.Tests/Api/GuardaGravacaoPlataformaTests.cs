using AutoVia.Api.Controllers;
using AutoVia.Api.Filters;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Guarda da recusa global de gravacao da equipe (RecusarGravacaoDaPlataformaFilter). Lista FECHADA: as acoes que nao sao
    /// GET, HEAD nem OPTIONS, sem [AllowAnonymous], e que tem [PermiteGravacaoDaPlataforma] (na acao ou na classe), tem de ser
    /// EXATAMENTE a lista aprovada por nome. Acao nova marcada fora da lista reprova; acao da lista sem a marca reprova. A marca
    /// na classe so e aceita em Plataforma*Controller e nos tres controllers de autenticacao.
    /// </summary>
    public class GuardaGravacaoPlataformaTests
    {
        /// <summary>Acoes de gravacao aprovadas para a marca (Controller.Acao). Mudar esta lista exige aprovacao do PO.</summary>
        private static readonly string[] AcoesGravacaoAprovadas = new string[]
        {
            "EquipeController.Insert",
            "EquipeController.Update",
            "EquipeController.AlterarSituacao",
            "CategoriaController.Insert",
            "CategoriaController.Update",
            "PlataformaCategoriaController.AlterarSituacao",
            "PlataformaCategoriaController.EnviarFoto",
            "PlataformaCategoriaController.RemoverFoto",
            "PlataformaClienteController.Buscar",
            "PlataformaClienteController.AlterarSituacao",
            "PlataformaFuncionarioController.Buscar",
            "PlataformaFuncionarioController.AlterarSituacao",
            "PlataformaLocadoraController.AlterarSituacao"
        };

        /// <summary>Controllers fora de Plataforma* que podem ter a marca na classe (os de autenticacao, todos anonimos).</summary>
        private static readonly string[] ControllersDeAutenticacaoComMarcaNaClasse = new string[]
        {
            "AuthController",
            "GoogleAuthController",
            "RecuperacaoSenhaController"
        };

        /// <summary>Verbos que sao leitura: nunca passam pela marca.</summary>
        private static readonly string[] VerbosDeLeitura = new string[] { "GET", "HEAD", "OPTIONS" };

        [Fact]
        public void Guarda_GravacoesMarcadasENaoAnonimas_SaoExatamenteAListaAprovada()
        {
            List<string> encontradas = new List<string>();

            foreach (Type controller in ControllersDaApi())
            {
                bool anonimoNaClasse = controller.IsDefined(typeof(AllowAnonymousAttribute), true);
                bool marcadaNaClasse = controller.IsDefined(typeof(PermiteGravacaoDaPlataformaAttribute), true);

                foreach (MethodInfo acao in controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
                {
                    if (!EhGravacao(acao))
                    {
                        continue;
                    }

                    bool anonima = anonimoNaClasse || acao.IsDefined(typeof(AllowAnonymousAttribute), true);
                    bool marcada = marcadaNaClasse || acao.IsDefined(typeof(PermiteGravacaoDaPlataformaAttribute), true);

                    if (marcada && !anonima)
                    {
                        encontradas.Add(controller.Name + "." + acao.Name);
                    }
                }
            }

            List<string> esperadas = AcoesGravacaoAprovadas.OrderBy(nome => nome, StringComparer.Ordinal).ToList();
            encontradas.Sort(StringComparer.Ordinal);

            Assert.Equal(esperadas, encontradas);
        }

        [Fact]
        public void Guarda_MarcaNaClasseSoEmPlataformaOuAutenticacao()
        {
            List<string> invalidos = new List<string>();

            foreach (Type controller in ControllersDaApi())
            {
                if (!controller.IsDefined(typeof(PermiteGravacaoDaPlataformaAttribute), false))
                {
                    continue;
                }

                bool ehPlataforma = controller.Name.StartsWith("Plataforma", StringComparison.Ordinal) && controller.Name.EndsWith("Controller", StringComparison.Ordinal);
                bool ehAutenticacao = ControllersDeAutenticacaoComMarcaNaClasse.Contains(controller.Name);

                if (!ehPlataforma && !ehAutenticacao)
                {
                    invalidos.Add(controller.Name);
                }
            }

            Assert.Empty(invalidos);
        }

        /// <summary>Verdadeiro quando a acao tem algum verbo que nao e leitura (POST, PUT, PATCH, DELETE...).</summary>
        private static bool EhGravacao(MethodInfo acao)
        {
            return acao.GetCustomAttributes<HttpMethodAttribute>(true)
                .Any(verbo => verbo.HttpMethods.Any(metodo => !VerbosDeLeitura.Contains(metodo.ToUpperInvariant())));
        }

        /// <summary>Todos os controllers concretos do assembly da API.</summary>
        private static List<Type> ControllersDaApi()
        {
            return typeof(PlataformaAluguelController).Assembly.GetTypes()
                .Where(tipo => tipo.IsClass && !tipo.IsAbstract && typeof(ControllerBase).IsAssignableFrom(tipo))
                .ToList();
        }
    }
}
