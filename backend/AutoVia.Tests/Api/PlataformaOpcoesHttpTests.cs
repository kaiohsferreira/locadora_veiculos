using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Testes HTTP da lista de opcoes de locadoras (GET /api/plataforma/locadoras/opcoes, politica EquipePlataforma) e da
    /// politica Operadora numa rota Plataforma* (GET /api/plataforma/locadoras). Equipe AutoVia de qualquer cargo passa no
    /// opcoes; funcionario LOCADORA da operadora, locadora e cliente nao; na politica Operadora so o ADMINISTRADOR AUTOVIA passa.
    /// </summary>
    public class PlataformaOpcoesHttpTests
    {
        private const string RotaOpcoes = "/api/plataforma/locadoras/opcoes";
        private const string RotaLocadoras = "/api/plataforma/locadoras";
        private const string NomeCliente = "Cliente";

        [Fact]
        public async Task Opcoes_EquipeAdministrador_Devolve200()
        {
            using PlataformaOpcoesWebFactory fabrica = new PlataformaOpcoesWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Opcoes_EquipeDeOutroCargo_Devolve200()
        {
            using PlataformaOpcoesWebFactory fabrica = new PlataformaOpcoesWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AtendenteEquipe, CargoFuncionario.ATENDENTE, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Opcoes_FuncionarioLocadoraDaOperadora_Devolve403()
        {
            using PlataformaOpcoesWebFactory fabrica = new PlataformaOpcoesWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadoraLocadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, token));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        [Fact]
        public async Task Opcoes_Locadora_Devolve403()
        {
            using PlataformaOpcoesWebFactory fabrica = new PlataformaOpcoesWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, token));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        [Fact]
        public async Task Opcoes_Cliente_Devolve403()
        {
            using PlataformaOpcoesWebFactory fabrica = new PlataformaOpcoesWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeCliente(fabrica);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, token));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        [Fact]
        public async Task Opcoes_SemToken_Devolve401()
        {
            using PlataformaOpcoesWebFactory fabrica = new PlataformaOpcoesWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaOpcoes, null));

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        }

        [Fact]
        public async Task PoliticaOperadora_AdministradorAutovia_Devolve200()
        {
            using PlataformaOpcoesWebFactory fabrica = new PlataformaOpcoesWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task PoliticaOperadora_AdministradorLocadoraDaOperadora_Devolve403()
        {
            using PlataformaOpcoesWebFactory fabrica = new PlataformaOpcoesWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadoraLocadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        private static string TokenDeFuncionario(AutenticacaoWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargoNoToken, int idEmpresaNoToken)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, cargoNoToken, versaoSessao, false, idEmpresaNoToken).Token;
        }

        /// <summary>Token de cliente valido (perfil CLIENTE), com o cliente semeado no repositorio de teste.</summary>
        private static string TokenDeCliente(AutenticacaoWebFactory fabrica)
        {
            TokenService tokens = CriarTokenService(fabrica);
            int idCliente = fabrica.Repositorio.Clientes[0].IdCliente;
            string versaoSessao = tokens.CalcularVersaoSessao(fabrica.HashSenhaCliente);

            return tokens.GerarToken(PerfilUsuario.CLIENTE, idCliente, NomeCliente, null, versaoSessao, false, null).Token;
        }

        private static TokenService CriarTokenService(AutenticacaoWebFactory fabrica)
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

        private static HttpRequestMessage Requisicao(HttpMethod metodo, string rota, string? token)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, rota);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }
    }

    /// <summary>
    /// Servidor de teste das opcoes e da politica Operadora: o da area de locadoras da plataforma (repositorio fake) mais a
    /// equipe de outro cargo (ATENDENTE AUTOVIA) e o ADMINISTRADOR de tipo LOCADORA da operadora.
    /// </summary>
    public sealed class PlataformaOpcoesWebFactory : PlataformaLocadoraHttpTests.PlataformaLocadoraWebFactory
    {
        private const string CpfAtendenteEquipe = "93541134780";
        private const string CpfAdminOperadoraLocadora = "71428793860";

        public PlataformaOpcoesWebFactory()
        {
            AtendenteEquipe = CriarFuncionarioNaOperadora("Atendente Equipe", CpfAtendenteEquipe, CargoFuncionario.ATENDENTE, TipoFuncionario.AUTOVIA);
            AdminOperadoraLocadora = CriarFuncionarioNaOperadora("Admin Operadora Locadora", CpfAdminOperadoraLocadora, CargoFuncionario.ADMINISTRADOR, TipoFuncionario.LOCADORA);
        }

        /// <summary>ATENDENTE da equipe AutoVia: cargo fora da politica de administrador.</summary>
        public Funcionario AtendenteEquipe { get; }

        /// <summary>ADMINISTRADOR da operadora de tipo LOCADORA: nao e da equipe.</summary>
        public Funcionario AdminOperadoraLocadora { get; }

        private Funcionario CriarFuncionarioNaOperadora(string nome, string cpf, CargoFuncionario cargo, TipoFuncionario tipo)
        {
            Funcionario funcionario = new Funcionario
            {
                Nome = nome,
                Cpf = cpf,
                Matricula = "M-" + cpf,
                Cargo = cargo,
                Ativo = true,
                SenhaHash = HashSenhaFuncionario,
                IdEmpresa = EmpresaOperadora.IdEmpresa,
                Tipo = tipo
            };

            Repositorio.AdicionarFuncionario(funcionario);

            return funcionario;
        }
    }
}
