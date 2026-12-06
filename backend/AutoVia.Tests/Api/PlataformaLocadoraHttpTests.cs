using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Rotas da area da plataforma de locadoras por HTTP (servidor em memoria; repositorio de locadoras trocado por fake): 401 sem
    /// token, 403 para administrador de locadora comum, 404 e 409 da operadora, 204 na troca de situacao, 400 para entrada invalida,
    /// Cache-Control no-store nas leituras e 429 real das duas politicas por IP (com o limite baixado por configuracao). Nada chega
    /// ao PostgreSQL.
    /// </summary>
    public class PlataformaLocadoraHttpTests
    {
        private const string RotaLocadoras = "/api/plataforma/locadoras";

        /// <summary>Chaves do item da lista de locadoras (VO ReturnPlataformaLocadoraVO), em camelCase como saem no JSON.</summary>
        private static readonly string[] ChavesDoItemDeLocadora = { "idEmpresa", "nomeFantasia", "razaoSocial", "cnpj", "cidade", "uf", "ativo", "dataCadastro", "totalVeiculos", "totalFuncionariosAtivos" };

        /// <summary>Chaves que so o detalhe tem (ReturnPlataformaLocadoraDetalheVO): contato, endereco e contagens do detalhe.</summary>
        private static readonly string[] ChavesSoDoDetalheDaLocadora = { "email", "telefone", "cep", "logradouro", "numero", "complemento", "bairro", "totalFuncionariosInativos", "totalClientesAprovados", "totalReservasAbertas", "totalLocacoesAbertas" };
        private const string CampoItens = "itens";
        private const string CampoDetail = "detail";
        private const string CampoIdEmpresa = "idEmpresa";
        private const string MediaProblema = "application/problem+json";
        private const string TipoJson = "application/json";
        private const string CampoAtivo = "ativo";
        private const string ChaveLimiteConsulta = "Plataforma:LimiteConsultaPorMinuto";
        private const string ChaveLimiteEscrita = "Plataforma:LimiteEscritaPorMinuto";
        private const int LimiteFolgado = 1000;
        private const int LimiteConsultaBaixo = 2;
        private const int LimiteEscritaBaixo = 1;

        [Fact]
        public async Task SemToken_Devolve401NasTresRotas()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            HttpResponseMessage lista = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, null, null));
            HttpResponseMessage detalhe = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras + "/" + fabrica.EmpresaComum.IdEmpresa, null, null));
            HttpResponseMessage situacao = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaLocadoras + "/" + fabrica.EmpresaComum.IdEmpresa + "/situacao", null, new { ativo = false }));

            Assert.Equal(HttpStatusCode.Unauthorized, lista.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, detalhe.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, situacao.StatusCode);
        }

        [Fact]
        public async Task AdministradorDeLocadoraComum_Devolve403NasTresRotas()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage lista = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token, null));
            HttpResponseMessage detalhe = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras + "/" + fabrica.EmpresaComum.IdEmpresa, token, null));
            HttpResponseMessage situacao = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaLocadoras + "/" + fabrica.EmpresaComum.IdEmpresa + "/situacao", token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.Forbidden, lista.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, detalhe.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, situacao.StatusCode);
            Assert.True(fabrica.EmpresaComum.Ativo);
        }

        [Fact]
        public async Task Listagem_Devolve200SemCacheELeAsLocadorasSemAOperadora()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token, null));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.True(resposta.Headers.CacheControl?.NoStore);
            JsonElement corpo = await LerJsonAsync(resposta);
            JsonElement itens = corpo.GetProperty(CampoItens);
            Assert.Equal(1, itens.GetArrayLength());
            Assert.Equal(fabrica.EmpresaComum.IdEmpresa, itens[0].GetProperty(CampoIdEmpresa).GetInt32());
        }

        [Fact]
        public async Task Detalhe_DaOperadora_Devolve404ComAMesmaMensagemDoInexistente()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras + "/" + fabrica.EmpresaOperadora.IdEmpresa, token, null));

            Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroClienteLocadoraEmpresaNaoEncontrada, corpo.GetProperty(CampoDetail).GetString());
        }

        /// <summary>Item da lista de locadoras: exatamente as chaves do VO de lista, e nenhuma chave que so o detalhe tem (contato, endereco e contagens do detalhe).</summary>
        [Fact]
        public async Task Listagem_ItemTemExatamenteAsChavesDoVoDeLista_SemAsDoDetalhe()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token, null));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement item = (await LerJsonAsync(resposta)).GetProperty(CampoItens)[0];
            string[] esperadas = ChavesDoItemDeLocadora.OrderBy(chave => chave, StringComparer.Ordinal).ToArray();
            string[] recebidas = item.EnumerateObject().Select(propriedade => propriedade.Name).OrderBy(chave => chave, StringComparer.Ordinal).ToArray();
            Assert.Equal(esperadas, recebidas);
            foreach (string soDoDetalhe in ChavesSoDoDetalheDaLocadora)
            {
                Assert.False(item.TryGetProperty(soDoDetalhe, out _), soDoDetalhe);
            }
        }

        [Fact]
        public async Task Detalhe_DaLocadoraComum_Devolve200ComNumeros()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Plataforma.Veiculos[fabrica.EmpresaComum.IdEmpresa] = 4;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras + "/" + fabrica.EmpresaComum.IdEmpresa, token, null));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(4, corpo.GetProperty("totalVeiculos").GetInt32());
        }

        [Fact]
        public async Task Situacao_DaOperadora_Devolve409ComOTextoDaOperadora()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaLocadoras + "/" + fabrica.EmpresaOperadora.IdEmpresa + "/situacao", token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroPlataformaOperadoraNaoDesativa, corpo.GetProperty(CampoDetail).GetString());
            Assert.True(fabrica.EmpresaOperadora.Ativo);
        }

        [Fact]
        public async Task Situacao_Inexistente_Devolve404()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaLocadoras + "/999999/situacao", token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
        }

        [Fact]
        public async Task Situacao_Desativar_Devolve204ECampoAtivoFalso()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaLocadoras + "/" + fabrica.EmpresaComum.IdEmpresa + "/situacao", token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.NoContent, resposta.StatusCode);
            Assert.False(fabrica.EmpresaComum.Ativo);
        }

        [Fact]
        public async Task Situacao_SemCampoAtivo_Devolve400()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaLocadoras + "/" + fabrica.EmpresaComum.IdEmpresa + "/situacao", token, new { }));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(fabrica.EmpresaComum.Ativo);
        }

        [Theory]
        [InlineData("?situacao=XPTO")]
        [InlineData("?tamanhoPagina=101")]
        [InlineData("?pagina=0")]
        public async Task Listagem_EntradaInvalida_Devolve400(string consulta)
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras + consulta, token, null));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        }

        [Fact]
        public async Task Listagem_BuscaAcima60_Devolve400()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);
            string busca = new string('a', ConstantsValues.TamanhoMaximoBuscaPlataformaLocadora + 1);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras + "?busca=" + busca, token, null));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        }

        [Fact]
        public async Task Limite429_DaConsulta_EhRealPelaPoliticaPorIp()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory(LimiteConsultaBaixo, LimiteFolgado);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token, null));
            HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token, null));
            HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token, null));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
        }

        [Fact]
        public async Task Limite429_DaEscrita_EhRealPelaPoliticaPorIp()
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory(LimiteFolgado, LimiteEscritaBaixo);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaLocadoras + "/" + fabrica.EmpresaComum.IdEmpresa + "/situacao", token, new { ativo = false }));
            HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaLocadoras + "/" + fabrica.EmpresaComum.IdEmpresa + "/situacao", token, new { ativo = true }));

            Assert.Equal(HttpStatusCode.NoContent, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, segunda.StatusCode);
        }

        [Fact]
        public async Task LimiteDaConsulta_ChaveAusente_CaiNoPadraoDe60()
        {
            await VerificarPadraoDaConsultaAsync(null);
        }

        [Theory]
        [InlineData(0)]
        [InlineData(-5)]
        public async Task LimiteDaConsulta_ZeroOuNegativo_CaiNoPadraoDe60(int limite)
        {
            await VerificarPadraoDaConsultaAsync(limite);
        }

        [Fact]
        public void Constantes_DaPlataformaTemOsValoresDoContrato()
        {
            Assert.Equal("AutoViaConsultaPlataforma", ConstantsValues.PoliticaLimiteConsultaPlataforma);
            Assert.Equal("Plataforma:LimiteConsultaPorMinuto", ConstantsValues.ChaveLimiteConsultaPlataforma);
            Assert.Equal(60, ConstantsValues.LimiteConsultaPlataformaPorMinutoPadrao);
            Assert.Equal("AutoViaEscritaPlataforma", ConstantsValues.PoliticaLimiteEscritaPlataforma);
            Assert.Equal("Plataforma:LimiteEscritaPorMinuto", ConstantsValues.ChaveLimiteEscritaPlataforma);
            Assert.Equal(30, ConstantsValues.LimiteEscritaPlataformaPorMinutoPadrao);
        }

        /// <summary>Sessenta leituras passam e a sexagesima primeira responde 429: o padrao vale quando a chave nao e lida.</summary>
        private static async Task VerificarPadraoDaConsultaAsync(int? limite)
        {
            using PlataformaLocadoraWebFactory fabrica = new PlataformaLocadoraWebFactory(limite, LimiteFolgado);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);
            int padrao = ConstantsValues.LimiteConsultaPlataformaPorMinutoPadrao;

            for (int chamada = 1; chamada <= padrao; chamada++)
            {
                HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token, null));
                Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            }

            HttpResponseMessage excedida = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token, null));

            Assert.Equal(HttpStatusCode.TooManyRequests, excedida.StatusCode);
        }

        /// <summary>Servidor de teste com o repositorio de locadoras em memoria e os limites da plataforma informados.</summary>
        public class PlataformaLocadoraWebFactory : AutenticacaoWebFactory
        {
            private const string CpfAdminOperadora = "12345678909";
            private const string CpfAdminComum = "39053344705";
            private const string CnpjLocadoraComum = "22222222222222";
            private const string NomeLocadoraComum = "Locadora Comum";

            private readonly int? _limiteConsulta;
            private readonly int? _limiteEscrita;

            public PlataformaLocadoraWebFactory()
                : this(LimiteFolgado, LimiteFolgado)
            {
            }

            /// <summary>Limites por minuto das duas politicas; nulo = a chave nao e configurada (vale o padrao).</summary>
            public PlataformaLocadoraWebFactory(int? limiteConsulta, int? limiteEscrita)
                : base(LimiteFolgado, null)
            {
                _limiteConsulta = limiteConsulta;
                _limiteEscrita = limiteEscrita;

                Empresa comum = new Empresa
                {
                    RazaoSocial = NomeLocadoraComum + " Ltda",
                    NomeFantasia = NomeLocadoraComum,
                    Cnpj = CnpjLocadoraComum,
                    Ativo = true,
                    Operadora = false
                };

                Repositorio.AdicionarEmpresa(comum);
                EmpresaComum = comum;
                EmpresaOperadora = Repositorio.Empresas.Single(x => x.Operadora);
                AdminOperadora = CriarFuncionario("Admin Operadora", CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR, EmpresaOperadora.IdEmpresa);
                AdminOperadora.Tipo = TipoFuncionario.AUTOVIA;
                AdminComum = CriarFuncionario("Admin Comum", CpfAdminComum, CargoFuncionario.ADMINISTRADOR, EmpresaComum.IdEmpresa);

                Plataforma.Empresas.Add(EmpresaOperadora);
                Plataforma.Empresas.Add(EmpresaComum);
            }

            public Empresa EmpresaOperadora { get; }

            public Empresa EmpresaComum { get; }

            public Funcionario AdminOperadora { get; }

            public Funcionario AdminComum { get; }

            /// <summary>Repositorio de locadoras da plataforma em memoria, trocado no servidor de teste.</summary>
            public FakePlataformaLocadoraRepository Plataforma { get; } = new FakePlataformaLocadoraRepository();

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);

                builder.ConfigureAppConfiguration((contexto, configuracao) =>
                {
                    Dictionary<string, string?> valores = new Dictionary<string, string?>();

                    if (_limiteConsulta.HasValue)
                    {
                        valores[ChaveLimiteConsulta] = _limiteConsulta.Value.ToString(CultureInfo.InvariantCulture);
                    }

                    if (_limiteEscrita.HasValue)
                    {
                        valores[ChaveLimiteEscrita] = _limiteEscrita.Value.ToString(CultureInfo.InvariantCulture);
                    }

                    configuracao.AddInMemoryCollection(valores);
                });

                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<IPlataformaLocadoraRepository>();
                    services.AddSingleton<IPlataformaLocadoraRepository>(Plataforma);
                });
            }

            private Funcionario CriarFuncionario(string nome, string cpf, CargoFuncionario cargo, int idEmpresa)
            {
                Funcionario funcionario = new Funcionario
                {
                    Nome = nome,
                    Cpf = cpf,
                    Matricula = "M-" + cpf,
                    Cargo = cargo,
                    Ativo = true,
                    SenhaHash = HashSenhaFuncionario,
                    IdEmpresa = idEmpresa
                };

                Repositorio.AdicionarFuncionario(funcionario);

                return funcionario;
            }
        }

        /// <summary>Token de um funcionario com o cargo e a locadora informados, assinado pelo servidor de teste.</summary>
        private static string TokenDeFuncionario(PlataformaLocadoraWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargo, int idEmpresa)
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

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, cargo, versaoSessao, false, idEmpresa).Token;
        }

        private static HttpRequestMessage Requisicao(HttpMethod metodo, string url, string? token, object? corpo)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, url);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            if (corpo != null)
            {
                requisicao.Content = new StringContent(JsonSerializer.Serialize(corpo), Encoding.UTF8, TipoJson);
            }

            return requisicao;
        }

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }
    }
}
