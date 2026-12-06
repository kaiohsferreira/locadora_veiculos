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
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// No-store da equipe nas respostas de erro, pelo pipeline HTTP (P1, 04/12/2026). O 400 de idLocadora menor que 1 sai na validacao
    /// do filtro, antes do banco. O 500 tem causa conhecida: a listagem de manutencao falha no repositorio (este servidor de teste nao
    /// tem banco), e o registro de teste tem a entrada de erro desse repositorio. As duas respostas da equipe tem de trazer
    /// Cache-Control com no-store, porque o escritor de erro limpa os cabecalhos e o filtro regrava o no-store no OnStarting.
    /// </summary>
    public class ConsultaPlataformaNoStoreErroHttpTests
    {
        private const string RotaManutencoes = "/api/manutencoes";
        private const string ParametroIdLocadoraZero = "?idLocadora=0";

        /// <summary>Propriedade do corpo de erro (ProblemDetails) com o titulo.</summary>
        private const string PropriedadeTitle = "title";

        /// <summary>Propriedade do corpo de erro (ProblemDetails) com o detalhe.</summary>
        private const string PropriedadeDetail = "detail";

        /// <summary>Falha da prova: resposta da equipe sem no-store.</summary>
        private const string MensagemSemNoStore = "Resposta da equipe sem Cache-Control: no-store.";

        /// <summary>Falha da prova: corpo do 400 diferente da mensagem de idLocadora invalido.</summary>
        private const string MensagemDetalheDoQuatrocentos = "O detalhe do 400 nao e a mensagem de idLocadora invalido.";

        /// <summary>Falha da prova: corpo do 500 com titulo diferente do erro interno.</summary>
        private const string MensagemTituloDoQuinhentos = "O titulo do 500 nao e o titulo de erro interno.";

        /// <summary>Falha da prova: corpo do 500 com detalhe diferente do erro interno.</summary>
        private const string MensagemDetalheDoQuinhentos = "O detalhe do 500 nao e a mensagem de erro interno.";

        /// <summary>Falha da prova: o registro de teste nao tem a entrada de erro do repositorio da manutencao.</summary>
        private const string MensagemSemErroDoRepositorio = "O registro de teste nao tem o erro do repositorio da listagem de manutencao.";

        [Fact]
        public async Task Equipe_ComIdLocadoraZero_Devolve400ComNoStore()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaManutencoes + ParametroIdLocadoraZero, token));
            string corpo = await resposta.Content.ReadAsStringAsync();
            JsonElement raiz = JsonSerializer.Deserialize<JsonElement>(corpo);

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(TemNoStore(resposta), MensagemSemNoStore);
            Assert.True(string.Equals(raiz.GetProperty(PropriedadeDetail).GetString(), ConstantsMessage.ErroIdLocadoraInvalido, StringComparison.Ordinal), MensagemDetalheDoQuatrocentos);
        }

        [Fact]
        public async Task Equipe_RotaComErroDeRepositorio_Devolve500ComNoStore()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaManutencoes, token));
            string corpo = await resposta.Content.ReadAsStringAsync();
            JsonElement raiz = JsonSerializer.Deserialize<JsonElement>(corpo);

            Assert.Equal(HttpStatusCode.InternalServerError, resposta.StatusCode);
            Assert.True(TemNoStore(resposta), MensagemSemNoStore);
            Assert.True(string.Equals(raiz.GetProperty(PropriedadeTitle).GetString(), ConstantsMessage.TituloErroInterno, StringComparison.Ordinal), MensagemTituloDoQuinhentos);
            Assert.True(string.Equals(raiz.GetProperty(PropriedadeDetail).GetString(), ConstantsMessage.ErroInterno, StringComparison.Ordinal), MensagemDetalheDoQuinhentos);
            Assert.True(fabrica.LogDeTeste.Erros.Exists((string erro) => erro.StartsWith(ConstantsMessage.ErroListarManutencoes, StringComparison.Ordinal)), MensagemSemErroDoRepositorio);
        }

        /// <summary>Verdadeiro quando a resposta traz Cache-Control com no-store.</summary>
        private static bool TemNoStore(HttpResponseMessage resposta)
        {
            CacheControlHeaderValue? cacheControl = resposta.Headers.CacheControl;

            return cacheControl != null && cacheControl.NoStore;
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
