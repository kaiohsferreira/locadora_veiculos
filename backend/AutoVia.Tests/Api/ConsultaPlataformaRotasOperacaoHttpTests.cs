using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using System;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Testes HTTP das 10 rotas GET de operacao e de detalhe com [ConsultaDaPlataforma] (vistoria de entrada e de saida, avarias,
    /// detalhe e foto de avaria, paginacao de avarias, multas, devolucao, contrato e fotos do veiculo) no pipeline real. Prova:
    /// (1) sem token, 401 antes da acao; (2) a locadora comum com ?idLocadora=5 nao recebe 403 nem 400, porque estas rotas nao
    /// recebem o parametro e o atributo o ignora. Este servidor de teste nao tem banco: a requisicao passa pelo filtro e para no
    /// repositorio (500). O Cache-Control no-store da equipe, com 200 de verdade, e provado em PostgreSQL.
    /// </summary>
    public class ConsultaPlataformaRotasOperacaoHttpTests
    {
        private const string ParametroIdLocadoraEscolhida = "?idLocadora=5";

        public static readonly TheoryData<string> RotasDeOperacao = new TheoryData<string>
        {
            "/api/locacoes/1/vistorias/entrada",
            "/api/locacoes/1/vistorias/saida",
            "/api/vistorias/1/avarias",
            "/api/vistorias/1/avarias/1",
            "/api/vistorias/1/avarias/1/foto/url",
            "/api/vistorias/1/avarias/paginadas",
            "/api/locacoes/1/multas",
            "/api/locacoes/1/devolucao",
            "/api/locacoes/1/contrato",
            "/api/veiculos/1/fotos"
        };

        [Theory]
        [InlineData("/api/locacoes/1/vistorias/entrada")]
        [InlineData("/api/locacoes/1/vistorias/saida")]
        [InlineData("/api/vistorias/1/avarias")]
        [InlineData("/api/vistorias/1/avarias/1")]
        [InlineData("/api/vistorias/1/avarias/1/foto/url")]
        [InlineData("/api/vistorias/1/avarias/paginadas")]
        [InlineData("/api/locacoes/1/multas")]
        [InlineData("/api/locacoes/1/devolucao")]
        [InlineData("/api/locacoes/1/contrato")]
        [InlineData("/api/veiculos/1/fotos")]
        public async Task Rota_SemToken_Devolve401AntesDaAcao(string rota)
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            using HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, rota);

            using HttpResponseMessage resposta = await cliente.SendAsync(requisicao);

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        }

        /// <summary>
        /// Este servidor de teste nao tem banco: a requisicao passa pelo filtro e para no repositorio (500). O 200 com os dados
        /// da propria locadora e provado em PostgreSQL. Aqui se prova que nao ha 401, 403 nem 400, e que o filtro nao registrou
        /// erro (ErroConsultarPlataformaTelas). O 500 que sobra e do repositorio sem banco.
        /// </summary>
        [Theory]
        [MemberData(nameof(RotasDeOperacao))]
        public async Task LocadoraComum_ComIdLocadora_NaoRecebe403NemDe400(string rota)
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, rota + ParametroIdLocadoraEscolhida, token));

            Assert.NotEqual(HttpStatusCode.Unauthorized, resposta.StatusCode);
            Assert.NotEqual(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.NotEqual(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.DoesNotContain(fabrica.LogDeTeste.Erros, (string erro) => erro.Contains(ConstantsMessage.ErroConsultarPlataformaTelas, StringComparison.Ordinal));
        }

        /// <summary>Token de funcionario com o cargo e a empresa informados (o servidor confere com o banco de teste).</summary>
        private static string TokenDeFuncionario(ContextoEmpresaWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargoNoToken, int idEmpresaNoToken)
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = AutenticacaoWebFactory.Emissor,
                Audiencia = AutenticacaoWebFactory.Audiencia,
                ExpiracaoMinutos = 120,
                Chave = fabrica.ChaveJwt
            };
            TokenService tokens = new TokenService(opcoes, new FakeLogService());
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, cargoNoToken, versaoSessao, false, idEmpresaNoToken).Token;
        }

        private static HttpRequestMessage Requisicao(HttpMethod metodo, string rota, string? token)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, rota);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }
    }
}
