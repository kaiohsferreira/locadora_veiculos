using AutoVia.Api.Filters;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Testes HTTP do atributo [ConsultaDaPlataforma] (filtro de recurso e de acao) e da recusa de gravacao da equipe, no
    /// pipeline real. Usam dois controllers de sondagem deste projeto (nao existem em producao): uma consulta com filtro de
    /// locadora (parametro e VO) e tres gravacoes (sem marca, com marca e anonima). O contador de gravacoes prova que a
    /// recusa acontece antes da acao.
    /// </summary>
    public class ConsultaDaPlataformaHttpTests
    {
        private const string RotaLista = "/api/teste-consulta-plataforma/lista";
        private const string RotaFiltro = "/api/teste-consulta-plataforma/filtro";
        private const string RotaTela = "/api/teste-gravacao/tela";
        private const string RotaMarcada = "/api/teste-gravacao/marcada";
        private const string RotaAnonima = "/api/teste-gravacao/anonima";
        private const string CabecalhoCacheControl = "Cache-Control";
        private const int IdLocadoraEscolhida = 5;

        [Fact]
        public async Task Filtro_IdLocadoraZeroDaEquipe_Devolve400ComMensagemDeIdInvalido()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLista + "?idLocadora=0", token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        [Fact]
        public async Task FiltroPorVo_IdLocadoraZeroDaEquipe_Devolve400ComMensagemDeIdInvalido()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaFiltro + "?IdLocadora=0", token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        [Fact]
        public async Task Filtro_LocadoraComIdLocadora_Devolve403ComMensagemDeSemPermissao()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLista + "?idLocadora=" + IdLocadoraEscolhida, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroFiltroLocadoraSemPermissao));
        }

        [Fact]
        public async Task Equipe_SemFiltro_VisaoLigadaComIdLocadoraNuloERespostaSemArmazenamento()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLista, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.True(corpo.GetProperty("visao").GetBoolean());
            Assert.Equal(JsonValueKind.Null, corpo.GetProperty("idLocadoraConsulta").ValueKind);
            Assert.True(TemNoStore(resposta));
        }

        [Fact]
        public async Task Equipe_ComIdLocadoraCinco_IdLocadoraConsultaVaiParaCinco()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLista + "?idLocadora=" + IdLocadoraEscolhida, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.True(corpo.GetProperty("visao").GetBoolean());
            Assert.Equal(IdLocadoraEscolhida, corpo.GetProperty("idLocadoraConsulta").GetInt32());
        }

        [Fact]
        public async Task Equipe_PeloVo_IdLocadoraConsultaVaiParaCinco()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaFiltro + "?IdLocadora=" + IdLocadoraEscolhida, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(IdLocadoraEscolhida, corpo.GetProperty("idLocadoraConsulta").GetInt32());
        }

        [Fact]
        public async Task NaoEquipe_SemParametro_RespostaDeHojeSemVisaoESemNoStore()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLista, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.False(corpo.GetProperty("visao").GetBoolean());
            Assert.Equal(JsonValueKind.Null, corpo.GetProperty("idLocadoraConsulta").ValueKind);
            Assert.False(TemNoStore(resposta));
        }

        [Fact]
        public async Task Gravacao_EquipeEmRotaSemMarca_Recebe403ComMensagemENadaEhGravado()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaTela, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroEquipePlataformaSomenteConsulta));
            Assert.Equal(0, fabrica.Gravacoes.Total);
        }

        [Fact]
        public async Task Gravacao_EquipeEmRotaAnonima_Passa()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaAnonima, token));

            Assert.Equal(HttpStatusCode.NoContent, resposta.StatusCode);
            Assert.Equal(1, fabrica.Gravacoes.Total);
        }

        [Fact]
        public async Task Gravacao_EquipeEmRotaMarcada_Passa()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaMarcada, token));

            Assert.Equal(HttpStatusCode.NoContent, resposta.StatusCode);
            Assert.Equal(1, fabrica.Gravacoes.Total);
        }

        [Fact]
        public async Task Gravacao_AdministradorLocadoraDaOperadora_GravaComoHoje()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadoraLocadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaTela, token));

            Assert.Equal(HttpStatusCode.NoContent, resposta.StatusCode);
            Assert.Equal(1, fabrica.Gravacoes.Total);
        }

        [Fact]
        public async Task Gravacao_CargoForaDaPolitica_Recebe403DaPoliticaNaoDaMensagemDoFiltro()
        {
            using ConsultaPlataformaWebFactory fabrica = new ConsultaPlataformaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AtendenteEquipe, CargoFuncionario.ATENDENTE, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaTela, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.False(ContemMensagem(texto, ConstantsMessage.ErroEquipePlataformaSomenteConsulta));
            Assert.Equal(0, fabrica.Gravacoes.Total);
        }

        /// <summary>Confere se a mensagem aparece na resposta, aceitando a forma escapada que o System.Text.Json grava (acentos).</summary>
        private static bool ContemMensagem(string texto, string mensagem)
        {
            return texto.Contains(mensagem, StringComparison.Ordinal)
                || texto.Contains(JsonEncodedText.Encode(mensagem).Value, StringComparison.Ordinal);
        }

        /// <summary>Verdadeiro quando a resposta traz Cache-Control com o valor de nao armazenar.</summary>
        private static bool TemNoStore(HttpResponseMessage resposta)
        {
            if (!resposta.Headers.TryGetValues(CabecalhoCacheControl, out IEnumerable<string>? valores))
            {
                return false;
            }

            return valores.Contains(ConstantsValues.CacheControlSemArmazenamento);
        }

        private static string TokenDeFuncionario(ContextoEmpresaWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargoNoToken, int idEmpresaNoToken)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, cargoNoToken, versaoSessao, false, idEmpresaNoToken).Token;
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

        private static HttpRequestMessage Requisicao(HttpMethod metodo, string rota, string? token)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, rota);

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
    }

    /// <summary>Contador das gravacoes que chegaram ao controller de sondagem (so as que a recusa deixou passar).</summary>
    public sealed class ContadorGravacoesDeTeste
    {
        /// <summary>Quantas gravacoes foram executadas.</summary>
        public int Total { get; private set; }

        /// <summary>Registra uma gravacao executada.</summary>
        public void Registrar()
        {
            Total = Total + 1;
        }
    }

    /// <summary>
    /// Servidor de teste da consulta e das gravacoes da plataforma: o contexto de empresa (operadora, locadora comum) mais a
    /// equipe de outro cargo (ATENDENTE AUTOVIA) e o ADMINISTRADOR de tipo LOCADORA da operadora. Cada teste cria a sua.
    /// </summary>
    public sealed class ConsultaPlataformaWebFactory : ContextoEmpresaWebFactory
    {
        private const string CpfAtendenteEquipe = "93541134780";
        private const string CpfAdminOperadoraLocadora = "71428793860";

        public ConsultaPlataformaWebFactory()
        {
            AtendenteEquipe = CriarFuncionarioNaOperadora("Atendente Equipe", CpfAtendenteEquipe, CargoFuncionario.ATENDENTE, TipoFuncionario.AUTOVIA);
            AdminOperadoraLocadora = CriarFuncionarioNaOperadora("Admin Operadora Locadora", CpfAdminOperadoraLocadora, CargoFuncionario.ADMINISTRADOR, TipoFuncionario.LOCADORA);
        }

        /// <summary>ATENDENTE da equipe AutoVia: cargo fora da politica de administrador.</summary>
        public Funcionario AtendenteEquipe { get; }

        /// <summary>ADMINISTRADOR da operadora de tipo LOCADORA: nao e da equipe.</summary>
        public Funcionario AdminOperadoraLocadora { get; }

        /// <summary>Contador das gravacoes executadas pelos controllers de sondagem.</summary>
        public ContadorGravacoesDeTeste Gravacoes { get; } = new ContadorGravacoesDeTeste();

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);

            builder.ConfigureTestServices(services =>
            {
                services.AddSingleton<ContadorGravacoesDeTeste>(Gravacoes);
            });
        }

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

    /// <summary>
    /// Controller de sondagem da consulta da plataforma: uma rota com o parametro idLocadora e outra com o VO de filtro.
    /// Devolve o que o IContextoEmpresa tem NA acao (depois do filtro). Nao existe em producao.
    /// </summary>
    [ApiController]
    [Route("api/teste-consulta-plataforma")]
    public class ProbeConsultaPlataformaController : ControllerBase
    {
        private readonly IContextoEmpresa _contextoEmpresa;

        public ProbeConsultaPlataformaController(IContextoEmpresa contextoEmpresa)
        {
            _contextoEmpresa = contextoEmpresa;
        }

        [HttpGet("lista")]
        [Authorize]
        [ConsultaDaPlataforma]
        public IActionResult Lista([FromQuery] int? idLocadora)
        {
            return Ok(new
            {
                visao = _contextoEmpresa.VisaoPlataforma,
                idLocadoraConsulta = _contextoEmpresa.IdLocadoraConsulta
            });
        }

        [HttpGet("filtro")]
        [Authorize]
        [ConsultaDaPlataforma]
        public IActionResult Filtro([FromQuery] FiltroProbeLocadoraVO filtro)
        {
            return Ok(new
            {
                visao = _contextoEmpresa.VisaoPlataforma,
                idLocadoraConsulta = _contextoEmpresa.IdLocadoraConsulta
            });
        }
    }

    /// <summary>VO de filtro de locadora da sondagem (implementa a interface que o filtro le).</summary>
    public sealed class FiltroProbeLocadoraVO : IFiltroPorLocadora
    {
        public int? IdLocadora { get; set; }
    }

    /// <summary>
    /// Controller de sondagem das gravacoes: uma rota sem marca (com politica de administrador), uma com a marca e uma anonima.
    /// Cada acao incrementa o contador, para provar que a recusa acontece antes da acao. Nao existe em producao.
    /// </summary>
    [ApiController]
    [Route("api/teste-gravacao")]
    public class ProbeGravacaoController : ControllerBase
    {
        private readonly ContadorGravacoesDeTeste _contador;

        public ProbeGravacaoController(ContadorGravacoesDeTeste contador)
        {
            _contador = contador;
        }

        [HttpPost("tela")]
        [Authorize(Policy = ConstantsValues.PoliticaAdministrador)]
        public IActionResult Tela()
        {
            _contador.Registrar();

            return NoContent();
        }

        [HttpPost("marcada")]
        [Authorize(Policy = ConstantsValues.PoliticaAdministrador)]
        [PermiteGravacaoDaPlataforma]
        public IActionResult Marcada()
        {
            _contador.Registrar();

            return NoContent();
        }

        [HttpPost("anonima")]
        [AllowAnonymous]
        public IActionResult Anonima()
        {
            _contador.Registrar();

            return NoContent();
        }
    }
}
