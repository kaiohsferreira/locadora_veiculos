using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Interfaces;
using AutoVia.Tests.Api;
using AutoVia.Tests.DocumentosCliente;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Locacoes
{
    /// <summary>
    /// Detalhes da locacao pelo pipeline HTTP (B2): GET /api/locacoes/retirada/{idReserva} e GET /api/locacoes/{id}, sem o
    /// parametro idLocadora (o detalhe por id nao recebe o parametro). A equipe (AUTOVIA da operadora) recebe idLocadora e
    /// nomeLocadora no JSON; a locadora comum recebe 200 sem os dois campos. O fake de locacoes nao filtra por locadora, entao o
    /// corte do detalhe por locadora fica na prova SQL (ConsultaLocacaoParaDetalhe_* em VisaoPlataformaRepositoriosSqlTests).
    /// </summary>
    public class ConsultaPlataformaDetalheLocacaoHttpTests
    {
        private const string RotaRetirada = "/api/locacoes/retirada/10";
        private const string RotaDetalhe = "/api/locacoes/1";
        private const string PropriedadeIdLocadora = "idLocadora";
        private const string PropriedadeNomeLocadora = "nomeLocadora";

        [Fact]
        public async Task Equipe_Retirada_Devolve200ComIdENomeDaLocadora()
        {
            using DetalheLocacaoVisaoWebFactory fabrica = new DetalheLocacaoVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(RotaRetirada, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(fabrica.EmpresaComum.IdEmpresa, corpo.GetProperty(PropriedadeIdLocadora).GetInt32());
            Assert.Equal(fabrica.EmpresaComum.NomeFantasia, corpo.GetProperty(PropriedadeNomeLocadora).GetString());
        }

        [Fact]
        public async Task LocadoraComum_Retirada_Devolve200SemOsCamposDeLocadora()
        {
            using DetalheLocacaoVisaoWebFactory fabrica = new DetalheLocacaoVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(RotaRetirada, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.False(corpo.TryGetProperty(PropriedadeIdLocadora, out JsonElement _));
            Assert.False(corpo.TryGetProperty(PropriedadeNomeLocadora, out JsonElement _));
        }

        [Fact]
        public async Task Equipe_Detalhe_Devolve200ComIdENomeDaLocadora()
        {
            using DetalheLocacaoVisaoWebFactory fabrica = new DetalheLocacaoVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(RotaDetalhe, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(fabrica.EmpresaComum.IdEmpresa, corpo.GetProperty(PropriedadeIdLocadora).GetInt32());
            Assert.Equal(fabrica.EmpresaComum.NomeFantasia, corpo.GetProperty(PropriedadeNomeLocadora).GetString());
        }

        [Fact]
        public async Task LocadoraComum_Detalhe_Devolve200SemOsCamposDeLocadora()
        {
            using DetalheLocacaoVisaoWebFactory fabrica = new DetalheLocacaoVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(RotaDetalhe, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.False(corpo.TryGetProperty(PropriedadeIdLocadora, out JsonElement _));
            Assert.False(corpo.TryGetProperty(PropriedadeNomeLocadora, out JsonElement _));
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

        private static string TokenDeFuncionario(ContextoEmpresaWebFactory fabrica, Funcionario funcionario)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, funcionario.Cargo, versaoSessao, false, funcionario.IdEmpresa).Token;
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

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }
    }

    /// <summary>
    /// Servidor de teste do detalhe da locacao: o contexto de empresa (operadora e locadora comum) mais uma reserva CONFIRMADA
    /// (id 10) e uma locacao em aberto (id 1), ambas do veiculo da locadora comum. Documentos, armazenamento e caucao ficam em
    /// memoria, como na prova da retirada (RetiradaHttpTests); a caucao quebrada prova que a leitura sem caucao exigida nao a consulta.
    /// </summary>
    public sealed class DetalheLocacaoVisaoWebFactory : ContextoEmpresaWebFactory
    {
        private const string NomeDoCliente = "Maria da Silva";
        private const string CpfDoCliente = "12345678909";
        private const string CnhDoCliente = "12345678901";
        private const string SenhaHashInterna = "segredo-interno";
        private const string PlacaDoVeiculo = "ABC1D23";
        private const string NomeCategoria = "SUV";

        public DetalheLocacaoVisaoWebFactory()
        {
            Cliente cliente = new Cliente
            {
                IdCliente = 30, Nome = NomeDoCliente, Cpf = CpfDoCliente, CnhNumero = CnhDoCliente,
                CnhCategoria = CategoriaCnh.B, CnhValidade = new DateOnly(2030, 1, 1),
                StatusCadastro = StatusCadastroCliente.APROVADO, SenhaHash = SenhaHashInterna
            };

            Locacoes.Adicionar(CriarReserva(cliente));
            Locacoes.Adicionar(CriarLocacao(cliente));
        }

        /// <summary>Repositorio de locacoes em memoria (reserva e locacao semeadas), trocado no servidor de teste.</summary>
        public FakeLocacaoRepository Locacoes { get; } = new FakeLocacaoRepository();

        /// <summary>Documentos do cliente em memoria (nenhum enviado nesta prova).</summary>
        public FakeClienteDocumentoRepository Documentos { get; } = new FakeClienteDocumentoRepository();

        /// <summary>Armazenamento em memoria (a capa do veiculo nao e o foco desta prova).</summary>
        public FakeArmazenamentoGateway Armazenamento { get; } = new FakeArmazenamentoGateway();

        /// <summary>Gateway da caucao com a integracao quebrada: com caucao nao exigida, nenhuma destas rotas o consulta.</summary>
        public FakeCaucaoGateway Caucao { get; } = CriarCaucaoQuebrada();

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);

            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<ILocacaoRepository>();
                services.RemoveAll<IClienteDocumentoRepository>();
                services.RemoveAll<IArmazenamentoGateway>();
                services.RemoveAll<ICaucaoGateway>();
                services.AddSingleton<ILocacaoRepository>(Locacoes);
                services.AddSingleton<IClienteDocumentoRepository>(Documentos);
                services.AddSingleton<IArmazenamentoGateway>(Armazenamento);
                services.AddSingleton<ICaucaoGateway>(Caucao);
            });
        }

        private Reserva CriarReserva(Cliente cliente)
        {
            Veiculo veiculo = CriarVeiculo(40);

            return new Reserva
            {
                IdReserva = 10, IdCliente = cliente.IdCliente, Cliente = cliente, IdVeiculo = veiculo.IdVeiculo,
                DataRetiradaPrevista = new DateTime(2026, 11, 18, 9, 30, 0),
                DataDevolucaoPrevista = new DateTime(2026, 11, 19, 9, 30, 0),
                ValorEstimado = 200m, Status = StatusReserva.CONFIRMADA, Veiculo = veiculo
            };
        }

        private Locacao CriarLocacao(Cliente cliente)
        {
            Veiculo veiculo = CriarVeiculo(41);

            return new Locacao
            {
                IdLocacao = 1, IdCliente = cliente.IdCliente, IdVeiculo = veiculo.IdVeiculo, Veiculo = veiculo,
                IdFuncionario = 20, DataRetirada = DateTime.Now.AddDays(-1), DataDevolucaoPrevista = DateTime.Now.AddDays(3),
                KmSaida = 1000, ValorDiaria = 200m, Status = StatusLocacao.EM_ANDAMENTO, Cliente = cliente
            };
        }

        /// <summary>Veiculo da locadora comum (a equipe o ve pela empresa dele, a locadora comum tambem por ser a dona).</summary>
        private Veiculo CriarVeiculo(int idVeiculo)
        {
            return new Veiculo
            {
                IdVeiculo = idVeiculo, IdEmpresa = EmpresaComum.IdEmpresa, Empresa = EmpresaComum, Placa = PlacaDoVeiculo,
                Marca = "Fiat", Modelo = "Toro", KmAtual = 1500, ValorDiaria = 200m, Status = StatusVeiculo.RESERVADO,
                AnoModelo = 2024, IdCategoria = 3, Categoria = new Categoria { IdCategoria = 3, Nome = NomeCategoria }
            };
        }

        private static FakeCaucaoGateway CriarCaucaoQuebrada()
        {
            IntegrationException quebrada = new IntegrationException(ConstantsIntegration.Pagamento, ConstantsMessage.ErroCaucaoProvedorIndisponivel);

            return new FakeCaucaoGateway
            {
                ExcecaoPreAutorizacao = quebrada,
                ExcecaoConsulta = quebrada,
                ExcecaoCancelamento = quebrada,
                ExcecaoConfiguracao = quebrada
            };
        }
    }
}
