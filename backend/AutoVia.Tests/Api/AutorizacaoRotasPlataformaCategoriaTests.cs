using AutoVia.Api.Controllers;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Reflection;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Autorizacao e rotas do PlataformaCategoriaController (area da plataforma), em arquivo proprio (AutorizacaoRotasTests.cs nao muda):
    /// a politica Operadora vale na classe, nenhuma acao e anonima, e as rotas sao a listagem (GET) e a situacao (PATCH {id}/situacao).
    /// </summary>
    public class AutorizacaoRotasPlataformaCategoriaTests
    {
        [Fact]
        public void Controller_ExigePoliticaOperadoraNaClasse()
        {
            AuthorizeAttribute? autorizacao = typeof(PlataformaCategoriaController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaOperadora, autorizacao!.Policy);
        }

        [Fact]
        public void Controller_RotaBasePlataformaCategorias()
        {
            RouteAttribute? rota = typeof(PlataformaCategoriaController).GetCustomAttribute<RouteAttribute>();

            Assert.NotNull(rota);
            Assert.Equal("api/plataforma/categorias", rota!.Template);
        }

        [Fact]
        public void Listagem_NaoEAnonimaERotaEAListaRaiz()
        {
            MethodInfo listagem = typeof(PlataformaCategoriaController).GetMethod(nameof(PlataformaCategoriaController.GetAll))!;

            Assert.False(Attribute.IsDefined(listagem, typeof(AllowAnonymousAttribute)));
            Assert.True(Attribute.IsDefined(listagem, typeof(HttpGetAttribute)));
        }

        [Fact]
        public void Situacao_NaoEAnonimaERotaEPatchComId()
        {
            MethodInfo situacao = typeof(PlataformaCategoriaController).GetMethod(nameof(PlataformaCategoriaController.AlterarSituacao))!;
            HttpPatchAttribute? patch = situacao.GetCustomAttribute<HttpPatchAttribute>();

            Assert.False(Attribute.IsDefined(situacao, typeof(AllowAnonymousAttribute)));
            Assert.NotNull(patch);
            Assert.Equal("{id:int}/situacao", patch!.Template);
        }
    }
}
