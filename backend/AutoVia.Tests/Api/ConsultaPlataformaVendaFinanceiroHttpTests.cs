using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System;
using System.Collections.Generic;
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
    /// Rotas da venda (negociacoes, resumo e detalhe) e do painel financeiro (indicadores e titulos) na visao da plataforma
    /// (B3): a equipe ve as locadoras com o parametro opcional e o id da locadora nas linhas; o parametro invalido da 400; o
    /// parametro de locadora comum da 403; cargo da equipe sem a politica e cliente da 403; a locadora comum ve como hoje, sem
    /// os campos novos. O fake de venda nao filtra por locadora (o corte fica na prova de SQL); a visao e ligada pelo atributo
    /// real e o fake so reproduz o que o repositorio faz na visao.
    /// </summary>
    public class ConsultaPlataformaVendaFinanceiroHttpTests
    {
        private const string RotaNegociacoes = "/api/vendas/negociacoes";
        private const string RotaResumo = "/api/vendas/negociacoes/resumo";
        private const string RotaVenda = "/api/vendas/1";
        private const string RotaIndicadores = "/api/painel/financeiro";
        private const string RotaTitulos = "/api/painel/financeiro/titulos";
        private const string PropIdLocadora = "idLocadora";
        private const string PropNomeLocadora = "nomeLocadora";
        private const int IdLocadoraEscolhida = 5;
        private const int IdLocadoraZero = 0;

        [Fact]
        public async Task Negociacoes_Equipe_SemFiltro_Devolve200ComALocadoraDeCadaLinha()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Vendas.VisaoDaPlataformaSimulada = true;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaNegociacoes, token, null));
            JsonElement corpo = await LerJsonAsync(resposta);
            List<int> locadoras = IdsDeLocadora(corpo);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Contains(fabrica.EmpresaComum.IdEmpresa, locadoras);
            Assert.Contains(fabrica.EmpresaOperadora.IdEmpresa, locadoras);
            Assert.Contains(fabrica.EmpresaComum.NomeFantasia, await resposta.Content.ReadAsStringAsync());
        }

        [Fact]
        public async Task Negociacoes_Equipe_ComIdLocadora_Devolve200()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Vendas.VisaoDaPlataformaSimulada = true;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaNegociacoes, token, "?idLocadora=" + IdLocadoraEscolhida));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Negociacoes_Equipe_ComIdLocadoraZero_Devolve400ComMensagemDeIdInvalido()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Vendas.VisaoDaPlataformaSimulada = true;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaNegociacoes, token, "?idLocadora=" + IdLocadoraZero));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        [Fact]
        public async Task Negociacoes_LocadoraComum_ComIdLocadora_Devolve403ComMensagemDeSemPermissao()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaNegociacoes, token, "?idLocadora=" + IdLocadoraEscolhida));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroFiltroLocadoraSemPermissao));
        }

        [Fact]
        public async Task Negociacoes_LocadoraComum_SemFiltro_Devolve200SemOsCamposDeLocadora()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Vendas.IdEmpresaDoContexto = fabrica.EmpresaComum.IdEmpresa;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaNegociacoes, token, null));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.DoesNotContain(PropIdLocadora, texto);
            Assert.DoesNotContain(PropNomeLocadora, texto);
        }

        [Fact]
        public async Task Negociacoes_CargoDaEquipeSemAPolitica_Devolve403()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Vendas.VisaoDaPlataformaSimulada = true;
            string token = TokenDeFuncionario(fabrica, fabrica.AtendenteOperadora, CargoFuncionario.ATENDENTE, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaNegociacoes, token, null));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        [Fact]
        public async Task Negociacoes_Cliente_Devolve403()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaNegociacoes, TokenDeCliente(fabrica), null));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        [Fact]
        public async Task Resumo_Equipe_SemFiltro_Devolve200()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Vendas.VisaoDaPlataformaSimulada = true;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaResumo, token, null));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Resumo_Equipe_ComIdLocadoraZero_Devolve400()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Vendas.VisaoDaPlataformaSimulada = true;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaResumo, token, "?idLocadora=" + IdLocadoraZero));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        [Fact]
        public async Task Resumo_LocadoraComum_SemIdLocadora_Devolve200()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Vendas.IdEmpresaDoContexto = fabrica.EmpresaComum.IdEmpresa;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaResumo, token, null));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Resumo_LocadoraComum_ComIdLocadora_Devolve403()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaResumo, token, "?idLocadora=" + IdLocadoraEscolhida));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        [Fact]
        public async Task Venda_Equipe_Detalhe_Devolve200ComALocadoraDaVenda()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Vendas.VisaoDaPlataformaSimulada = true;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVenda, token, null));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Contains(fabrica.EmpresaComum.IdEmpresa, IdsDeLocadora(corpo));
            Assert.True(ContemNome(corpo, PropNomeLocadora));
        }

        [Fact]
        public async Task Venda_LocadoraComum_Detalhe_Devolve200SemOsCamposDeLocadora()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Vendas.IdEmpresaDoContexto = fabrica.EmpresaComum.IdEmpresa;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVenda, token, null));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.DoesNotContain(PropIdLocadora, texto);
            Assert.DoesNotContain(PropNomeLocadora, texto);
        }

        [Fact]
        public async Task Indicadores_Equipe_SemFiltro_Devolve200()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaIndicadores, token, null));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Indicadores_Equipe_ComIdLocadoraZero_Devolve400()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaIndicadores, token, "?idLocadora=" + IdLocadoraZero));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        [Fact]
        public async Task Indicadores_LocadoraComum_ComIdLocadora_Devolve403()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaIndicadores, token, "?idLocadora=" + IdLocadoraEscolhida));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        [Fact]
        public async Task Indicadores_LocadoraComum_SemFiltro_Devolve200()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaIndicadores, token, null));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.DoesNotContain(PropIdLocadora, texto);
        }

        [Fact]
        public async Task Titulos_Equipe_SemFiltro_Devolve200()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaTitulos, token, null));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Titulos_LocadoraComum_ComIdLocadora_Devolve403()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaTitulos, token, "?idLocadora=" + IdLocadoraEscolhida));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        [Fact]
        public async Task Titulos_LocadoraComum_SemFiltro_Devolve200SemOCampoDeLocadora()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaTitulos, token, null));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.DoesNotContain(PropIdLocadora, texto);
            Assert.DoesNotContain(PropNomeLocadora, texto);
        }

        [Fact]
        public async Task Titulos_Equipe_ComIdLocadoraZero_Devolve400ComMensagemDeIdInvalido()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaTitulos, token, "?idLocadora=" + IdLocadoraZero));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        [Fact]
        public async Task Titulos_Cliente_Devolve403()
        {
            using VendaFinanceiroVisaoWebFactory fabrica = new VendaFinanceiroVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaTitulos, TokenDeCliente(fabrica), null));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        /// <summary>Todos os valores da propriedade idLocadora do corpo (em qualquer nivel), para conferir as linhas da equipe.</summary>
        private static List<int> IdsDeLocadora(JsonElement elemento)
        {
            List<int> ids = new List<int>();
            ColetarIdsDeLocadora(elemento, ids);

            return ids;
        }

        private static void ColetarIdsDeLocadora(JsonElement elemento, List<int> ids)
        {
            if (elemento.ValueKind == JsonValueKind.Object)
            {
                foreach (JsonProperty propriedade in elemento.EnumerateObject())
                {
                    if (propriedade.Name == PropIdLocadora && propriedade.Value.ValueKind == JsonValueKind.Number)
                    {
                        ids.Add(propriedade.Value.GetInt32());
                    }

                    ColetarIdsDeLocadora(propriedade.Value, ids);
                }
            }
            else if (elemento.ValueKind == JsonValueKind.Array)
            {
                foreach (JsonElement item in elemento.EnumerateArray())
                {
                    ColetarIdsDeLocadora(item, ids);
                }
            }
        }

        /// <summary>Verdadeiro quando alguma propriedade com esse nome aparece em qualquer nivel do corpo.</summary>
        private static bool ContemNome(JsonElement elemento, string nome)
        {
            if (elemento.ValueKind == JsonValueKind.Object)
            {
                foreach (JsonProperty propriedade in elemento.EnumerateObject())
                {
                    if (propriedade.Name == nome || ContemNome(propriedade.Value, nome))
                    {
                        return true;
                    }
                }
            }
            else if (elemento.ValueKind == JsonValueKind.Array)
            {
                foreach (JsonElement item in elemento.EnumerateArray())
                {
                    if (ContemNome(item, nome))
                    {
                        return true;
                    }
                }
            }

            return false;
        }

        private static bool ContemMensagem(string texto, string mensagem)
        {
            return texto.Contains(mensagem, StringComparison.Ordinal)
                || texto.Contains(JsonEncodedText.Encode(mensagem).Value, StringComparison.Ordinal);
        }

        private static HttpRequestMessage Requisicao(HttpMethod metodo, string rota, string? token, string? query)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, rota + (query ?? string.Empty));

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }

        private static string TokenDeFuncionario(VendaFinanceiroVisaoWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargoNoToken, int idEmpresaNoToken)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, cargoNoToken, versaoSessao, false, idEmpresaNoToken).Token;
        }

        private static string TokenDeCliente(VendaFinanceiroVisaoWebFactory fabrica)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(fabrica.HashSenhaCliente);

            return tokens.GerarToken(PerfilUsuario.CLIENTE, fabrica.Repositorio.Clientes[0].IdCliente, "Cliente", null, versaoSessao, false, null).Token;
        }

        private static TokenService CriarTokenService(VendaFinanceiroVisaoWebFactory fabrica)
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

    /// <summary>
    /// Servidor de teste da venda e do painel financeiro na visao da plataforma: a factory de contexto de empresa (operadora e
    /// locadora comum), com a venda em memoria (uma venda da locadora comum e propostas das duas locadoras), o painel financeiro
    /// falso da operadora e o relogio fixo.
    /// </summary>
    public sealed class VendaFinanceiroVisaoWebFactory : ContextoEmpresaWebFactory
    {
        private const int IdCliente = 1;
        private const int IdFuncionarioVendedor = 1;
        private const int IdVeiculoDaLocadora = 1;
        private const int IdVeiculoDaOperadora = 2;
        private const int IdVeiculoVendido = 3;
        private const int IdPropostaDaLocadora = 1;
        private const int IdPropostaDaOperadora = 2;
        private const int IdPropostaAceita = 3;
        private static readonly DateTime MomentoDoTeste = new DateTime(2026, 12, 4, 10, 0, 0);

        public VendaFinanceiroVisaoWebFactory()
        {
            Vendas = new FakeVendaRepository();
            Vendas.Clientes.Add(new Cliente { IdCliente = IdCliente, Nome = "Maria Cliente", Cpf = "12345678909" });
            Vendas.Funcionarios.Add(new Funcionario { IdFuncionario = IdFuncionarioVendedor, Nome = "Ana Souza" });
            Vendas.Veiculos.Add(CriarVeiculo(IdVeiculoDaLocadora, EmpresaComum, StatusVeiculo.DISPONIVEL, 100000m));
            Vendas.Veiculos.Add(CriarVeiculo(IdVeiculoDaOperadora, EmpresaOperadora, StatusVeiculo.DISPONIVEL, 90000m));
            Vendas.Veiculos.Add(CriarVeiculo(IdVeiculoVendido, EmpresaComum, StatusVeiculo.VENDIDO, null));
            Vendas.Propostas.Add(CriarProposta(IdPropostaDaLocadora, IdVeiculoDaLocadora, StatusPropostaCompra.ENVIADA));
            Vendas.Propostas.Add(CriarProposta(IdPropostaDaOperadora, IdVeiculoDaOperadora, StatusPropostaCompra.ENVIADA));
            Vendas.Propostas.Add(CriarProposta(IdPropostaAceita, IdVeiculoVendido, StatusPropostaCompra.ACEITA));
            Vendas.AdicionarVenda(new Venda
            {
                IdVeiculo = IdVeiculoVendido,
                IdCliente = IdCliente,
                IdFuncionario = IdFuncionarioVendedor,
                DataVenda = new DateOnly(2026, 11, 30),
                ValorVenda = 104500m,
                FormaPagamento = FormaPagamentoVenda.A_VISTA,
                NumeroNotaFiscal = null,
                StatusDocumentacao = StatusDocumentacaoVenda.PENDENTE,
                CreatedAt = MomentoDoTeste,
                UpdatedAt = MomentoDoTeste
            });
        }

        /// <summary>Repositorio de venda em memoria, com as duas locadoras semeadas.</summary>
        public FakeVendaRepository Vendas { get; }

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);

            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IVendaRepository>();
                services.AddSingleton<IVendaRepository>(Vendas);
                services.RemoveAll<IPainelFinanceiroRepository>();
                services.AddSingleton<IPainelFinanceiroRepository>(new FakePainelFinanceiroRepository(ContextoEmpresaDeTeste.Criar(EmpresaOperadora.IdEmpresa), new Dictionary<int, List<Pagamento>>()));
                services.RemoveAll<IRelogio>();
                services.AddSingleton<IRelogio>(new FakeRelogio(MomentoDoTeste));
            });
        }

        private static Veiculo CriarVeiculo(int id, Empresa empresa, StatusVeiculo status, decimal? valorVenda)
        {
            return new Veiculo
            {
                IdVeiculo = id,
                IdEmpresa = empresa.IdEmpresa,
                Empresa = empresa,
                Placa = "ABC1D2" + id.ToString(System.Globalization.CultureInfo.InvariantCulture),
                Marca = "Jeep",
                Modelo = "Renegade",
                AnoFabricacao = 2022,
                AnoModelo = 2023,
                Cor = "Preto",
                Status = status,
                ValorVenda = valorVenda
            };
        }

        private static PropostaCompra CriarProposta(int id, int idVeiculo, StatusPropostaCompra status)
        {
            return new PropostaCompra
            {
                IdPropostaCompra = id,
                IdVeiculo = idVeiculo,
                IdCliente = IdCliente,
                ValorVenda = 104500m,
                ValorEntrada = 31350m,
                NumeroParcelas = 48,
                ValorParcela = 1523.95m,
                ValorUltimaParcela = 1524.15m,
                Status = status,
                CreatedAt = MomentoDoTeste.AddDays(-id)
            };
        }
    }
}
