using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Api;
using AutoVia.Tests.Fakes;
using System;
using System.Globalization;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.ClienteLocadora
{
    /// <summary>
    /// Consulta da plataforma nas tres GETs de verificacao de cadastro (B2), pelo pipeline HTTP: a equipe (funcionario AUTOVIA
    /// da operadora) sem idLocadora, com idLocadora da operadora e com idLocadora 0; a locadora comum com idLocadora de outra
    /// locadora (403) e sem o parametro (como hoje, sem os campos novos no JSON). O detalhe e os documentos da equipe sem
    /// idLocadora dao 400 com ErroClienteExigeLocadora. O fake de vinculos filtra pela locadora do contexto e nao representa a
    /// visao: o corte por locadora da equipe fica na prova SQL (ClienteVerificacaoConsultasSqlTests e VisaoPlataformaRepositoriosSqlTests).
    /// </summary>
    public class ConsultaPlataformaClienteVerificacaoHttpTests
    {
        private const string RotaFila = "/api/clientes/verificacoes";
        private const string SufixoDetalhe = "/verificacao";
        private const string SufixoDocumentos = "/verificacao/documentos";
        private const string ParametroIdLocadora = "?idLocadora=";
        private const string ParametroIdLocadoraZero = "?idLocadora=0";
        private const string PropriedadeItens = "itens";
        private const string PropriedadeIdLocadora = "idLocadora";
        private const string PropriedadeNomeLocadora = "nomeLocadora";
        private const string PropriedadeEmail = "email";
        private const string NomeFuncionarioDaLocadora = "Administrador da Locadora Outra";
        private const string CpfFuncionarioDaLocadora = "11122233396";
        private const string MatriculaFuncionarioDaLocadora = "L-001";
        private const string MediaProblema = "application/problem+json";

        [Fact]
        public async Task Equipe_FilaSemParametro_Devolve200ComAIdDaLocadoraDoItem()
        {
            using VerificacaoWebFactory fabrica = new VerificacaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Administrador.Tipo = TipoFuncionario.AUTOVIA;
            Cliente clienteSemente = fabrica.Repositorio.Clientes[0];
            fabrica.Armazenamento.Semear(clienteSemente.IdCliente, fabrica.Operadora.IdEmpresa, StatusCadastroCliente.PENDENTE);
            string token = TokenDeFuncionario(fabrica, fabrica.Administrador);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(RotaFila, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement item = Assert.Single(corpo.GetProperty(PropriedadeItens).EnumerateArray().ToList());
            Assert.Equal(fabrica.Operadora.IdEmpresa, item.GetProperty(PropriedadeIdLocadora).GetInt32());
        }

        [Fact]
        public async Task Equipe_FilaComIdLocadora_Devolve200()
        {
            using VerificacaoWebFactory fabrica = new VerificacaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Administrador.Tipo = TipoFuncionario.AUTOVIA;
            string token = TokenDeFuncionario(fabrica, fabrica.Administrador);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(RotaFila + ParametroIdLocadora + fabrica.OutraLocadora.IdEmpresa, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Equipe_DetalheComIdLocadoraDaOperadora_Devolve200ComOCliente()
        {
            using VerificacaoWebFactory fabrica = new VerificacaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Administrador.Tipo = TipoFuncionario.AUTOVIA;
            Cliente clienteSemente = fabrica.Repositorio.Clientes[0];
            fabrica.Armazenamento.Semear(clienteSemente.IdCliente, fabrica.Operadora.IdEmpresa, StatusCadastroCliente.PENDENTE);
            string token = TokenDeFuncionario(fabrica, fabrica.Administrador);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Caminho(fabrica, SufixoDetalhe) + ParametroIdLocadora + fabrica.Operadora.IdEmpresa, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(clienteSemente.Email, corpo.GetProperty(PropriedadeEmail).GetString());
            Assert.False(corpo.TryGetProperty(PropriedadeIdLocadora, out JsonElement _));
            Assert.False(corpo.TryGetProperty(PropriedadeNomeLocadora, out JsonElement _));
        }

        [Fact]
        public async Task Equipe_DocumentosComIdLocadoraDaOperadora_Devolve200()
        {
            using VerificacaoWebFactory fabrica = new VerificacaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Administrador.Tipo = TipoFuncionario.AUTOVIA;
            Cliente clienteSemente = fabrica.Repositorio.Clientes[0];
            fabrica.Armazenamento.Semear(clienteSemente.IdCliente, fabrica.Operadora.IdEmpresa, StatusCadastroCliente.PENDENTE);
            string token = TokenDeFuncionario(fabrica, fabrica.Administrador);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Caminho(fabrica, SufixoDocumentos) + ParametroIdLocadora + fabrica.Operadora.IdEmpresa, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Theory]
        [InlineData(RotaFila)]
        [InlineData(SufixoDetalhe)]
        [InlineData(SufixoDocumentos)]
        public async Task Equipe_IdLocadoraZero_Devolve400ComIdInvalido(string rota)
        {
            using VerificacaoWebFactory fabrica = new VerificacaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Administrador.Tipo = TipoFuncionario.AUTOVIA;
            string token = TokenDeFuncionario(fabrica, fabrica.Administrador);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Caminho(fabrica, rota) + ParametroIdLocadoraZero, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        [Theory]
        [InlineData(SufixoDetalhe)]
        [InlineData(SufixoDocumentos)]
        public async Task Equipe_DetalheEDocumentosSemIdLocadora_Devolve400ComClienteExigeLocadora(string rota)
        {
            using VerificacaoWebFactory fabrica = new VerificacaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Administrador.Tipo = TipoFuncionario.AUTOVIA;
            Cliente clienteSemente = fabrica.Repositorio.Clientes[0];
            fabrica.Armazenamento.Semear(clienteSemente.IdCliente, fabrica.Operadora.IdEmpresa, StatusCadastroCliente.PENDENTE);
            string token = TokenDeFuncionario(fabrica, fabrica.Administrador);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Caminho(fabrica, rota), token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroClienteExigeLocadora));
        }

        [Theory]
        [InlineData(RotaFila)]
        [InlineData(SufixoDetalhe)]
        [InlineData(SufixoDocumentos)]
        public async Task LocadoraComum_ComIdLocadora_Devolve403ComSemPermissao(string rota)
        {
            using VerificacaoWebFactory fabrica = new VerificacaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Funcionario funcionario = CriarFuncionarioDaLocadora(fabrica);
            string token = TokenDeFuncionario(fabrica, funcionario);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Caminho(fabrica, rota) + ParametroIdLocadora + fabrica.Operadora.IdEmpresa, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroFiltroLocadoraSemPermissao));
        }

        [Fact]
        public async Task LocadoraComum_FilaSemParametro_Devolve200SemOsCamposDeLocadora()
        {
            using VerificacaoWebFactory fabrica = new VerificacaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Funcionario funcionario = CriarFuncionarioDaLocadora(fabrica);
            Cliente clienteSemente = fabrica.Repositorio.Clientes[0];
            fabrica.Armazenamento.Semear(clienteSemente.IdCliente, fabrica.OutraLocadora.IdEmpresa, StatusCadastroCliente.PENDENTE);
            string token = TokenDeFuncionario(fabrica, funcionario);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(RotaFila, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.DoesNotContain(PropriedadeIdLocadora, texto);
            Assert.DoesNotContain(PropriedadeNomeLocadora, texto);
        }

        [Fact]
        public async Task LocadoraComum_DetalheSemParametro_Devolve200SemOsCamposDeLocadora()
        {
            using VerificacaoWebFactory fabrica = new VerificacaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Funcionario funcionario = CriarFuncionarioDaLocadora(fabrica);
            Cliente clienteSemente = fabrica.Repositorio.Clientes[0];
            fabrica.Armazenamento.Semear(clienteSemente.IdCliente, fabrica.OutraLocadora.IdEmpresa, StatusCadastroCliente.PENDENTE);
            string token = TokenDeFuncionario(fabrica, funcionario);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Caminho(fabrica, SufixoDetalhe), token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.DoesNotContain(PropriedadeIdLocadora, texto);
            Assert.DoesNotContain(PropriedadeNomeLocadora, texto);
        }

        [Fact]
        public async Task LocadoraComum_DocumentosSemParametro_Devolve200()
        {
            using VerificacaoWebFactory fabrica = new VerificacaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Funcionario funcionario = CriarFuncionarioDaLocadora(fabrica);
            Cliente clienteSemente = fabrica.Repositorio.Clientes[0];
            fabrica.Armazenamento.Semear(clienteSemente.IdCliente, fabrica.OutraLocadora.IdEmpresa, StatusCadastroCliente.PENDENTE);
            string token = TokenDeFuncionario(fabrica, funcionario);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Caminho(fabrica, SufixoDocumentos), token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.DoesNotContain(PropriedadeIdLocadora, texto);
            Assert.DoesNotContain(PropriedadeNomeLocadora, texto);
        }

        /// <summary>Caminho da rota do cliente semeado (sufixo de detalhe ou de documentos, ou a fila, que nao leva id).</summary>
        private static string Caminho(VerificacaoWebFactory fabrica, string rota)
        {
            if (rota == RotaFila)
            {
                return RotaFila;
            }

            int idCliente = fabrica.Repositorio.Clientes[0].IdCliente;
            string id = idCliente.ToString(CultureInfo.InvariantCulture);

            return "/api/clientes/" + id + rota;
        }

        /// <summary>Funcionario LOCADORA (cargo ADMINISTRADOR) de outra locadora, para provar a locadora comum.</summary>
        private static Funcionario CriarFuncionarioDaLocadora(VerificacaoWebFactory fabrica)
        {
            Funcionario funcionario = new Funcionario
            {
                Nome = NomeFuncionarioDaLocadora,
                Cpf = CpfFuncionarioDaLocadora,
                Matricula = MatriculaFuncionarioDaLocadora,
                Cargo = CargoFuncionario.ADMINISTRADOR,
                Ativo = true,
                IdEmpresa = fabrica.OutraLocadora.IdEmpresa,
                Tipo = TipoFuncionario.LOCADORA,
                SenhaHash = fabrica.Administrador.SenhaHash
            };

            fabrica.Repositorio.AdicionarFuncionario(funcionario);

            return funcionario;
        }

        private static HttpRequestMessage Requisicao(string caminho, string? token)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, caminho);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }

        private static bool ContemMensagem(string texto, string mensagem)
        {
            return texto.Contains(mensagem, StringComparison.Ordinal)
                || texto.Contains(JsonEncodedText.Encode(mensagem).Value, StringComparison.Ordinal);
        }

        private static string TokenDeFuncionario(VerificacaoWebFactory fabrica, Funcionario funcionario)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, funcionario.Cargo, versaoSessao, false, funcionario.IdEmpresa).Token;
        }

        private static TokenService CriarTokenService(VerificacaoWebFactory fabrica)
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

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }
    }
}
