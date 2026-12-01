using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Npgsql;
using System.Globalization;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Pix
{
    /// <summary>
    /// Correcoes de hoje do PIX (C1 e C2) em PostgreSQL real.
    /// C1: a validade gravada vem do relogio do projeto (900 s a partir dele), e passado o prazo pelo relogio do projeto
    /// a reabertura gera um PIX novo com outra validade.
    /// C2: PIX cancelado em corrida ganha um PIX novo na chamada seguinte, com a referencia PAG-{id}-C{identificador};
    /// cancelado de novo responde 409 sem terceira tentativa; dois pedidos ao mesmo tempo deixam um PIX gravado e
    /// nenhum PIX vivo sobrando no provedor.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PixCorrecoesPgTests
    {
        /// <summary>Validade padrao do PIX em segundos (script 24 e ConstantsPix.ExpiracaoPadraoSegundos).</summary>
        public const int ValidadeSegundos = 900;

        /// <summary>Tolerancia, em segundos, na comparacao das datas gravadas.</summary>
        public const double ToleranciaSegundos = 1.0;

        /// <summary>Quantas rodadas da corrida de geracao.</summary>
        public const int RodadasDeCorrida = 5;

        /// <summary>Codigo HTTP de sucesso.</summary>
        public const int CodigoOk = 200;

        /// <summary>Consulta do identificador gravado no pagamento.</summary>
        public const string SqlIdentificadorGravado = "SELECT id_transacao FROM pagamento WHERE id_pagamento = @p";

        /// <summary>Consulta da validade gravada no pagamento.</summary>
        public const string SqlValidadeGravada = "SELECT pix_expira_em FROM pagamento WHERE id_pagamento = @p";

        /// <summary>Limpa o PIX gravado no pagamento, como se a gravacao tivesse se perdido na corrida.</summary>
        public const string SqlLimparPix = "UPDATE pagamento SET id_transacao = NULL, pix_expira_em = NULL, qr_code_base64 = NULL, pix_copia_e_cola = NULL WHERE id_pagamento = @p";

        /// <summary>Nome da propriedade do identificador na resposta da visao do financeiro.</summary>
        public const string PropriedadeIdentificador = "identificadorProvedor";

        /// <summary>Vencimento futuro das cobrancas de teste.</summary>
        public static readonly DateOnly VencimentoFuturo = new DateOnly(2026, 12, 5);

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>C1: a validade gravada e o relogio do projeto + 900 s; avancando o relogio alem do prazo, a reabertura gera PIX novo com validade nova.</summary>
        [FatoPostgres]
        public async Task ValidadeDoPixVemDoRelogioDoProjeto_EAbreNovoAoPassarDoPrazo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, "00000000272");
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 70, mundo.IdClienteA1, mundo.IdVendedorA);
            int idCobranca = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VencimentoFuturo, null, 400m);

            string primeiro = await GerarAsync(http, token, idCobranca);
            DateTime? validadeUm = await cenario.ConsultarEscalarAsync<DateTime>(SqlValidadeGravada, new NpgsqlParameter("p", idCobranca));

            Assert.NotNull(validadeUm);
            Assert.True(Math.Abs((validadeUm!.Value - MomentoDoCenario.AddSeconds(ValidadeSegundos)).TotalSeconds) < ToleranciaSegundos,
                "A validade gravada nao e o relogio do projeto mais 900 s.");

            cenario.Relogio.Avancar(TimeSpan.FromMinutes(5));
            string reaberto = await GerarAsync(http, token, idCobranca);
            Assert.Equal(primeiro, reaberto);

            cenario.Relogio.Avancar(TimeSpan.FromMinutes(11));
            string novo = await GerarAsync(http, token, idCobranca);

            DateTime? validadeDois = await cenario.ConsultarEscalarAsync<DateTime>(SqlValidadeGravada, new NpgsqlParameter("p", idCobranca));
            DateTime esperadoDois = MomentoDoCenario.AddMinutes(16).AddSeconds(ValidadeSegundos);

            Assert.NotEqual(primeiro, novo);
            Assert.NotNull(validadeDois);
            Assert.True(Math.Abs((validadeDois!.Value - esperadoDois).TotalSeconds) < ToleranciaSegundos,
                "A validade do PIX novo nao saiu do relogio do projeto.");
        }

        /// <summary>C2: PIX cancelado em corrida ganha PIX novo com a referencia PAG-{id}-C{identificador}; cancelado de novo, 409 sem terceira tentativa.</summary>
        [FatoPostgres]
        public async Task PixCanceladoEmCorrida_GanhaPixNovoComReferenciaDeCancelado_EDepoisDa409SemTerceira()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario, provedorPixDeMentira: true, identificadorUnicoPorChamada: false);
            ProvedorPixDeMentiraUnico provedor = cenario.Fabrica.ProvedorPix!;
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, "00000000272");
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 71, mundo.IdClienteA1, mundo.IdVendedorA);
            int idCobranca = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VencimentoFuturo, null, 410m);

            string primeiro = await GerarAsync(http, token, idCobranca);

            provedor.CancelarPeloTeste(primeiro);
            await LimparPixAsync(cenario, idCobranca);

            string segundo = await GerarAsync(http, token, idCobranca);

            Assert.NotEqual(primeiro, segundo);
            Assert.Equal(segundo, await cenario.ConsultarEscalarAsync<string>(SqlIdentificadorGravado, new NpgsqlParameter("p", idCobranca)));
            Assert.Equal(string.Format(CultureInfo.InvariantCulture, "PAG-{0}-C{1}", idCobranca, primeiro), provedor.ReferenciaDe(segundo));

            provedor.CancelarPeloTeste(segundo);
            await LimparPixAsync(cenario, idCobranca);

            int criadasAntes = provedor.Criadas;

            using HttpResponseMessage terceira = await PedirPixAsync(http, token, idCobranca);

            Assert.Equal(HttpStatusCode.Conflict, terceira.StatusCode);
            Assert.Equal(ConstantsMessage.ErroPixGerarIndisponivel, await AuxiliaresVenda.DetalheDoProblemaAsync(terceira));
            Assert.Equal(criadasAntes, provedor.Criadas);
        }

        /// <summary>C2 (corrida): dois pedidos de geracao ao mesmo tempo, com provedor de identificador unico: um PIX gravado e nenhum PIX vivo sobrando. Repetido.</summary>
        [FatoPostgres]
        public async Task DoisPedidosDeGeracaoAoMesmoTempo_UmPixGravadoNenhumVivoSobrando()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario, provedorPixDeMentira: true, identificadorUnicoPorChamada: true);
            ProvedorPixDeMentiraUnico provedor = cenario.Fabrica.ProvedorPix!;
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, "00000000272");
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 72, mundo.IdClienteA1, mundo.IdVendedorA);

            for (int rodada = 1; rodada <= RodadasDeCorrida; rodada++)
            {
                int idCobranca = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VencimentoFuturo, null, 420m + rodada);

                HttpResponseMessage[] respostas = await ClienteHttp.ExecutarJuntosAsync(
                    () => PedirPixAsync(http, token, idCobranca),
                    () => PedirPixAsync(http, token, idCobranca));

                List<string> identificadores = new List<string>();

                foreach (HttpResponseMessage resposta in respostas)
                {
                    Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
                    JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
                    identificadores.Add(corpo.GetProperty(PropriedadeIdentificador).GetString() ?? string.Empty);
                    resposta.Dispose();
                }

                string gravado = await cenario.ConsultarEscalarAsync<string>(SqlIdentificadorGravado, new NpgsqlParameter("p", idCobranca)) ?? string.Empty;

                Assert.False(string.IsNullOrWhiteSpace(gravado));
                Assert.All(identificadores, identificador => Assert.Equal(gravado, identificador));
                Console.WriteLine("PIX_CORRIDA_RODADA=" + rodada + " CRIADAS_NO_PROVEDOR=" + (provedor.Criadas) + " VIVAS=" + provedor.VivasDaCobranca(idCobranca));
                Assert.Equal(1, provedor.VivasDaCobranca(idCobranca));
            }
        }

        /// <summary>Gera (ou reabre) o PIX pelo financeiro e devolve o identificador da resposta.</summary>
        private static async Task<string> GerarAsync(HttpClient http, string token, int idCobranca)
        {
            using HttpResponseMessage resposta = await PedirPixAsync(http, token, idCobranca);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);

            return corpo.GetProperty(PropriedadeIdentificador).GetString() ?? string.Empty;
        }

        /// <summary>Pede o PIX da cobranca pela rota do financeiro.</summary>
        private static Task<HttpResponseMessage> PedirPixAsync(HttpClient http, string token, int idCobranca)
        {
            return ClienteHttp.EnviarAsync(http, HttpMethod.Post, "/api/pagamentos/" + idCobranca + "/pix", token, null);
        }

        /// <summary>Apaga o PIX gravado da cobranca, como se a gravacao tivesse se perdido.</summary>
        private static Task LimparPixAsync(CenarioPostgres cenario, int idCobranca)
        {
            return cenario.ExecutarSqlAsync(SqlLimparPix, new NpgsqlParameter("p", idCobranca));
        }
    }
}
