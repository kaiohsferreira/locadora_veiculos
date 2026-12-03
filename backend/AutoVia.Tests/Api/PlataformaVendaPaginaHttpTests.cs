using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using System.Globalization;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Pagina fora do intervalo de 1 a 5 pela API, para vendas e para propostas: 400 com ProblemDetails, sem chegar ao repositorio;
    /// a pagina 5 (o teto) passa. Usa o servidor em memoria de PlataformaVendaHttpTests, sem PostgreSQL.
    /// </summary>
    public class PlataformaVendaPaginaHttpTests
    {
        private const string RotaVendas = "/api/plataforma/vendas";
        private const string RotaPropostas = "/api/plataforma/vendas/propostas";
        private const string MediaProblema = "application/problem+json";
        private const int PaginaAcimaDoTeto = 6;
        private const int PaginaNoTeto = 5;

        /// <summary>Pagina 6 responde 400 com ProblemDetails nas duas listas, e o repositorio nao e consultado.</summary>
        [Theory]
        [InlineData(RotaVendas)]
        [InlineData(RotaPropostas)]
        public async Task PaginaSeis_Devolve400ComProblemDetailsSemConsultarORepositorio(string rota)
        {
            using PlataformaVendaHttpTests.PlataformaVendaWebFactory fabrica = new PlataformaVendaHttpTests.PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDoAdministradorDaOperadora(fabrica);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(rota + "?pagina=" + PaginaAcimaDoTeto.ToString(CultureInfo.InvariantCulture), token));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            Assert.Empty(fabrica.Plataforma.ConsultasVendas);
            Assert.Empty(fabrica.Plataforma.ConsultasPropostas);
        }

        /// <summary>Pagina 5 (o teto) passa nas duas listas com 200.</summary>
        [Theory]
        [InlineData(RotaVendas)]
        [InlineData(RotaPropostas)]
        public async Task PaginaCinco_PassaNasDuasListas(string rota)
        {
            using PlataformaVendaHttpTests.PlataformaVendaWebFactory fabrica = new PlataformaVendaHttpTests.PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDoAdministradorDaOperadora(fabrica);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(rota + "?pagina=" + PaginaNoTeto.ToString(CultureInfo.InvariantCulture), token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        private static string TokenDoAdministradorDaOperadora(PlataformaVendaHttpTests.PlataformaVendaWebFactory fabrica)
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = AutenticacaoWebFactory.Emissor,
                Audiencia = AutenticacaoWebFactory.Audiencia,
                ExpiracaoMinutos = 120,
                Chave = fabrica.ChaveJwt
            };
            TokenService tokens = new TokenService(opcoes, new FakeLogService());
            Funcionario administrador = fabrica.AdminOperadora;
            string versaoSessao = tokens.CalcularVersaoSessao(administrador.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, administrador.IdFuncionario, administrador.Nome, CargoFuncionario.ADMINISTRADOR, versaoSessao, false, fabrica.EmpresaOperadora.IdEmpresa).Token;
        }

        private static HttpRequestMessage Requisicao(string url, string token)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, url);
            requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);

            return requisicao;
        }
    }
}
