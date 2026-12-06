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
    /// Rota GET /api/painel-operacional/hoje na visao da plataforma (B2): a equipe ve as duas locadoras sem o parametro e uma
    /// locadora com idLocadora; o parametro invalido da 400 e o de locadora comum da 403; a locadora comum ve o painel como
    /// hoje, sem os campos novos. O corte por locadora no SQL fica na prova de SQL (o fake de painel nao filtra por locadora).
    /// </summary>
    public class ConsultaPlataformaPainelDoDiaHttpTests
    {
        private const string RotaPainelDoDia = "/api/painel-operacional/hoje";
        private const string PropItens = "retiradas";
        private const string PropIdLocadora = "idLocadora";
        private const string PlacaDaLocadoraSemeada = "BBB2B22";
        private const string PlacaDaOperadoraSemeada = "AAA1A11";
        private const int IdLocadoraEscolhida = 5;
        private static readonly DateTime HojeDoTeste = new DateTime(2026, 12, 4, 9, 0, 0);

        [Fact]
        public async Task Equipe_SemParametro_Devolve200ComAIdDaLocadoraDeCadaItem()
        {
            using PainelDoDiaVisaoWebFactory fabrica = new PainelDoDiaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(token, null));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(fabrica.EmpresaComum.IdEmpresa, IdLocadoraDoItem(corpo, PlacaDaLocadoraSemeada));
            Assert.Equal(fabrica.EmpresaOperadora.IdEmpresa, IdLocadoraDoItem(corpo, PlacaDaOperadoraSemeada));
        }

        [Fact]
        public async Task Equipe_ComIdLocadora_Devolve200()
        {
            using PainelDoDiaVisaoWebFactory fabrica = new PainelDoDiaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(token, "?idLocadora=" + fabrica.EmpresaComum.IdEmpresa));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Equipe_ComIdLocadoraZero_Devolve400ComMensagemDeIdInvalido()
        {
            using PainelDoDiaVisaoWebFactory fabrica = new PainelDoDiaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(token, "?idLocadora=0"));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        [Fact]
        public async Task LocadoraComum_ComIdLocadora_Devolve403ComMensagemDeSemPermissao()
        {
            using PainelDoDiaVisaoWebFactory fabrica = new PainelDoDiaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(token, "?idLocadora=" + IdLocadoraEscolhida));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroFiltroLocadoraSemPermissao));
        }

        [Fact]
        public async Task LocadoraComum_SemParametro_Devolve200SemOsCamposDeLocadora()
        {
            using PainelDoDiaVisaoWebFactory fabrica = new PainelDoDiaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(token, null));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.DoesNotContain(PropIdLocadora, texto);
            Assert.DoesNotContain("ListasCortadas", texto);
            Assert.DoesNotContain("RetiradasTotal", texto);
        }

        [Fact]
        public async Task Cliente_Devolve403()
        {
            using PainelDoDiaVisaoWebFactory fabrica = new PainelDoDiaVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(TokenDeCliente(fabrica), null));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        /// <summary>Id da locadora do item com a placa informada na lista de retiradas (campo ausente devolve null).</summary>
        private static int? IdLocadoraDoItem(JsonElement corpo, string placa)
        {
            foreach (JsonElement item in corpo.GetProperty(PropItens).EnumerateArray())
            {
                if (item.GetProperty("placa").GetString() == placa && item.TryGetProperty(PropIdLocadora, out JsonElement valor))
                {
                    return valor.GetInt32();
                }
            }

            return null;
        }

        private static bool ContemMensagem(string texto, string mensagem)
        {
            return texto.Contains(mensagem, StringComparison.Ordinal)
                || texto.Contains(JsonEncodedText.Encode(mensagem).Value, StringComparison.Ordinal);
        }

        private static HttpRequestMessage Requisicao(string? token, string? query)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, RotaPainelDoDia + (query ?? string.Empty));

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }

        private static string TokenDeFuncionario(PainelDoDiaVisaoWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargoNoToken, int idEmpresaNoToken)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, cargoNoToken, versaoSessao, false, idEmpresaNoToken).Token;
        }

        private static string TokenDeCliente(PainelDoDiaVisaoWebFactory fabrica)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(fabrica.HashSenhaCliente);

            return tokens.GerarToken(PerfilUsuario.CLIENTE, fabrica.Repositorio.Clientes[0].IdCliente, "Cliente", null, versaoSessao, false, null).Token;
        }

        private static TokenService CriarTokenService(PainelDoDiaVisaoWebFactory fabrica)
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
    /// Servidor de teste do painel do dia na visao da plataforma: a factory de contexto de empresa (operadora e locadora comum) mais
    /// o repositorio operacional em memoria com uma locacao de cada locadora, e o repositorio de numeros do painel falso.
    /// </summary>
    public sealed class PainelDoDiaVisaoWebFactory : ContextoEmpresaWebFactory
    {
        private const string PlacaDaOperadora = "AAA1A11";
        private const string PlacaDaLocadora = "BBB2B22";
        private static readonly DateTime HojeDoTeste = new DateTime(2026, 12, 4, 9, 0, 0);

        public PainelDoDiaVisaoWebFactory()
        {
            Operacional = new FakePainelOperacionalRepository();
            Operacional.Reservas.Add(CriarReserva(31, PlacaDaOperadora, EmpresaOperadora));
            Operacional.Reservas.Add(CriarReserva(32, PlacaDaLocadora, EmpresaComum));

            DadosPorEmpresa = new Dictionary<int, DadosPainelFake>
            {
                [EmpresaOperadora.IdEmpresa] = new DadosPainelFake(),
                [EmpresaComum.IdEmpresa] = new DadosPainelFake()
            };
        }

        public FakePainelOperacionalRepository Operacional { get; }

        public Dictionary<int, DadosPainelFake> DadosPorEmpresa { get; }

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);

            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IRelogio>();
                services.AddSingleton<IRelogio>(new FakeRelogio(HojeDoTeste));
                services.RemoveAll<IPainelOperacionalRepository>();
                services.AddSingleton<IPainelOperacionalRepository>(Operacional);
                services.RemoveAll<IPainelRepository>();
                services.AddScoped<IPainelRepository>(provedor => new FakePainelRepository(provedor.GetRequiredService<IContextoEmpresa>(), DadosPorEmpresa));
            });
        }

        private Reserva CriarReserva(int idReserva, string placa, Empresa empresa)
        {
            Cliente cliente = new Cliente { IdCliente = 101, Nome = "Cliente Teste", Cpf = "52998224725" };
            Categoria categoria = new Categoria { IdCategoria = 1, Nome = "SUV" };
            Veiculo veiculo = new Veiculo
            {
                IdVeiculo = idReserva + 200,
                IdEmpresa = empresa.IdEmpresa,
                Empresa = empresa,
                Placa = placa,
                Marca = "Marca",
                Modelo = "Modelo",
                Categoria = categoria
            };

            return new Reserva
            {
                IdReserva = idReserva,
                IdCliente = cliente.IdCliente,
                Cliente = cliente,
                IdVeiculo = veiculo.IdVeiculo,
                Veiculo = veiculo,
                DataRetiradaPrevista = HojeDoTeste,
                DataDevolucaoPrevista = HojeDoTeste.AddDays(2),
                Status = StatusReserva.CONFIRMADA
            };
        }
    }
}
