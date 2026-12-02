using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Diagnostics;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Cliente bloqueado pela plataforma, em PostgreSQL real e pela API: o login por senha e a sessao antiga recusam; a recuperacao
    /// responde como sempre e nao grava link; CPF e e-mail seguem ocupados no cadastro (409); reservas e locacoes ficam intactas;
    /// a busca da plataforma mostra ativo falso e depois verdadeiro; desbloquear devolve o login e um token novo. O administrador
    /// de locadora nao consegue bloquear (403). A gravacao de false e de volta para true passa pelo HasSentinel do EF.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ClienteBloqueadoPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const string RotaClientes = "/api/clientes";
        private const string RotaSituacaoCliente = "/api/plataforma/clientes/";
        private const string SufixoSituacao = "/situacao";
        private const string RotaBuscaClientes = "/api/plataforma/clientes/busca";
        private const string RotaLogin = "/api/auth/login";
        private const string RotaRecuperacao = "/api/auth/recuperacao-senha";
        private const string RotaMinhasLocacoes = "/api/locacoes/minhas";
        private const string CpfAdminOperadora = "00000000191";
        private const string CpfAdminLocadoraA = "11122233396";
        private const string CpfSemCadastro = "23233211376";
        private const string CpfSemCadastroRecuperacao = "89859846758";
        private const string NomeAdminLocadoraA = "Admin Alfa Bloqueio";
        private const string CampoDetail = "detail";
        private const string CampoItens = "itens";
        private const string CampoAtivo = "ativo";
        private const string TermoCpfCliente = "39053344705";
        private const string EmailClienteAlvo = "c390533@exemplo.com";
        private const string PlacaVeiculoReserva = "RSV1A23";
        private const string PlacaVeiculoLocacao = "LOC2B34";
        private const string SqlAtivoCliente = "SELECT ativo FROM cliente WHERE id_cliente = @id";
        private const string SqlVersaoSessaoCliente = "SELECT versao_sessao FROM cliente WHERE id_cliente = @id";
        private const string SqlContarReservas = "SELECT COUNT(*) FROM reserva WHERE id_cliente = @id AND disabled_at IS NULL";
        private const string SqlContarLocacoes = "SELECT COUNT(*) FROM locacao WHERE id_cliente = @id AND disabled_at IS NULL";
        private const string SqlContarLinksDoCliente = "SELECT COUNT(*) FROM redefinicao_senha WHERE id_cliente = @id";
        private const string NomeParametroId = "id";
        private const int EsperaMaximaMs = 5000;
        private const int PassoDeEsperaMs = 100;

        private static readonly string SenhaDoCliente = Semente.SenhaDeTeste;

        private static string Url(int idCliente, string sufixo)
        {
            return RotaSituacaoCliente + idCliente + sufixo;
        }

        private static object CorpoCliente(string cpf, string email)
        {
            return new
            {
                nome = "Cadastro Bloqueio",
                cpf,
                dataNascimento = new DateOnly(1990, 5, 20),
                email,
                telefone = "11987654321",
                cnhNumero = "55566677788",
                cnhCategoria = "B",
                cnhValidade = new DateOnly(2029, 12, 1),
                senha = "SenhaForte1"
            };
        }

        private static async Task<bool> AtivoDoClienteAsync(CenarioPostgres cenario, int idCliente)
        {
            bool? ativo = await cenario.ConsultarEscalarAsync<bool>(SqlAtivoCliente, new NpgsqlParameter(NomeParametroId, idCliente));

            return ativo ?? false;
        }

        private static async Task<int> ContarAsync(CenarioPostgres cenario, string sql, int idCliente)
        {
            long? total = await cenario.ConsultarEscalarAsync<long>(sql, new NpgsqlParameter(NomeParametroId, idCliente));

            return (int)(total ?? 0);
        }

        private static async Task<int> IdDaOperadoraAsync(CenarioPostgres cenario)
        {
            int? id = await cenario.ConsultarEscalarAsync<int>("SELECT id_empresa FROM empresa WHERE operadora = TRUE ORDER BY id_empresa LIMIT 1");

            return id ?? 0;
        }

        /// <summary>Busca na plataforma pelo CPF e devolve o campo ativo do primeiro item.</summary>
        private static async Task<bool> AtivoNaBuscaAsync(HttpClient http, string tokenOperador)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaClientes, tokenOperador, new { termo = TermoCpfCliente });
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            return corpo.GetProperty(CampoItens)[0].GetProperty(CampoAtivo).GetBoolean();
        }

        /// <summary>Espera, com limite, ate a recuperacao do cliente ativo gravar o link (prova que o processador roda neste cenario).</summary>
        private static async Task<bool> EsperarLinkAsync(CenarioPostgres cenario, int idCliente)
        {
            Stopwatch relogio = Stopwatch.StartNew();

            while (relogio.ElapsedMilliseconds < EsperaMaximaMs)
            {
                if (await ContarAsync(cenario, SqlContarLinksDoCliente, idCliente) > 0)
                {
                    return true;
                }

                await Task.Delay(PassoDeEsperaMs);
            }

            return false;
        }

        /// <summary>
        /// Cadeia inteira: bloquear, login e sessao antiga recusados, recuperacao sem link, cadastro 409, reservas e locacoes intactas,
        /// busca com ativo falso, mesmo estado 204; depois desbloquear, login 200 e token novo aceito na hora, busca com ativo verdadeiro.
        /// </summary>
        [FatoPostgres]
        public async Task BloquearEDesbloquear_CadeiaInteira()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperador = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idAlvo = mundo.IdClienteA1;
            int idControle = mundo.IdClienteA2;
            await SemearReservaELocacaoAsync(cenario, mundo);
            int reservasAntes = await ContarAsync(cenario, SqlContarReservas, idAlvo);
            int locacoesAntes = await ContarAsync(cenario, SqlContarLocacoes, idAlvo);

            string tokenAntigo = await ClienteHttp.LoginClienteAsync(http, TermoCpfCliente, SenhaDoCliente);
            using HttpResponseMessage antesDoBloqueio = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaMinhasLocacoes, tokenAntigo, null);
            Assert.Equal(HttpStatusCode.OK, antesDoBloqueio.StatusCode);
            Assert.True(await AtivoNaBuscaAsync(http, tokenOperador));

            using HttpResponseMessage bloquear = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, Url(idAlvo, SufixoSituacao), tokenOperador, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, bloquear.StatusCode);
            Assert.False(await AtivoDoClienteAsync(cenario, idAlvo));

            using HttpResponseMessage mesmoEstado = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, Url(idAlvo, SufixoSituacao), tokenOperador, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, mesmoEstado.StatusCode);

            using HttpResponseMessage loginRecusado = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaLogin, null, new { perfil = ClienteHttp.PerfilCliente, cpf = TermoCpfCliente, senha = SenhaDoCliente, lembrar = false });
            Assert.Equal(HttpStatusCode.Unauthorized, loginRecusado.StatusCode);

            using HttpResponseMessage sessaoAntiga = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaMinhasLocacoes, tokenAntigo, null);
            Assert.Equal(HttpStatusCode.Unauthorized, sessaoAntiga.StatusCode);
            Assert.Equal(ConstantsMessage.ErroNaoAutenticado, (await ClienteHttp.LerJsonAsync(sessaoAntiga)).GetProperty(CampoDetail).GetString());

            using HttpResponseMessage recuperacaoAlvo = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaRecuperacao, null, new { perfil = ClienteHttp.PerfilCliente, cpf = TermoCpfCliente });
            using HttpResponseMessage recuperacaoInexistente = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaRecuperacao, null, new { perfil = ClienteHttp.PerfilCliente, cpf = CpfSemCadastroRecuperacao });
            Assert.Equal(recuperacaoInexistente.StatusCode, recuperacaoAlvo.StatusCode);
            Assert.Equal(await recuperacaoInexistente.Content.ReadAsStringAsync(), await recuperacaoAlvo.Content.ReadAsStringAsync());

            using HttpResponseMessage pedidoControle = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaRecuperacao, null, new { perfil = ClienteHttp.PerfilCliente, cpf = "98765432100" });
            Assert.True(await EsperarLinkAsync(cenario, idControle), "O controle ativo precisa ganhar o link: so assim a ausencia no bloqueado prova alguma coisa.");
            Assert.Equal(0, await ContarAsync(cenario, SqlContarLinksDoCliente, idAlvo));

            using HttpResponseMessage cpfOcupado = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaClientes, null, CorpoCliente(TermoCpfCliente, "novo.cpf@exemplo.com"));
            Assert.Equal(HttpStatusCode.Conflict, cpfOcupado.StatusCode);
            Assert.Equal(ConstantsMessage.ErroClienteCpfDuplicado, (await ClienteHttp.LerJsonAsync(cpfOcupado)).GetProperty(CampoDetail).GetString());

            using HttpResponseMessage emailOcupado = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaClientes, null, CorpoCliente(CpfSemCadastro, EmailClienteAlvo));
            Assert.Equal(HttpStatusCode.Conflict, emailOcupado.StatusCode);
            Assert.Equal(ConstantsMessage.ErroClienteEmailDuplicado, (await ClienteHttp.LerJsonAsync(emailOcupado)).GetProperty(CampoDetail).GetString());

            Assert.Equal(reservasAntes, await ContarAsync(cenario, SqlContarReservas, idAlvo));
            Assert.Equal(locacoesAntes, await ContarAsync(cenario, SqlContarLocacoes, idAlvo));
            Assert.False(await AtivoNaBuscaAsync(http, tokenOperador));

            using HttpResponseMessage desbloquear = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, Url(idAlvo, SufixoSituacao), tokenOperador, new { ativo = true });
            Assert.Equal(HttpStatusCode.NoContent, desbloquear.StatusCode);
            Assert.True(await AtivoDoClienteAsync(cenario, idAlvo));

            string tokenNovo = await ClienteHttp.LoginClienteAsync(http, TermoCpfCliente, SenhaDoCliente);
            using HttpResponseMessage rotaComTokenNovo = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaMinhasLocacoes, tokenNovo, null);
            Assert.Equal(HttpStatusCode.OK, rotaComTokenNovo.StatusCode);
            Assert.True(await AtivoNaBuscaAsync(http, tokenOperador));
        }

        /// <summary>Versao da sessao do cliente gravada no banco.</summary>
        private static async Task<int> VersaoSessaoDoClienteAsync(CenarioPostgres cenario, int idCliente)
        {
            int? versao = await cenario.ConsultarEscalarAsync<int>(SqlVersaoSessaoCliente, new NpgsqlParameter(NomeParametroId, idCliente));

            return versao ?? -1;
        }

        /// <summary>Token emitido ANTES do bloqueio: depois de bloquear e desbloquear recebe 401 em rota de cliente; o login com a mesma senha devolve token novo, aceito na hora.</summary>
        [FatoPostgres]
        public async Task TokenAntesDoBloqueio_Recusado_DepoisDoDesbloqueio_LoginComAMesmaSenhaVale()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperador = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idAlvo = mundo.IdClienteA1;
            string tokenA = await ClienteHttp.LoginClienteAsync(http, TermoCpfCliente, SenhaDoCliente);
            Assert.Equal(HttpStatusCode.OK, (await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaMinhasLocacoes, tokenA, null)).StatusCode);

            using HttpResponseMessage bloquear = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, Url(idAlvo, SufixoSituacao), tokenOperador, new { ativo = false });
            using HttpResponseMessage desbloquear = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, Url(idAlvo, SufixoSituacao), tokenOperador, new { ativo = true });
            Assert.Equal(HttpStatusCode.NoContent, bloquear.StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, desbloquear.StatusCode);
            Assert.Equal(2, await VersaoSessaoDoClienteAsync(cenario, idAlvo));

            using HttpResponseMessage tokenAntigo = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaMinhasLocacoes, tokenA, null);
            Assert.Equal(HttpStatusCode.Unauthorized, tokenAntigo.StatusCode);

            string tokenB = await ClienteHttp.LoginClienteAsync(http, TermoCpfCliente, SenhaDoCliente);
            using HttpResponseMessage comTokenB = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaMinhasLocacoes, tokenB, null);
            Assert.Equal(HttpStatusCode.OK, comTokenB.StatusCode);
        }

        /// <summary>SetAtivoAsync no banco real: a versao da sessao soma so quando o estado muda (bloquear e desbloquear), nunca no mesmo estado.</summary>
        [FatoPostgres]
        public async Task SetAtivoAsync_SomaAVersaoSoQuandoOEstadoMuda()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            int idAlvo = mundo.IdClienteA1;
            using IServiceScope escopo = cenario.Fabrica.Services.CreateScope();
            IClienteRepository repositorio = escopo.ServiceProvider.GetRequiredService<IClienteRepository>();

            Assert.True(await repositorio.SetAtivoAsync(idAlvo, false));
            Assert.Equal(1, await VersaoSessaoDoClienteAsync(cenario, idAlvo));

            Assert.True(await repositorio.SetAtivoAsync(idAlvo, false));
            Assert.Equal(1, await VersaoSessaoDoClienteAsync(cenario, idAlvo));

            Assert.True(await repositorio.SetAtivoAsync(idAlvo, true));
            Assert.Equal(2, await VersaoSessaoDoClienteAsync(cenario, idAlvo));
        }

        /// <summary>Administrador de locadora (nao da operadora) nao bloqueia: 403 e o cliente segue ativo.</summary>
        [FatoPostgres]
        public async Task AdministradorDeLocadora_NaoBloqueia_403()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            await CriarAdministradorDaLocadoraAAsync(cenario, mundo.IdLocadoraA);
            string tokenAdmin = await ClienteHttp.LoginFuncionarioAsync(http, CpfAdminLocadoraA, SenhaDoCliente);

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, Url(mundo.IdClienteA1, SufixoSituacao), tokenAdmin, new { ativo = false });

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.True(await AtivoDoClienteAsync(cenario, mundo.IdClienteA1));
        }

        /// <summary>Reserva ativa e locacao em andamento do cliente alvo, para provar que o bloqueio nao mexe nelas.</summary>
        private static async Task SemearReservaELocacaoAsync(CenarioPostgres cenario, MundoVenda mundo)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            DateTime agora = cenario.Relogio.Agora;
            int idVeiculoReserva = await Semente.VeiculoAsync(db, mundo.IdLocadoraA, mundo.IdCategoria, PlacaVeiculoReserva, StatusVeiculo.DISPONIVEL, null, agora);
            int idVeiculoLocacao = await Semente.VeiculoAsync(db, mundo.IdLocadoraA, mundo.IdCategoria, PlacaVeiculoLocacao, StatusVeiculo.DISPONIVEL, null, agora);

            await Semente.ReservaAsync(db, mundo.IdClienteA1, idVeiculoReserva, agora);
            await Semente.LocacaoEmAndamentoAsync(db, idVeiculoLocacao, mundo.IdClienteA1, mundo.IdAtendenteA, agora);
        }

        private static async Task CriarAdministradorDaLocadoraAAsync(CenarioPostgres cenario, int idLocadoraA)
        {
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            await Semente.FuncionarioAsync(db, idLocadoraA, CargoFuncionario.ADMINISTRADOR, CpfAdminLocadoraA, NomeAdminLocadoraA, Semente.HashSenha(hasher), cenario.Relogio.Agora);
        }
    }
}
