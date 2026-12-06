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
using System.Linq;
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
    /// Testes HTTP da visao da plataforma nas rotas de veiculos (listagem, detalhe e troca de status) e do painel. Pipeline real,
    /// com a sessao real (funcionarios no repositorio falso). A equipe e o ADMINISTRADOR da operadora (tipo AUTOVIA); a locadora
    /// comum e o ADMINISTRADOR de outra locadora. O repositorio de veiculos e o fake, que nao filtra por locadora: o corte por
    /// locadora fica na prova SQL; aqui se prova o campo idLocadora, o 400 e o 403 do filtro, e a recusa de gravacao da equipe.
    /// </summary>
    public class ConsultaPlataformaFrotaPainelHttpTests
    {
        private const string RotaVeiculos = "/api/veiculos";
        private const string RotaPainel = "/api/painel/visao-geral";
        private const string PropIdLocadora = "idLocadora";
        private const string PropItens = "itens";
        private const string PropPlaca = "placa";
        private const string PlacaDaOperadora = "AAA1A11";
        private const string PlacaDaLocadora = "BBB2B22";
        private const int IdLocadoraEscolhida = 5;

        [Fact]
        public async Task Listagem_Equipe_SemParametro_CadaItemTrazAIdDaLocadora()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVeiculos, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(System.Net.HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(fabrica.EmpresaOperadora.IdEmpresa, IdLocadoraDoItem(corpo, PlacaDaOperadora));
            Assert.Equal(fabrica.EmpresaComum.IdEmpresa, IdLocadoraDoItem(corpo, PlacaDaLocadora));
        }

        [Fact]
        public async Task Listagem_LocadoraComum_SemParametro_NenhumItemTrazIdLocadora()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVeiculos, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(System.Net.HttpStatusCode.OK, resposta.StatusCode);
            foreach (JsonElement item in corpo.GetProperty(PropItens).EnumerateArray())
            {
                Assert.False(item.TryGetProperty(PropIdLocadora, out JsonElement _));
            }
        }

        [Fact]
        public async Task Listagem_EquipeComIdLocadoraZero_Devolve400()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVeiculos + "?idLocadora=0", token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(System.Net.HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        [Fact]
        public async Task Listagem_LocadoraComumComIdLocadora_Devolve403()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVeiculos + "?idLocadora=" + IdLocadoraEscolhida, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(System.Net.HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroFiltroLocadoraSemPermissao));
        }

        [Fact]
        public async Task Detalhe_Equipe_TrazAIdDaLocadoraDoVeiculo()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVeiculos + "/" + fabrica.IdVeiculoDaLocadora, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(System.Net.HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(fabrica.EmpresaComum.IdEmpresa, corpo.GetProperty(PropIdLocadora).GetInt32());
        }

        [Fact]
        public async Task Detalhe_LocadoraComum_NaoTrazIdLocadora()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaVeiculos + "/" + fabrica.IdVeiculoDaLocadora, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(System.Net.HttpStatusCode.OK, resposta.StatusCode);
            Assert.False(corpo.TryGetProperty(PropIdLocadora, out JsonElement _));
        }

        [Fact]
        public async Task TrocaDeStatus_Equipe_Recebe403ComMensagemEAoStatusNaoMuda()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);
            StatusVeiculo statusAntes = fabrica.Veiculos.Veiculos.Single(x => x.IdVeiculo == fabrica.IdVeiculoDaLocadora).Status;

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaVeiculos + "/" + fabrica.IdVeiculoDaLocadora + "/status", token, "{\"status\":\"MANUTENCAO\"}"));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(System.Net.HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroEquipePlataformaSomenteConsulta));
            Assert.Equal(statusAntes, fabrica.Veiculos.Veiculos.Single(x => x.IdVeiculo == fabrica.IdVeiculoDaLocadora).Status);
        }

        [Fact]
        public async Task TrocaDeStatus_GestorFrotaDeLocadora_NaoRecebeAMensagemDaEquipe()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.GestorFrotaDaLocadora, CargoFuncionario.GESTOR_FROTA, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaVeiculos + "/" + fabrica.IdVeiculoDaLocadora + "/status", token, "{\"status\":\"MANUTENCAO\"}"));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.NotEqual(System.Net.HttpStatusCode.Unauthorized, resposta.StatusCode);
            Assert.NotEqual(System.Net.HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.False(ContemMensagem(texto, ConstantsMessage.ErroEquipePlataformaSomenteConsulta));
            Assert.DoesNotContain(fabrica.LogDeTeste.Erros, (string erro) => erro.Contains(ConstantsMessage.ErroConsultarPlataformaTelas, StringComparison.Ordinal));
        }

        [Fact]
        public async Task Painel_EquipeSemParametro_Devolve200()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPainel, token));

            Assert.Equal(System.Net.HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Painel_EquipeComUmaLocadora_Devolve200()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPainel + "?idLocadora=" + fabrica.EmpresaComum.IdEmpresa, token));

            Assert.Equal(System.Net.HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Painel_EquipeComIdLocadoraZero_Devolve400()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPainel + "?idLocadora=0", token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(System.Net.HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        [Fact]
        public async Task Painel_LocadoraComumComIdLocadora_Devolve403()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPainel + "?idLocadora=" + IdLocadoraEscolhida, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(System.Net.HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroFiltroLocadoraSemPermissao));
        }

        [Fact]
        public async Task Painel_LocadoraComumSemParametro_Devolve200()
        {
            using FrotaPainelVisaoWebFactory fabrica = new FrotaPainelVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPainel, token));

            Assert.Equal(System.Net.HttpStatusCode.OK, resposta.StatusCode);
        }

        /// <summary>Id da locadora do item com a placa informada (campo idLocadora ausente devolve null).</summary>
        private static int? IdLocadoraDoItem(JsonElement corpo, string placa)
        {
            foreach (JsonElement item in corpo.GetProperty(PropItens).EnumerateArray())
            {
                if (item.GetProperty(PropPlaca).GetString() == placa && item.TryGetProperty(PropIdLocadora, out JsonElement valor))
                {
                    return valor.GetInt32();
                }
            }

            return null;
        }

        /// <summary>Confere se a mensagem aparece na resposta, aceitando a forma escapada que o System.Text.Json grava (acentos).</summary>
        private static bool ContemMensagem(string texto, string mensagem)
        {
            return texto.Contains(mensagem, StringComparison.Ordinal)
                || texto.Contains(JsonEncodedText.Encode(mensagem).Value, StringComparison.Ordinal);
        }

        private static string TokenDeFuncionario(FrotaPainelVisaoWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargoNoToken, int idEmpresaNoToken)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, cargoNoToken, versaoSessao, false, idEmpresaNoToken).Token;
        }

        private static TokenService CriarTokenService(FrotaPainelVisaoWebFactory fabrica)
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

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }
    }

    /// <summary>
    /// Servidor de teste da visao da plataforma na frota e no painel: a factory de contexto de empresa (operadora e locadora
    /// comum, com funcionarios em cada uma) mais o repositorio de veiculos em memoria (com um veiculo de cada locadora) e o
    /// repositorio do painel falso, com numeros zerados para as duas locadoras.
    /// </summary>
    public sealed class FrotaPainelVisaoWebFactory : ContextoEmpresaWebFactory
    {
        private const string CpfGestorLocadora = "52998224725";
        private const string PlacaDaOperadoraSemeada = "AAA1A11";
        private const string PlacaDaLocadoraSemeada = "BBB2B22";

        public FrotaPainelVisaoWebFactory()
        {
            Veiculos = new FakeVeiculoRepository();
            Categoria categoria = new Categoria { IdCategoria = 1, Nome = "SUV", ValorDiariaBase = 200m };
            Veiculos.RegistrarCategoria(categoria);
            Veiculos.Adicionar(CriarVeiculo(categoria, PlacaDaOperadoraSemeada, EmpresaOperadora.IdEmpresa));
            Veiculos.Adicionar(CriarVeiculo(categoria, PlacaDaLocadoraSemeada, EmpresaComum.IdEmpresa));

            IdVeiculoDaLocadora = Veiculos.Veiculos.Single(x => x.Placa == PlacaDaLocadoraSemeada).IdVeiculo;

            DadosPorEmpresa = new Dictionary<int, DadosPainelFake>
            {
                [EmpresaOperadora.IdEmpresa] = new DadosPainelFake(),
                [EmpresaComum.IdEmpresa] = new DadosPainelFake()
            };

            GestorFrotaDaLocadora = new Funcionario
            {
                Nome = "Gestor Locadora",
                Cpf = CpfGestorLocadora,
                Matricula = "M-" + CpfGestorLocadora,
                Cargo = CargoFuncionario.GESTOR_FROTA,
                Ativo = true,
                SenhaHash = HashSenhaFuncionario,
                IdEmpresa = EmpresaComum.IdEmpresa
            };
            Repositorio.AdicionarFuncionario(GestorFrotaDaLocadora);
        }

        /// <summary>Repositorio de veiculos em memoria, trocado no servidor de teste.</summary>
        public FakeVeiculoRepository Veiculos { get; }

        /// <summary>Id do veiculo semeado na locadora comum (o da listagem e do detalhe).</summary>
        public int IdVeiculoDaLocadora { get; }

        /// <summary>Numeros do painel por locadora, lidos pelo repositorio falso.</summary>
        public Dictionary<int, DadosPainelFake> DadosPorEmpresa { get; }

        /// <summary>GESTOR_FROTA da locadora comum (a politica de gestao de frota, sem ser da equipe).</summary>
        public Funcionario GestorFrotaDaLocadora { get; }

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);

            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IVeiculoRepository>();
                services.AddSingleton<IVeiculoRepository>(Veiculos);
                services.RemoveAll<IPainelRepository>();
                services.AddScoped<IPainelRepository>(provedor => new FakePainelRepository(provedor.GetRequiredService<IContextoEmpresa>(), DadosPorEmpresa));
            });
        }

        private static Veiculo CriarVeiculo(Categoria categoria, string placa, int idEmpresa)
        {
            return new Veiculo
            {
                IdCategoria = categoria.IdCategoria,
                Categoria = categoria,
                IdEmpresa = idEmpresa,
                Placa = placa,
                Chassi = "9BWZZZ377VT004251",
                Renavam = "12345678901",
                Marca = "Fiat",
                Modelo = "Toro",
                AnoFabricacao = 2022,
                AnoModelo = 2023,
                KmAtual = 1000,
                ValorDiaria = 150m,
                Status = StatusVeiculo.DISPONIVEL
            };
        }
    }
}
