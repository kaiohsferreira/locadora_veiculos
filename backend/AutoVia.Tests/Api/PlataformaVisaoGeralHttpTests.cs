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
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Visao geral e opcoes de locadora da plataforma por HTTP (servidor em memoria; repositorios trocados por fakes): 401 sem
    /// token, 403 para administrador comum, atendente da operadora e cliente, 200 com Cache-Control no-store, 400 para periodo
    /// meio informado, 405 para metodos que a rota nao aceita, 429 das cotas de compras (visao) e de leitura de locadoras
    /// (opcoes), e o teto de 200 com truncado. Nada chega ao PostgreSQL.
    /// </summary>
    public class PlataformaVisaoGeralHttpTests
    {
        private const string RotaVisao = "/api/plataforma/visao-geral";
        private const string RotaOpcoes = "/api/plataforma/locadoras/opcoes";
        private const string MediaProblema = "application/problem+json";
        private const string CampoItens = "itens";
        private const string CampoTruncado = "truncado";
        private const string CampoLimite = "limite";
        private const string CampoAgora = "agora";
        private const string CampoNoPeriodo = "noPeriodo";
        private const string CampoVeiculos = "veiculos";
        private const string CampoQuantidade = "quantidade";
        private const string CampoDe = "de";
        private const string CampoAte = "ate";
        private const string LimiteCotaBaixa = "2";
        private const string TextoPeriodoMeio = "de=2026-01-01";
        private const string CpfAdminOperadora = "12345678909";
        private const string CpfAdminComum = "39053344705";
        private const string CpfAtendenteOperadora = "52998224725";
        private const string CnpjLocadoraComum = "22222222222222";
        private const string NomeLocadoraComum = "Locadora Comum";
        private const string CpfClienteDeTeste = "11144477735";
        private const string NomeClienteDeTeste = "Cliente de teste";
        private const int LimiteFolgado = 1000;

        [Fact]
        public async Task SemToken_Devolve401NasDuasRotas()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            foreach (string url in RotasDeTeste())
            {
                using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, url, null));

                Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
            }
        }

        [Fact]
        public async Task AdministradorComum_AtendenteDaOperadoraECliente_Devolve403NasDuasRotas()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string tokenAdminComum = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);
            string tokenAtendente = TokenDeFuncionario(fabrica, fabrica.AtendenteOperadora, CargoFuncionario.ATENDENTE, fabrica.EmpresaOperadora.IdEmpresa);
            string tokenCliente = TokenDeCliente(fabrica);

            foreach (string token in new[] { tokenAdminComum, tokenAtendente, tokenCliente })
            {
                foreach (string url in RotasDeTeste())
                {
                    using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, url, token));

                    Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
                    Assert.True(resposta.Headers.CacheControl?.NoStore);
                }
            }
        }

        [Fact]
        public async Task AdministradorDaOperadora_Visao_Devolve200ComNoStoreECamposDaVisao()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVisao, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.True(resposta.Headers.CacheControl?.NoStore);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.True(corpo.TryGetProperty(CampoAgora, out JsonElement agora));
            Assert.True(corpo.TryGetProperty(CampoNoPeriodo, out JsonElement noPeriodo));
            Assert.True(agora.TryGetProperty(CampoVeiculos, out JsonElement veiculos));
            Assert.Equal(JsonValueKind.Array, veiculos.ValueKind);
            Assert.True(noPeriodo.TryGetProperty("locacoes", out JsonElement locacoes));
            Assert.Equal(JsonValueKind.Object, locacoes.ValueKind);
        }

        [Fact]
        public async Task AdministradorDaOperadora_Visao_SomaOsVeiculosDaContagemDoBanco()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            StatusVeiculo situacao = Enum.GetValues<StatusVeiculo>()[0];
            fabrica.Visao.Veiculos[situacao] = 2;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVisao, token));

            JsonElement corpo = await LerJsonAsync(resposta);
            int soma = 0;

            foreach (JsonElement item in corpo.GetProperty(CampoAgora).GetProperty(CampoVeiculos).EnumerateArray())
            {
                soma += item.GetProperty(CampoQuantidade).GetInt32();
            }

            Assert.Equal(2, soma);
        }

        [Fact]
        public async Task Visao_PeriodoMeio_Devolve400ComProblemDetails()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVisao + "?" + TextoPeriodoMeio, token));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
        }

        [Fact]
        public async Task Visao_CotaDeCompras_Devolve429NaTerceiraLeitura()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            fabrica.Limites[ConstantsValues.ChaveLimiteComprasPorOperadorMinuto] = LimiteCotaBaixa;
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVisao, token));
            using HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVisao, token));
            using HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVisao, token));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
        }

        [Fact]
        public async Task Visao_MetodosQueNaoSaoGet_Devolve405()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            foreach (HttpMethod metodo in new[] { HttpMethod.Post, HttpMethod.Put, new HttpMethod("PATCH"), HttpMethod.Delete })
            {
                using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(metodo, RotaVisao, token));

                Assert.Equal(HttpStatusCode.MethodNotAllowed, resposta.StatusCode);
            }
        }

        [Fact]
        public async Task Opcoes_SemToken_Devolve401()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, null));

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        }

        [Fact]
        public async Task Opcoes_AdministradorComumAtendenteECliente_Devolve403ComNoStore()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string tokenAdminComum = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);
            string tokenAtendente = TokenDeFuncionario(fabrica, fabrica.AtendenteOperadora, CargoFuncionario.ATENDENTE, fabrica.EmpresaOperadora.IdEmpresa);
            string tokenCliente = TokenDeCliente(fabrica);

            foreach (string token in new[] { tokenAdminComum, tokenAtendente, tokenCliente })
            {
                using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, token));

                Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
                Assert.True(resposta.Headers.CacheControl?.NoStore);
            }
        }

        [Fact]
        public async Task Opcoes_AdministradorDaOperadora_Devolve200ComNoStoreETetoDe200()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Locadoras.Empresas.Add(new Empresa { IdEmpresa = 10, NomeFantasia = "Alfa", Ativo = true, Cidade = "Campinas", Uf = "SP" });
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.True(resposta.Headers.CacheControl?.NoStore);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(1, corpo.GetProperty(CampoItens).GetArrayLength());
            Assert.False(corpo.GetProperty(CampoTruncado).GetBoolean());
            Assert.Equal(ConstantsValues.LimiteOpcoesLocadoras, corpo.GetProperty(CampoLimite).GetInt32());
        }

        [Fact]
        public async Task Opcoes_Com201Locadoras_DevolveDuzentasETruncado()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            for (int id = 1; id <= ConstantsValues.LimiteOpcoesLocadoras + 1; id++)
            {
                fabrica.Locadoras.Empresas.Add(new Empresa { IdEmpresa = id, NomeFantasia = "Locadora " + id.ToString("D3", CultureInfo.InvariantCulture), Ativo = true, Cidade = "C", Uf = "SP" });
            }

            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsValues.LimiteOpcoesLocadoras, corpo.GetProperty(CampoItens).GetArrayLength());
            Assert.True(corpo.GetProperty(CampoTruncado).GetBoolean());
        }

        [Fact]
        public async Task Opcoes_CotaDeLeitura_Devolve429NaTerceiraLeitura()
        {
            using PlataformaVisaoWebFactory fabrica = new PlataformaVisaoWebFactory();
            fabrica.Limites[ConstantsValues.ChaveLimiteLeituraLocadorasPorOperadorMinuto] = LimiteCotaBaixa;
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, token));
            using HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, token));
            using HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, token));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
        }

        private static string[] RotasDeTeste()
        {
            return new[] { RotaVisao, RotaOpcoes };
        }

        private static string TokenDeFuncionario(PlataformaVisaoWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargo, int idEmpresa)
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

        /// <summary>Semeia um cliente com cadastro aprovado no repositorio de teste e devolve o token dele (sessao valida).</summary>
        private static string TokenDeCliente(PlataformaVisaoWebFactory fabrica)
        {
            Cliente clienteDeTeste = new Cliente
            {
                Nome = NomeClienteDeTeste,
                Cpf = CpfClienteDeTeste,
                SenhaHash = fabrica.HashSenhaCliente,
                StatusCadastro = StatusCadastroCliente.APROVADO
            };
            fabrica.Repositorio.AdicionarCliente(clienteDeTeste);

            JwtOptions opcoes = new JwtOptions
            {
                Emissor = AutenticacaoWebFactory.Emissor,
                Audiencia = AutenticacaoWebFactory.Audiencia,
                ExpiracaoMinutos = 120,
                Chave = fabrica.ChaveJwt
            };
            TokenService tokens = new TokenService(opcoes, new FakeLogService());
            string versaoSessao = tokens.CalcularVersaoSessao(fabrica.HashSenhaCliente);

            return tokens.GerarToken(PerfilUsuario.CLIENTE, clienteDeTeste.IdCliente, clienteDeTeste.Nome, null, versaoSessao, false, null).Token;
        }

        private static HttpRequestMessage Requisicao(HttpMethod metodo, string url, string? token)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, url);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }

        /// <summary>Servidor de teste com os repositorios da plataforma em memoria (alugueis, locadoras, vendas e visao), a operadora e uma locadora comum.</summary>
        public class PlataformaVisaoWebFactory : AutenticacaoWebFactory
        {
            public PlataformaVisaoWebFactory()
                : base(LimiteFolgado, null)
            {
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
                AtendenteOperadora = CriarFuncionario("Atendente Operadora", CpfAtendenteOperadora, CargoFuncionario.ATENDENTE, EmpresaOperadora.IdEmpresa);
                AdminComum = CriarFuncionario("Admin Comum", CpfAdminComum, CargoFuncionario.ADMINISTRADOR, EmpresaComum.IdEmpresa);
            }

            public Empresa EmpresaOperadora { get; }

            public Empresa EmpresaComum { get; }

            public Funcionario AdminOperadora { get; }

            public Funcionario AtendenteOperadora { get; }

            public Funcionario AdminComum { get; }

            /// <summary>Visao geral em memoria: a contagem de veiculos por situacao e preenchida pelo teste.</summary>
            public FakePlataformaVisaoGeralRepository Visao { get; } = new FakePlataformaVisaoGeralRepository();

            /// <summary>Locadoras em memoria (as opcoes leem desta lista).</summary>
            public FakePlataformaLocadoraRepository Locadoras { get; } = new FakePlataformaLocadoraRepository();

            /// <summary>Alugueis em memoria (a visao conta locacoes e reservas por situacao).</summary>
            public FakePlataformaAluguelRepository Alugueis { get; } = new FakePlataformaAluguelRepository();

            /// <summary>Vendas em memoria (a visao conta vendas e propostas por situacao).</summary>
            public FakePlataformaVendaRepository Vendas { get; } = new FakePlataformaVendaRepository();

            /// <summary>Limites de configuracao (cotas). Mudam antes do primeiro CreateClient; padrao folgado.</summary>
            public Dictionary<string, string?> Limites { get; } = new Dictionary<string, string?>
            {
                { ConstantsValues.ChaveLimiteComprasPorOperadorMinuto, LimiteFolgado.ToString(CultureInfo.InvariantCulture) },
                { ConstantsValues.ChaveLimiteComprasPorOperadorDia, LimiteFolgado.ToString(CultureInfo.InvariantCulture) },
                { ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraMinuto, LimiteFolgado.ToString(CultureInfo.InvariantCulture) },
                { ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraDia, LimiteFolgado.ToString(CultureInfo.InvariantCulture) },
                { ConstantsValues.ChaveLimiteLeituraLocadorasPorOperadorMinuto, LimiteFolgado.ToString(CultureInfo.InvariantCulture) }
            };

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);

                builder.ConfigureAppConfiguration((contexto, configuracao) =>
                {
                    Dictionary<string, string?> valores = new Dictionary<string, string?>();

                    foreach (KeyValuePair<string, string?> limite in Limites)
                    {
                        valores[limite.Key] = limite.Value;
                    }

                    configuracao.AddInMemoryCollection(valores);
                });

                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<IPlataformaVisaoGeralRepository>();
                    services.AddSingleton<IPlataformaVisaoGeralRepository>(Visao);
                    services.RemoveAll<IPlataformaLocadoraRepository>();
                    services.AddSingleton<IPlataformaLocadoraRepository>(Locadoras);
                    services.RemoveAll<IPlataformaAluguelRepository>();
                    services.AddSingleton<IPlataformaAluguelRepository>(Alugueis);
                    services.RemoveAll<IPlataformaVendaRepository>();
                    services.AddSingleton<IPlataformaVendaRepository>(Vendas);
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
    }
}
