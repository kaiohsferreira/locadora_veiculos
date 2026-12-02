using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Npgsql;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Link de recuperacao emitido ANTES do bloqueio, em PostgreSQL real e pela API: bloquear e desbloquear desativam os links
    /// pendentes do cliente (exclusao logica, o registro continua no banco), entao a redefinicao com esse link responde 409 de link
    /// invalido e a senha antiga continua valendo no login.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ClienteBloqueadoLinkPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const string RotaSituacaoCliente = "/api/plataforma/clientes/";
        private const string SufixoSituacao = "/situacao";
        private const string RotaRedefinir = "/api/auth/redefinicao-senha";
        private const string CpfAdminOperadora = "00000000191";
        private const string CpfCliente = "39053344705";
        private const string TokenDoLinkAntigo = "token-link-emitido-antes-do-bloqueio";
        private const string NovaSenhaDeTeste = "SenhaNova1234";
        private const string CampoDetail = "detail";
        private const string NomeParametroId = "id";
        private const string SqlContarLinksPendentes = "SELECT COUNT(*) FROM redefinicao_senha WHERE id_cliente = @id AND disabled_at IS NULL";
        private const string SqlContarLinksDoCliente = "SELECT COUNT(*) FROM redefinicao_senha WHERE id_cliente = @id";
        private const string SqlContarLinksPendentesDoFuncionario = "SELECT COUNT(*) FROM redefinicao_senha WHERE id_funcionario = @id AND disabled_at IS NULL";
        private const string TokenDoLinkDoOutroCliente = "token-link-do-outro-cliente";
        private const string TokenDoLinkDoFuncionario = "token-link-do-funcionario";
        private const int DiasDeValidadeDoLink = 1;

        private static readonly string SenhaDoCliente = Semente.SenhaDeTeste;

        private static string Url(int idCliente)
        {
            return RotaSituacaoCliente + idCliente + SufixoSituacao;
        }

        private static string HashDoToken(string token)
        {
            return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token))).ToLowerInvariant();
        }

        /// <summary>Bloquear um cliente desativa so os links DELE: o link de outro cliente e o de um funcionario continuam pendentes.</summary>
        [FatoPostgres]
        public async Task BloquearUmCliente_NaoDesativaOLinkDeOutroClienteNemDeFuncionario()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperador = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idBloqueado = mundo.IdClienteA1;
            int idOutro = mundo.IdClienteA2;
            int idFuncionario = mundo.IdAtendenteA;

            await InserirLinkAsync(cenario, idBloqueado, null, TokenDoLinkAntigo);
            await InserirLinkAsync(cenario, idOutro, null, TokenDoLinkDoOutroCliente);
            await InserirLinkAsync(cenario, null, idFuncionario, TokenDoLinkDoFuncionario);
            Assert.Equal(1, await ContarAsync(cenario, SqlContarLinksPendentes, idBloqueado));
            Assert.Equal(1, await ContarAsync(cenario, SqlContarLinksPendentes, idOutro));
            Assert.Equal(1, await ContarAsync(cenario, SqlContarLinksPendentesDoFuncionario, idFuncionario));

            using HttpResponseMessage bloquear = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, Url(idBloqueado), tokenOperador, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, bloquear.StatusCode);

            Assert.Equal(0, await ContarAsync(cenario, SqlContarLinksPendentes, idBloqueado));
            Assert.Equal(1, await ContarAsync(cenario, SqlContarLinksPendentes, idOutro));
            Assert.Equal(1, await ContarAsync(cenario, SqlContarLinksPendentesDoFuncionario, idFuncionario));
        }

        /// <summary>Grava um link de recuperacao (cliente OU funcionario) com validade futura e o hash do token informado.</summary>
        private static async Task InserirLinkAsync(CenarioPostgres cenario, int? idCliente, int? idFuncionario, string token)
        {
            DateTime agora = cenario.Relogio.Agora;
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            db.RedefinicaoSenhas.Add(new RedefinicaoSenha
            {
                IdCliente = idCliente,
                IdFuncionario = idFuncionario,
                TokenHash = HashDoToken(token),
                ExpiraEm = agora.AddDays(DiasDeValidadeDoLink),
                CreatedAt = agora,
                UpdatedAt = agora
            });

            await db.SaveChangesAsync();
        }

        /// <summary>Grava um link pendente do cliente com validade futura, como o processador grava (so o hash do token).</summary>
        private static async Task InserirLinkPendenteAsync(CenarioPostgres cenario, int idCliente)
        {
            DateTime agora = cenario.Relogio.Agora;
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            db.RedefinicaoSenhas.Add(new RedefinicaoSenha
            {
                IdCliente = idCliente,
                TokenHash = HashDoToken(TokenDoLinkAntigo),
                ExpiraEm = agora.AddDays(DiasDeValidadeDoLink),
                CreatedAt = agora,
                UpdatedAt = agora
            });

            await db.SaveChangesAsync();
        }

        private static async Task<int> ContarAsync(CenarioPostgres cenario, string sql, int idCliente)
        {
            long? total = await cenario.ConsultarEscalarAsync<long>(sql, new NpgsqlParameter(NomeParametroId, idCliente));

            return (int)(total ?? 0);
        }

        /// <summary>Link emitido antes do bloqueio e ainda nao vencido: depois de bloquear e desbloquear, a redefinicao responde 409 e a senha antiga segue valendo.</summary>
        [FatoPostgres]
        public async Task LinkEmitidoAntesDoBloqueio_NaoVoltaAValerDepoisDoDesbloqueio()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperador = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idAlvo = mundo.IdClienteA1;

            await InserirLinkPendenteAsync(cenario, idAlvo);
            Assert.Equal(1, await ContarAsync(cenario, SqlContarLinksPendentes, idAlvo));

            using HttpResponseMessage bloquear = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, Url(idAlvo), tokenOperador, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, bloquear.StatusCode);
            Assert.Equal(0, await ContarAsync(cenario, SqlContarLinksPendentes, idAlvo));

            using HttpResponseMessage desbloquear = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, Url(idAlvo), tokenOperador, new { ativo = true });
            Assert.Equal(HttpStatusCode.NoContent, desbloquear.StatusCode);

            using HttpResponseMessage redefinicao = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaRedefinir, null, new { token = TokenDoLinkAntigo, novaSenha = NovaSenhaDeTeste, confirmacaoSenha = NovaSenhaDeTeste });
            Assert.Equal(HttpStatusCode.Conflict, redefinicao.StatusCode);
            Assert.Equal(ConstantsMessage.ErroRedefinicaoLinkInvalido, (await ClienteHttp.LerJsonAsync(redefinicao)).GetProperty(CampoDetail).GetString());

            string tokenDoLogin = await ClienteHttp.LoginClienteAsync(http, CpfCliente, SenhaDoCliente);
            Assert.False(string.IsNullOrEmpty(tokenDoLogin));
            Assert.Equal(1, await ContarAsync(cenario, SqlContarLinksDoCliente, idAlvo));
        }

        private static async Task<int> IdDaOperadoraAsync(CenarioPostgres cenario)
        {
            int? id = await cenario.ConsultarEscalarAsync<int>("SELECT id_empresa FROM empresa WHERE operadora = TRUE ORDER BY id_empresa LIMIT 1");

            return id ?? 0;
        }
    }
}
