using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Filtros de situacao e busca acentuada da lista de locadoras da plataforma, em PostgreSQL real e por HTTP: ATIVAS mostra so a
    /// locadora ativa, DESATIVADAS so a desativada e TODAS as duas; nome acentuado em maiusculas e achado em minusculas (e o contrario);
    /// % e _ dentro do termo sao texto literal.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PlataformaLocadoraFiltrosPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const string RotaLocadoras = "/api/plataforma/locadoras";
        private const string CpfAdminOperadora = "00000000191";
        private const string CnpjAtiva = "66666666000166";
        private const string CnpjDesativada = "55555555000155";
        private const string CnpjAcentuada = "44444444000144";
        private const string NomeAtiva = "LOCADORA FILTRO ATIVA";
        private const string NomeDesativada = "LOCADORA FILTRO DESATIVADA";
        private const string NomeAcentuada = "LOCADORA AÇÃO ÔMEGA";
        private const string TermoAcentuadoMinusculas = "ação ômega";
        private const string TermoPercentual = "%";
        private const string TermoSublinhado = "_";
        private const string RotaMinhasReservas = "/api/reservas";
        private const string PlacaReservaMinhas = "RSV7A01";
        private const string CpfClienteMinhas = "39053344705";
        private const string SituacaoAtivas = "ATIVAS";
        private const string SituacaoDesativadas = "DESATIVADAS";
        private const string SituacaoTodas = "TODAS";
        private const int TamanhoPaginaGrande = 100;
        private const string CampoItens = "itens";
        private const string CampoTotal = "total";
        private const string CampoIdEmpresa = "idEmpresa";

        /// <summary>Locadora ativa e locadora desativada por PATCH: ATIVAS so a ativa, DESATIVADAS so a desativada, TODAS as duas.</summary>
        [FatoPostgres]
        public async Task ListaPorSituacao_AtivasDesativadasETodas_CadaUmaNoSeuLugar()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idAtiva = await CriarLocadoraAsync(cenario, CnpjAtiva, NomeAtiva);
            int idDesativada = await CriarLocadoraAsync(cenario, CnpjDesativada, NomeDesativada);

            using HttpResponseMessage desativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaLocadoras + "/" + idDesativada + "/situacao", tokenOperadora, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, desativar.StatusCode);

            JsonElement ativas = await ListarAsync(http, tokenOperadora, SituacaoAtivas, string.Empty);
            JsonElement desativadas = await ListarAsync(http, tokenOperadora, SituacaoDesativadas, string.Empty);
            JsonElement todas = await ListarAsync(http, tokenOperadora, SituacaoTodas, string.Empty);

            Assert.True(ContemId(ativas, idAtiva));
            Assert.False(ContemId(ativas, idDesativada));
            Assert.True(ContemId(desativadas, idDesativada));
            Assert.False(ContemId(desativadas, idAtiva));
            Assert.True(ContemId(todas, idAtiva));
            Assert.True(ContemId(todas, idDesativada));
        }

        /// <summary>Nome acentuado em maiusculas achado pelo termo em minusculas; % e _ sao texto literal (busca zero).</summary>
        [FatoPostgres]
        public async Task BuscaDeLocadoras_AcentuadoEmCaixaTrocada_ECuringasComoTextoLiteral()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            await PreCondicaoIdioma.ExigirIdiomaQueConverteAcentosAsync(cenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idAcentuada = await CriarLocadoraAsync(cenario, CnpjAcentuada, NomeAcentuada);

            JsonElement achada = await ListarAsync(http, tokenOperadora, SituacaoTodas, TermoAcentuadoMinusculas);
            Assert.True(ContemId(achada, idAcentuada));

            JsonElement percentual = await ListarAsync(http, tokenOperadora, SituacaoTodas, TermoPercentual);
            Assert.Equal(0, percentual.GetProperty(CampoTotal).GetInt32());

            JsonElement sublinhado = await ListarAsync(http, tokenOperadora, SituacaoTodas, TermoSublinhado);
            Assert.Equal(0, sublinhado.GetProperty(CampoTotal).GetInt32());
        }

        /// <summary>
        /// Reserva criada ANTES da desativacao: com a locadora desativada, "Minhas reservas" do cliente (GET /api/reservas) continua
        /// mostrando a reserva (a desativacao nao cancela nada; a lista do cliente nao filtra locadora desativada).
        /// </summary>
        [FatoPostgres]
        public async Task LocadoraDesativada_MinhasReservasDoClienteContinuamMostrando()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            DateTime agora = cenario.Relogio.Agora;

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                int idVeiculo = await Semente.VeiculoAsync(db, mundo.IdLocadoraA, mundo.IdCategoria, PlacaReservaMinhas, StatusVeiculo.DISPONIVEL, null, agora);
                await Semente.ReservaAsync(db, mundo.IdClienteA1, idVeiculo, agora);
            }

            string tokenCliente = await ClienteHttp.LoginClienteAsync(http, CpfClienteMinhas, Semente.SenhaDeTeste);
            int totalAntes = await TotalMinhasReservasAsync(http, tokenCliente);
            Assert.True(totalAntes >= 1);

            using HttpResponseMessage desativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaLocadoras + "/" + mundo.IdLocadoraA + "/situacao", tokenOperadora, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, desativar.StatusCode);

            Assert.Equal(totalAntes, await TotalMinhasReservasAsync(http, tokenCliente));
        }

        private static async Task<int> TotalMinhasReservasAsync(HttpClient http, string tokenCliente)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaMinhasReservas, tokenCliente, null);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            return corpo.GetProperty(CampoTotal).GetInt32();
        }

        private static async Task<JsonElement> ListarAsync(HttpClient http, string token, string situacao, string busca)
        {
            string url = RotaLocadoras + "?situacao=" + situacao + "&tamanhoPagina=" + TamanhoPaginaGrande;

            if (busca.Length > 0)
            {
                url += "&busca=" + Uri.EscapeDataString(busca);
            }

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, url, token, null);

            return await ClienteHttp.LerJsonAsync(resposta);
        }

        private static bool ContemId(JsonElement corpo, int idEmpresa)
        {
            return corpo.GetProperty(CampoItens).EnumerateArray().Any(item => item.GetProperty(CampoIdEmpresa).GetInt32() == idEmpresa);
        }

        private static async Task<int> CriarLocadoraAsync(CenarioPostgres cenario, string cnpj, string nome)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            return await Semente.EmpresaAsync(db, cnpj, nome, cenario.Relogio.Agora);
        }

        private static async Task<int> IdDaOperadoraAsync(CenarioPostgres cenario)
        {
            int? id = await cenario.ConsultarEscalarAsync<int>("SELECT id_empresa FROM empresa WHERE operadora = TRUE ORDER BY id_empresa LIMIT 1");

            return id ?? 0;
        }
    }
}
