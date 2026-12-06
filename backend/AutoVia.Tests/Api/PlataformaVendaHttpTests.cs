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
    /// Rotas de vendas e de propostas da plataforma por HTTP (servidor em memoria; repositorio de vendas trocado por fake): 401
    /// sem token, 403 para cliente, funcionario comum e atendente da operadora, 200 com no-store para o administrador da
    /// operadora, a rota de propostas sem cair no detalhe por id, 400 para pagina 6, 404 do detalhe com a mensagem da constante,
    /// 429 da politica de consulta e o enum de filtro so pelo nome exato (numero, lista e caixa diferente dao 400). Nada chega
    /// ao PostgreSQL.
    /// </summary>
    public class PlataformaVendaHttpTests
    {
        private const string RotaVendas = "/api/plataforma/vendas";
        private const string RotaPropostas = "/api/plataforma/vendas/propostas";
        private const string RotaLocadoras = "/api/plataforma/locadoras";
        private const string LimiteCotaBaixa = "2";
        private const string CampoItens = "itens";
        private const string CampoDetail = "detail";
        private const string MediaProblema = "application/problem+json";
        private const string ChaveLimiteConsulta = "Plataforma:LimiteConsultaPorMinuto";
        private const string ChaveLimiteEscrita = "Plataforma:LimiteEscritaPorMinuto";
        private const string FiltroEstagio = "estagio";
        private const int LimiteFolgado = 1000;
        private const int LimiteConsultaBaixo = 2;
        private const int IdVendaInexistente = 999;
        private const string CpfAdminOperadora = "12345678909";
        private const string CpfAdminComum = "39053344705";
        private const string CpfAtendenteOperadora = "52998224725";
        private const string CnpjLocadoraComum = "22222222222222";
        private const string NomeLocadoraComum = "Locadora Comum";
        private const string CpfClienteDeTeste = "11144477735";
        private const string NomeClienteDeTeste = "Cliente de teste";
        private const string PlacaDeTeste = "ABC1D23";
        private const int IdDetalheTeste = 1;

        [Fact]
        public async Task SemToken_Devolve401NasQuatroRotas()
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            foreach (string url in RotasDeTeste())
            {
                HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, url, null));

                Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
            }
        }

        [Fact]
        public async Task AdministradorDeLocadoraComum_Devolve403NasQuatroRotas()
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            foreach (string url in RotasDeTeste())
            {
                HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, url, token));

                Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            }
        }

        [Fact]
        public async Task AtendenteDaOperadora_Devolve403NasQuatroRotas()
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AtendenteOperadora, CargoFuncionario.ATENDENTE, fabrica.EmpresaOperadora.IdEmpresa);

            foreach (string url in RotasDeTeste())
            {
                HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, url, token));

                Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            }
        }

        /// <summary>Cliente com sessao valida (cadastro aprovado no repositorio de teste) recebe 403 nas quatro rotas, com no-store.</summary>
        [Fact]
        public async Task ClienteComSessaoValida_Devolve403ComNoStoreNasQuatroRotas()
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeCliente(fabrica);

            foreach (string url in RotasDeTeste())
            {
                using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, url, token));

                Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
                Assert.True(resposta.Headers.CacheControl?.NoStore);
            }
        }

        [Fact]
        public async Task AdministradorDaOperadora_ListaDeVendasDevolve200ComNoStore()
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Plataforma.Vendas.Add(CriarLinhaVenda(7));
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVendas, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.True(resposta.Headers.CacheControl?.NoStore);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(1, corpo.GetProperty(CampoItens).GetArrayLength());
        }

        /// <summary>A rota de propostas e a lista, nao o detalhe por id: responde a lista com "itens" (nunca 400 de id invalido).</summary>
        [Fact]
        public async Task RotaDePropostas_NaoCaiNoDetalhePorId()
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPropostas, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(0, corpo.GetProperty(CampoItens).GetArrayLength());
        }

        /// <summary>Pagina 6 (acima do teto de cinco) responde 400 com ProblemDetails.</summary>
        [Fact]
        public async Task PaginaSeis_Devolve400ComProblemDetails()
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVendas + "?pagina=6", token));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
        }

        /// <summary>Detalhe inexistente: 404 com a mensagem da constante e com no-store.</summary>
        [Fact]
        public async Task DetalheInexistente_Devolve404ComMensagemDaConstante()
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVendas + "/" + IdVendaInexistente.ToString(CultureInfo.InvariantCulture), token));

            Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
            Assert.True(resposta.Headers.CacheControl?.NoStore);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroVendaNaoEncontrada, corpo.GetProperty(CampoDetail).GetString());
        }

        /// <summary>Politica de consulta: com o limite baixo, a terceira consulta no minuto responde 429.</summary>
        [Fact]
        public async Task LimiteDeConsulta_Devolve429NaTerceiraChamada()
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory(LimiteConsultaBaixo);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpStatusCode ultimo = HttpStatusCode.OK;

            for (int i = 0; i < LimiteConsultaBaixo + 1; i++)
            {
                using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVendas, token));
                ultimo = resposta.StatusCode;
            }

            Assert.Equal(HttpStatusCode.TooManyRequests, ultimo);
        }

        /// <summary>Enum de filtro so pelo nome exato: o nome certo passa (200) e o numero, a lista e a caixa diferente dao 400.</summary>
        [Fact]
        public async Task EnumDeFiltro_SoNomeExatoPassa()
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage nomeExato = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVendas + "?" + FiltroEstagio + "=CONCLUIDA", token));
            using HttpResponseMessage numero = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVendas + "?" + FiltroEstagio + "=1", token));
            using HttpResponseMessage lista = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVendas + "?" + FiltroEstagio + "=PENDENTE,CONCLUIDA", token));
            using HttpResponseMessage caixa = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVendas + "?" + FiltroEstagio + "=concluida", token));

            Assert.Equal(HttpStatusCode.OK, nomeExato.StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, numero.StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, lista.StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, caixa.StatusCode);
            Assert.Contains(fabrica.Plataforma.ConsultasVendas, (PlataformaVendaConsulta consulta) => consulta.Estagio == StatusDocumentacaoVenda.CONCLUIDA);
        }

        /// <summary>Metodo que nao e GET nas rotas de vendas e propostas (lista e detalhe) responde 405 com o administrador da operadora.</summary>
        [Theory]
        [InlineData(RotaVendas, "POST")]
        [InlineData(RotaVendas, "PUT")]
        [InlineData(RotaVendas, "PATCH")]
        [InlineData(RotaVendas, "DELETE")]
        [InlineData(RotaVendas + "/1", "POST")]
        [InlineData(RotaVendas + "/1", "PUT")]
        [InlineData(RotaVendas + "/1", "PATCH")]
        [InlineData(RotaVendas + "/1", "DELETE")]
        [InlineData(RotaPropostas, "POST")]
        [InlineData(RotaPropostas, "PUT")]
        [InlineData(RotaPropostas, "PATCH")]
        [InlineData(RotaPropostas, "DELETE")]
        [InlineData(RotaPropostas + "/1", "POST")]
        [InlineData(RotaPropostas + "/1", "PUT")]
        [InlineData(RotaPropostas + "/1", "PATCH")]
        [InlineData(RotaPropostas + "/1", "DELETE")]
        public async Task VendasEPropostas_MetodoQueNaoEhGet_Devolve405(string url, string metodo)
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(new HttpMethod(metodo), url, token));

            Assert.Equal(HttpStatusCode.MethodNotAllowed, resposta.StatusCode);
            Assert.Contains(HttpMethod.Get.Method, resposta.Content.Headers.Allow);
            Assert.DoesNotContain(metodo, resposta.Content.Headers.Allow);
        }

        /// <summary>Cota do operador (minuto) de 2 nos detalhes (venda e proposta): a terceira leitura do detalhe responde 429 e Locadoras segue 200.</summary>
        [Theory]
        [InlineData(RotaVendas)]
        [InlineData(RotaPropostas)]
        public async Task CotaDoOperadorPorMinuto_Devolve429NosDetalhes(string rotaLista)
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory();
            fabrica.LimitesCompras[ConstantsValues.ChaveLimiteComprasPorOperadorMinuto] = LimiteCotaBaixa;
            SemearDetalheTeste(fabrica, rotaLista);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);
            string urlDetalhe = RotaDoDetalheTeste(rotaLista);

            using HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));
            using HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));
            using HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));
            using HttpResponseMessage locadoras = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, locadoras.StatusCode);
        }

        /// <summary>Politica de consulta com limite baixo nos detalhes (venda e proposta): a terceira leitura do detalhe responde 429.</summary>
        [Theory]
        [InlineData(RotaVendas)]
        [InlineData(RotaPropostas)]
        public async Task Limite429_NosDetalhes_EhRealPelaPolitica(string rotaLista)
        {
            using PlataformaVendaWebFactory fabrica = new PlataformaVendaWebFactory(LimiteConsultaBaixo);
            SemearDetalheTeste(fabrica, rotaLista);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);
            string urlDetalhe = RotaDoDetalheTeste(rotaLista);

            using HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));
            using HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));
            using HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
        }

        private static string[] RotasDeTeste()
        {
            return new[] { RotaVendas, RotaVendas + "/1", RotaPropostas, RotaPropostas + "/1" };
        }

        /// <summary>Monta a rota do detalhe de teste a partir da rota da lista (uma unica concatenacao).</summary>
        private static string RotaDoDetalheTeste(string rotaLista)
        {
            return rotaLista + "/" + IdDetalheTeste.ToString(CultureInfo.InvariantCulture);
        }

        /// <summary>Semeia o detalhe de teste da lista informada: venda para a rota de vendas, proposta para a de propostas.</summary>
        private static void SemearDetalheTeste(PlataformaVendaWebFactory fabrica, string rotaLista)
        {
            if (rotaLista == RotaVendas)
            {
                fabrica.Plataforma.DetalhesVendas[IdDetalheTeste] = CriarDetalheVenda(IdDetalheTeste);
            }
            else
            {
                fabrica.Plataforma.DetalhesPropostas[IdDetalheTeste] = CriarDetalheProposta(IdDetalheTeste);
            }
        }

        private static PlataformaVendaDetalheLinha CriarDetalheVenda(int id)
        {
            return new PlataformaVendaDetalheLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdVenda = id,
                AnoModelo = 2024,
                DataVenda = new DateOnly(2026, 6, 1),
                FormaPagamento = FormaPagamentoVenda.FINANCIAMENTO,
                StatusDocumentacao = StatusDocumentacaoVenda.CONCLUIDA,
                ValorVenda = 987.65m,
                Cor = "Branca",
                Placa = PlacaDeTeste,
                StatusVeiculo = StatusVeiculo.DISPONIVEL
            };
        }

        private static PlataformaPropostaDetalheLinha CriarDetalheProposta(int id)
        {
            return new PlataformaPropostaDetalheLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdPropostaCompra = id,
                AnoModelo = 2024,
                DataProposta = new DateTime(2026, 6, 2, 9, 0, 0),
                Situacao = StatusPropostaCompra.ENVIADA,
                ValorVenda = 987.65m,
                ValorEntrada = 123.45m,
                NumeroParcelas = 12,
                ValorParcela = 67.89m,
                Cor = "Branca",
                Placa = PlacaDeTeste,
                ValorUltimaParcela = 85m,
                StatusVeiculo = StatusVeiculo.DISPONIVEL
            };
        }

        private static PlataformaVendaLinha CriarLinhaVenda(int id)
        {
            return new PlataformaVendaLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdVenda = id,
                AnoModelo = 2024,
                DataVenda = new DateOnly(2026, 6, 1),
                FormaPagamento = FormaPagamentoVenda.FINANCIAMENTO,
                StatusDocumentacao = StatusDocumentacaoVenda.CONCLUIDA,
                ValorVenda = 45000m
            };
        }

        private static string TokenDeFuncionario(PlataformaVendaWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargo, int idEmpresa)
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
        private static string TokenDeCliente(PlataformaVendaWebFactory fabrica)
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

        /// <summary>Servidor de teste com o repositorio de vendas em memoria, a operadora e uma locadora comum.</summary>
        public class PlataformaVendaWebFactory : AutenticacaoWebFactory
        {
            private readonly int? _limiteConsulta;

            public PlataformaVendaWebFactory()
                : this(LimiteFolgado)
            {
            }

            /// <summary>Limite por minuto da politica de consulta; nulo = a chave nao e configurada (vale o padrao).</summary>
            public PlataformaVendaWebFactory(int? limiteConsulta)
                : base(LimiteFolgado, null)
            {
                _limiteConsulta = limiteConsulta;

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

            /// <summary>Repositorio de vendas e propostas em memoria, trocado no servidor de teste.</summary>
            public FakePlataformaVendaRepository Plataforma { get; } = new FakePlataformaVendaRepository();

            /// <summary>Limites da particao de compras (chaves de configuracao). Padrao folgado.</summary>
            public Dictionary<string, string?> LimitesCompras { get; } = new Dictionary<string, string?>
            {
                { ConstantsValues.ChaveLimiteComprasPorOperadorMinuto, LimiteFolgado.ToString(CultureInfo.InvariantCulture) },
                { ConstantsValues.ChaveLimiteComprasPorOperadorDia, LimiteFolgado.ToString(CultureInfo.InvariantCulture) },
                { ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraMinuto, LimiteFolgado.ToString(CultureInfo.InvariantCulture) },
                { ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraDia, LimiteFolgado.ToString(CultureInfo.InvariantCulture) }
            };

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

                    valores[ChaveLimiteEscrita] = LimiteFolgado.ToString(CultureInfo.InvariantCulture);

                    foreach (KeyValuePair<string, string?> limite in LimitesCompras)
                    {
                        valores[limite.Key] = limite.Value;
                    }

                    configuracao.AddInMemoryCollection(valores);
                });

                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<IPlataformaVendaRepository>();
                    services.AddSingleton<IPlataformaVendaRepository>(Plataforma);
                    services.RemoveAll<IPlataformaLocadoraRepository>();
                    services.AddSingleton<IPlataformaLocadoraRepository>(new FakePlataformaLocadoraRepository());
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
