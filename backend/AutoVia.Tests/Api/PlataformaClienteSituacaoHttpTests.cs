using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using AutoVia.Infrastructure.Services;
using Microsoft.Extensions.Configuration;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// PATCH /api/plataforma/clientes/{id}/situacao por HTTP (servidor em memoria, repositorio de clientes em memoria): 401 sem token,
    /// 403 para administrador de locadora comum, 400 sem o campo ativo, 404 para cliente inexistente, 204 com no-store, 204 no mesmo
    /// estado sem gravar, 429 por IP, 429 por operador (o mesmo operador de dois IPs e recusado; dois operadores no mesmo IP nao se afetam).
    /// </summary>
    public class PlataformaClienteSituacaoHttpTests
    {
        private const string RotaClientes = "/api/plataforma/clientes";
        private const string CampoDetail = "detail";
        private const string ValorNoStore = "no-store";
        private const string TipoJson = "application/json";
        private const string ChaveLimiteEscrita = "Plataforma:LimiteEscritaPorMinuto";
        private const string ChaveLimiteEscritaPessoas = "Plataforma:LimiteEscritaPorOperadorMinuto";
        private const string IpUm = "203.0.113.10";
        private const string IpDois = "203.0.113.20";
        private const string EmailCliente = "cliente.alvo@exemplo.com";
        private const int IdClienteAlvo = 7;
        private const int IdClienteInexistente = 999;
        private const int LimiteFolgado = 1000;

        /// <summary>Servidor de teste com os limites de escrita por IP e por operador escolhidos pelo teste.</summary>
        private sealed class FabricaComLimites : PlataformaUsuarioHttpTests.PlataformaUsuarioWebFactory
        {
            private readonly int _limiteIp;

            public FabricaComLimites(int limiteIp, int limiteOperador)
                : base(null, null, limiteOperador)
            {
                _limiteIp = limiteIp;
            }

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);

                Dictionary<string, string?> valores = new Dictionary<string, string?>
                {
                    { ChaveLimiteEscrita, _limiteIp.ToString(CultureInfo.InvariantCulture) }
                };

                builder.ConfigureAppConfiguration((contexto, configuracao) => configuracao.AddInMemoryCollection(valores));

                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<IRedefinicaoSenhaRepository>();
                    services.AddSingleton<IRedefinicaoSenhaRepository>(new FakeRedefinicaoSenhaRepository(new FakeAutenticacaoRepository()));
                });
            }
        }

        private static FabricaComLimites CriarFabrica(int limiteIp = LimiteFolgado, int limiteOperador = LimiteFolgado)
        {
            FabricaComLimites fabrica = new FabricaComLimites(limiteIp, limiteOperador);
            fabrica.RepositorioClientes.Adicionar(new Cliente
            {
                IdCliente = IdClienteAlvo,
                Nome = "Cliente Alvo",
                Cpf = "52998224725",
                Email = EmailCliente,
                StatusCadastro = StatusCadastroCliente.APROVADO
            });

            return fabrica;
        }

        private static string TokenDeFuncionario(PlataformaUsuarioHttpTests.PlataformaUsuarioWebFactory fabrica, Funcionario funcionario, int idEmpresa)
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

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, CargoFuncionario.ADMINISTRADOR, versaoSessao, false, idEmpresa).Token;
        }

        private static HttpRequestMessage Patch(string url, string? token, object? corpo, string? ip = null)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Patch, url);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            if (ip != null)
            {
                requisicao.Headers.Add(AutenticacaoWebFactory.CabecalhoIpClienteDeTeste, ip);
            }

            if (corpo != null)
            {
                requisicao.Content = new StringContent(JsonSerializer.Serialize(corpo), Encoding.UTF8, TipoJson);
            }

            return requisicao;
        }

        private static string UrlSituacao(int id)
        {
            return RotaClientes + "/" + id + "/situacao";
        }

        [Fact]
        public async Task SemToken_Devolve401()
        {
            using FabricaComLimites fabrica = CriarFabrica();
            using HttpClient cliente = fabrica.CreateClient();

            using HttpResponseMessage resposta = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), null, new { ativo = false }));

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        }

        [Fact]
        public async Task AdministradorDeLocadoraComum_Devolve403()
        {
            using FabricaComLimites fabrica = CriarFabrica();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, fabrica.EmpresaComum.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.Equal(0, fabrica.RepositorioClientes.GravacoesDeSituacao);
        }

        [Fact]
        public async Task SemCampoAtivo_Devolve400()
        {
            using FabricaComLimites fabrica = CriarFabrica();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), token, new { }));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        }

        [Fact]
        public async Task ClienteInexistente_Devolve404ComAMensagemDeNaoEncontrado()
        {
            using FabricaComLimites fabrica = CriarFabrica();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Patch(UrlSituacao(IdClienteInexistente), token, new { ativo = false }));
            string corpo = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(corpo);

            Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
            Assert.Equal(ConstantsMessage.ErroClienteNaoEncontrada, documento.RootElement.GetProperty(CampoDetail).GetString());
        }

        [Fact]
        public async Task Bloquear_Devolve204ComNoStoreEGravaOBloqueio()
        {
            using FabricaComLimites fabrica = CriarFabrica();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.NoContent, resposta.StatusCode);
            Assert.Contains(ValorNoStore, resposta.Headers.CacheControl?.ToString() ?? string.Empty);
            Assert.False(fabrica.RepositorioClientes.Armazenados.Single(x => x.IdCliente == IdClienteAlvo).Ativo);
        }

        [Fact]
        public async Task MesmoEstado_Devolve204SemGravar()
        {
            using FabricaComLimites fabrica = CriarFabrica();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), token, new { ativo = true }));

            Assert.Equal(HttpStatusCode.NoContent, resposta.StatusCode);
            Assert.Equal(0, fabrica.RepositorioClientes.GravacoesDeSituacao);
        }

        [Fact]
        public async Task LimitePorIp_Devolve429NaTerceiraEscrita()
        {
            using FabricaComLimites fabrica = CriarFabrica(limiteIp: 2);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage primeira = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), token, new { ativo = false }, IpUm));
            using HttpResponseMessage segunda = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), token, new { ativo = true }, IpUm));
            using HttpResponseMessage terceira = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), token, new { ativo = false }, IpUm));

            Assert.Equal(HttpStatusCode.NoContent, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, segunda.StatusCode);
            Assert.Equal((HttpStatusCode)429, terceira.StatusCode);
        }

        [Fact]
        public async Task LimitePorOperador_MesmoOperadorDeDoisIps_Devolve429()
        {
            using FabricaComLimites fabrica = CriarFabrica(limiteOperador: 1);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage primeira = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), token, new { ativo = false }, IpUm));
            using HttpResponseMessage mesmoOperadorOutroIp = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), token, new { ativo = true }, IpDois));

            Assert.Equal(HttpStatusCode.NoContent, primeira.StatusCode);
            Assert.Equal((HttpStatusCode)429, mesmoOperadorOutroIp.StatusCode);
        }

        [Fact]
        public async Task LimitePorOperador_DoisOperadoresNoMesmoIp_NaoSeAfetam()
        {
            using FabricaComLimites fabrica = CriarFabrica(limiteOperador: 1);
            using HttpClient cliente = fabrica.CreateClient();
            string tokenUm = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, fabrica.EmpresaOperadora.IdEmpresa);
            string tokenDois = TokenDeFuncionario(fabrica, fabrica.OutroOperador, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage primeiroDoPrimeiro = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), tokenUm, new { ativo = false }, IpUm));
            using HttpResponseMessage primeiroDoSegundo = await cliente.SendAsync(Patch(UrlSituacao(IdClienteAlvo), tokenDois, new { ativo = true }, IpUm));

            Assert.Equal(HttpStatusCode.NoContent, primeiroDoPrimeiro.StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, primeiroDoSegundo.StatusCode);
        }
    }
}
