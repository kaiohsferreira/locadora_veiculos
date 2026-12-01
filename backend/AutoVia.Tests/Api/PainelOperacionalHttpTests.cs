using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Infrastructure.Services;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Rota GET /api/painel-operacional/hoje com os campos extras da tela 15 (lote 4 de 30/11/2026), pela fabrica do painel:
    /// 401 sem token, 403 para cliente, 200 para funcionario com os campos novos, e o CPF inteiro nunca no corpo.
    /// </summary>
    public class PainelOperacionalHttpTests
    {
        private const string RotaHoje = "/api/painel-operacional/hoje";
        private const string CpfInteiroDoTeste = "12345678901";
        private const string CpfMascaradoDoTeste = "123.***.***-01";
        private const string CpfComPontuacaoDoTeste = "529.982.247-25";
        private const string CpfSemPontuacaoDoTeste = "52998224725";
        private const string CpfMascaradoComPontuacaoDoTeste = "529.***.***-25";
        private const string CategoriaDoTeste = "SUV";
        private static readonly DateTime HojeDoTeste = new DateTime(2026, 11, 14, 9, 0, 0);

        /// <summary>Repositorio operacional em memoria, semeado por cada teste e entregue ao servidor pela fabrica.</summary>
        private static FakePainelOperacionalRepository CriarRepositorioOperacional()
        {
            return CriarRepositorioComCpf(CpfInteiroDoTeste);
        }

        /// <summary>Repositorio operacional em memoria com o CPF do cliente informado (E6: com ou sem pontuacao).</summary>
        private static FakePainelOperacionalRepository CriarRepositorioComCpf(string cpf)
        {
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            Categoria categoria = new Categoria { IdCategoria = 1, Nome = CategoriaDoTeste };
            Cliente cliente = new Cliente { IdCliente = 101, Nome = "Cliente Teste", Cpf = cpf };
            Veiculo veiculo = new Veiculo { IdVeiculo = 201, Placa = "ABC1234", Marca = "Marca", Modelo = "Modelo", Categoria = categoria };
            repositorio.Locacoes.Add(new Locacao
            {
                IdLocacao = 41,
                IdCliente = cliente.IdCliente,
                Cliente = cliente,
                IdVeiculo = veiculo.IdVeiculo,
                Veiculo = veiculo,
                DataRetirada = HojeDoTeste,
                DataDevolucaoPrevista = HojeDoTeste.AddDays(2),
                Status = StatusLocacao.EM_ANDAMENTO
            });

            return repositorio;
        }

        private static HttpRequestMessage Requisicao(string? token)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, RotaHoje);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }

        private static string TokenDeFuncionario(PainelWebFactory fabrica, Funcionario funcionario)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, funcionario.Cargo, versaoSessao, false, funcionario.IdEmpresa).Token;
        }

        private static string TokenDeCliente(PainelWebFactory fabrica)
        {
            TokenService tokens = CriarTokenService(fabrica);
            int idCliente = fabrica.Repositorio.Clientes[0].IdCliente;
            string versaoSessao = tokens.CalcularVersaoSessao(fabrica.HashSenhaCliente);

            return tokens.GerarToken(PerfilUsuario.CLIENTE, idCliente, "Cliente", null, versaoSessao, false, null).Token;
        }

        private static TokenService CriarTokenService(PainelWebFactory fabrica)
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

        /// <summary>Fabrica do painel com o repositorio operacional trocado pelo semeado no teste.</summary>
        private static WebApplicationFactoryDoPainel CriarFabrica(FakePainelOperacionalRepository repositorio)
        {
            PainelWebFactory fabrica = new PainelWebFactory();
            WebApplicationFactoryDoPainel comRepositorio = new WebApplicationFactoryDoPainel(fabrica.WithWebHostBuilder(builder =>
            {
                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<IPainelOperacionalRepository>();
                    services.AddSingleton<IPainelOperacionalRepository>(repositorio);
                });
            }), fabrica);

            return comRepositorio;
        }

        [Fact]
        public async Task SemToken_Devolve401()
        {
            using WebApplicationFactoryDoPainel fabrica = CriarFabrica(CriarRepositorioOperacional());
            using HttpClient cliente = fabrica.Servidor.CreateClient();

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(null));

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        }

        [Fact]
        public async Task TokenDeCliente_Devolve403()
        {
            using WebApplicationFactoryDoPainel fabrica = CriarFabrica(CriarRepositorioOperacional());
            using HttpClient cliente = fabrica.Servidor.CreateClient();

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(TokenDeCliente(fabrica.Painel)));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        /// <summary>Funcionario recebe 200 com os campos novos da raiz e dos itens; o CPF inteiro nunca aparece no corpo.</summary>
        [Fact]
        public async Task Atendente_Devolve200ComOsCamposNovosESemCpfInteiro()
        {
            using WebApplicationFactoryDoPainel fabrica = CriarFabrica(CriarRepositorioOperacional());
            using HttpClient cliente = fabrica.Servidor.CreateClient();

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(TokenDeFuncionario(fabrica.Painel, fabrica.Painel.Atendente)));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.DoesNotContain(CpfInteiroDoTeste, texto);
            using JsonDocument documento = JsonDocument.Parse(texto);
            JsonElement raiz = documento.RootElement;
            Assert.True(raiz.TryGetProperty("taxaOcupacaoPercentual", out _));
            Assert.True(raiz.TryGetProperty("veiculosLocados", out _));
            Assert.True(raiz.TryGetProperty("totalVeiculos", out _));
            Assert.Equal(1, raiz.GetProperty("vistoriasPendentes").GetInt32());
            Assert.Equal(0, raiz.GetProperty("devolucoesConcluidasHoje").GetInt32());

            JsonElement item = raiz.GetProperty("retiradas")[0];
            Assert.Equal(CategoriaDoTeste, item.GetProperty("categoriaVeiculo").GetString());
            Assert.Equal(CpfMascaradoDoTeste, item.GetProperty("cpfMascarado").GetString());
            Assert.True(item.GetProperty("vistoriaPendente").GetBoolean());
        }

        /// <summary>
        /// E6 (30/11/2026): CPF do cliente gravado COM pontuacao sai mascarado (529.***.***-25), e o CPF inteiro, com e sem
        /// pontuacao, nao aparece no corpo. (No PostgreSQL a coluna cpf tem 11 posicoes fixas; a pontuacao so chega aqui pelo
        /// repositorio de mentira, que e onde a mascara e aplicada.)
        /// </summary>
        [Fact]
        public async Task CpfGravadoComPontuacao_SaiMascarado_E_CpfInteiroNaoAparece()
        {
            using WebApplicationFactoryDoPainel fabrica = CriarFabrica(CriarRepositorioComCpf(CpfComPontuacaoDoTeste));
            using HttpClient cliente = fabrica.Servidor.CreateClient();

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(TokenDeFuncionario(fabrica.Painel, fabrica.Painel.Atendente)));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.DoesNotContain(CpfComPontuacaoDoTeste, texto);
            Assert.DoesNotContain(CpfSemPontuacaoDoTeste, texto);
            using JsonDocument documento = JsonDocument.Parse(texto);
            JsonElement item = documento.RootElement.GetProperty("retiradas")[0];
            Assert.Equal(CpfMascaradoComPontuacaoDoTeste, item.GetProperty("cpfMascarado").GetString());
        }
    }

    /// <summary>Par de fabrica usado nos testes: o servidor com o repositorio trocado e a fabrica base do painel (para os tokens).</summary>
    public sealed class WebApplicationFactoryDoPainel : IDisposable
    {
        public WebApplicationFactoryDoPainel(Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program> servidor, PainelWebFactory painel)
        {
            Servidor = servidor;
            Painel = painel;
        }

        public Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program> Servidor { get; }

        public PainelWebFactory Painel { get; }

        public void Dispose()
        {
            Servidor.Dispose();
            Painel.Dispose();
        }
    }
}
