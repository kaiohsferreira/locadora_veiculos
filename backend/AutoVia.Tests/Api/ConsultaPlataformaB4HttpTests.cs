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
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Testes HTTP do filtro de locadora nas rotas novas da visao da plataforma (B4): manutencao (listagem, alertas e resumo),
    /// custo e resultado da frota, seguros e sinistros. O filtro roda antes da acao, entao as recusas (403 para quem nao e da
    /// equipe com idLocadora, 400 para idLocadora menor que 1) provam o atributo nas rotas sem tocar em repositorio. A consulta
    /// feita pela equipe (200, com ou sem idLocadora) passa pelo banco e fica na prova em PostgreSQL e na prova SQL.
    /// </summary>
    public class ConsultaPlataformaB4HttpTests
    {
        private const string RotaManutencoes = "/api/manutencoes";
        private const string RotaAlertas = "/api/manutencoes/alertas";
        private const string RotaResumo = "/api/manutencoes/resumo";
        private const string RotaCustoResultado = "/api/painel/custo-resultado-frota";
        private const string RotaSeguros = "/api/seguros";
        private const string RotaSinistros = "/api/sinistros";
        private const string ParametroIdLocadoraZero = "?idLocadora=0";
        private const string ParametroIdLocadoraEscolhida = "?idLocadora=5";
        private const string RotaSeguroDetalhe = "/api/seguros/1";
        private const string RotaSinistroDetalhe = "/api/sinistros/1";
        private const string RotaSinistroHistorico = "/api/sinistros/1/historico";

        public static readonly TheoryData<string> RotasDeDetalhe = new TheoryData<string>
        {
            RotaSeguroDetalhe,
            RotaSinistroDetalhe,
            RotaSinistroHistorico
        };

        public static readonly TheoryData<string> RotasDaEquipeForaDaPolitica = new TheoryData<string>
        {
            RotaSeguros,
            RotaSinistros,
            RotaCustoResultado
        };

        public static readonly TheoryData<string> RotasComFiltroDeLocadora = new TheoryData<string>
        {
            RotaManutencoes,
            RotaAlertas,
            RotaResumo,
            RotaCustoResultado,
            RotaSeguros,
            RotaSinistros
        };

        [Theory]
        [MemberData(nameof(RotasComFiltroDeLocadora))]
        public async Task LocadoraComum_ComIdLocadora_Devolve403(string rota)
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, rota + ParametroIdLocadoraEscolhida, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroFiltroLocadoraSemPermissao));
        }

        [Theory]
        [MemberData(nameof(RotasComFiltroDeLocadora))]
        public async Task Equipe_ComIdLocadoraZero_Devolve400(string rota)
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, rota + ParametroIdLocadoraZero, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        /// <summary>
        /// Sem idLocadora, a locadora comum nao recebe 401, 400 nem 403, e o corpo nao traz as mensagens do filtro. Este servidor
        /// de teste nao tem banco: o 500 que sobra vem do repositorio (sem banco), e nao do filtro. Por isso o log do filtro
        /// (ErroConsultarPlataformaTelas) nao pode ter registrado erro. O 200 com os dados da propria locadora e provado em PostgreSQL.
        /// </summary>
        [Fact]
        public async Task LocadoraComum_SemIdLocadora_NaoRecebeAMensagemDoFiltro()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaSeguros, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.NotEqual(HttpStatusCode.Unauthorized, resposta.StatusCode);
            Assert.NotEqual(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.NotEqual(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.False(ContemMensagem(texto, ConstantsMessage.ErroFiltroLocadoraSemPermissao));
            Assert.False(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
            Assert.DoesNotContain(fabrica.LogDeTeste.Erros, (string erro) => erro.Contains(ConstantsMessage.ErroConsultarPlataformaTelas, StringComparison.Ordinal));
        }

        [Theory]
        [MemberData(nameof(RotasDeDetalhe))]
        public async Task Detalhe_SemToken_Devolve401(string rota)
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, rota, null));

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        }

        /// <summary>
        /// Sem banco neste servidor de teste: a requisicao passa pelo filtro e para no repositorio (500). O 200 com os dados
        /// da propria locadora e provado em PostgreSQL. Aqui se prova que nao ha 401, 400 nem 403, e que o filtro nao registrou
        /// erro (o 500 que sobra e do repositorio sem banco).
        /// </summary>
        [Theory]
        [MemberData(nameof(RotasDeDetalhe))]
        public async Task LocadoraComum_Detalhe_SemIdLocadora_NaoRecebe401NemDe403(string rota)
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, rota, token));

            Assert.NotEqual(HttpStatusCode.Unauthorized, resposta.StatusCode);
            Assert.NotEqual(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.NotEqual(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.DoesNotContain(fabrica.LogDeTeste.Erros, (string erro) => erro.Contains(ConstantsMessage.ErroConsultarPlataformaTelas, StringComparison.Ordinal));
        }

        [Theory]
        [MemberData(nameof(RotasDaEquipeForaDaPolitica))]
        public async Task CargoDaEquipeForaDaPolitica_Devolve403(string rota)
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AtendenteOperadora, CargoFuncionario.ATENDENTE, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, rota, token));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        [Fact]
        public async Task RotaDeSinistros_SemToken_Devolve401()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaSinistros + ParametroIdLocadoraEscolhida, null));

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        }

        /// <summary>Token de funcionario com o cargo e a empresa informados (o servidor confere com o banco de teste).</summary>
        private static string TokenDeFuncionario(ContextoEmpresaWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargoNoToken, int idEmpresaNoToken)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, cargoNoToken, versaoSessao, false, idEmpresaNoToken).Token;
        }

        private static TokenService CriarTokenService(ContextoEmpresaWebFactory fabrica)
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = AutenticacaoWebFactory.Emissor,
                Audiencia = AutenticacaoWebFactory.Audiencia,
                ExpiracaoMinutos = 120,
                Chave = fabrica.ChaveJwt
            };

            return new TokenService(opcoes, new FakeLogService());
        }

        private static HttpRequestMessage Requisicao(HttpMethod metodo, string rota, string? token, string? corpo = null)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, rota);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            if (corpo != null)
            {
                requisicao.Content = new StringContent(corpo, System.Text.Encoding.UTF8, "application/json");
            }

            return requisicao;
        }

        /// <summary>Confere se a mensagem aparece na resposta, aceitando a forma escapada que o System.Text.Json grava (acentos).</summary>
        private static bool ContemMensagem(string texto, string mensagem)
        {
            return texto.Contains(mensagem, System.StringComparison.Ordinal)
                || texto.Contains(JsonEncodedText.Encode(mensagem).Value, System.StringComparison.Ordinal);
        }
    }
}
