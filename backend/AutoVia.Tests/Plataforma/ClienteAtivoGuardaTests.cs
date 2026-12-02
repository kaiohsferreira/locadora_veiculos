using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Communication.ViewObjects.Plataforma;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Guarda do campo Ativo do cliente: ele so sai pela plataforma (ReturnPlataformaClienteVO). Nenhum VO do namespace
    /// ViewObjects.Clientes e nenhum VO do namespace ViewObjects.Autenticacao (login, Google e recuperacao, todos devolvidos por
    /// api/auth) pode ter a propriedade Ativo, porque o AutoMapper copia por nome.
    /// Excecao: SessaoSituacaoVO. Ele tem Ativo, mas e usado so pelo filtro de autenticacao (AddAuthenticationStartup) por meio do
    /// ISessaoService.ObterSituacaoAsync, e nenhum controller o devolve; por isso fica fora desta guarda, como ja fica no
    /// IsolamentoEmpresaGuardasTests (VOsInternos).
    /// </summary>
    public class ClienteAtivoGuardaTests
    {
        private const string NomeVOInterno = "SessaoSituacaoVO";
        private const string NomePropriedadeAtivo = "Ativo";

        [Fact]
        public void VOsDeClienteELoginNaoTemPropriedadeAtivo()
        {
            System.Reflection.Assembly assembly = typeof(ReturnPlataformaClienteVO).Assembly;

            List<System.Type> tipos = assembly.GetTypes()
                .Where(tipo => tipo.Namespace != null
                    && (tipo.Namespace.StartsWith("AutoVia.Communication.ViewObjects.Clientes", System.StringComparison.Ordinal)
                        || tipo.Namespace == "AutoVia.Communication.ViewObjects.Autenticacao")
                    && tipo.Name != NomeVOInterno)
                .ToList();

            Assert.NotEmpty(tipos);

            List<string> comAtivo = tipos
                .Where(tipo => tipo.GetProperties().Any(propriedade => propriedade.Name == "Ativo"))
                .Select(tipo => tipo.FullName ?? tipo.Name)
                .ToList();

            Assert.Empty(comAtivo);
        }

        /// <summary>Os VOs que api/auth devolve (login, Google e recuperacao), um a um: nenhum tem Ativo.</summary>
        [Fact]
        public void VOsDevolvidosPorApiAuth_NenhumTemAtivo()
        {
            System.Type[] devolvidos = { typeof(ReturnLoginVO), typeof(ReturnGoogleLoginVO), typeof(ReturnGoogleConfiguracaoVO), typeof(ReturnRecuperacaoSolicitadaVO) };

            foreach (System.Type tipo in devolvidos)
            {
                Assert.DoesNotContain(tipo.GetProperties(), propriedade => propriedade.Name == NomePropriedadeAtivo);
            }
        }
    }
}
