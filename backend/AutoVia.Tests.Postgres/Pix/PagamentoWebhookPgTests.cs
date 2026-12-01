using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Pix;
using AutoVia.Integrations.Services.Pix;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Globalization;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using Xunit;

namespace AutoVia.Tests.Postgres.Pix
{
    /// <summary>
    /// Webhook do Mercado Pago (RF-33) em PostgreSQL real. A cobranca recebe um identificador NUMERICO no provedor de
    /// mentira (o webhook so aceita data.id com digitos, como o do Mercado Pago), ligado a referencia PAG-{id} da cobranca.
    /// Provas: assinatura invalida da 401 e nao muda a cobranca; duas entregas identicas ao mesmo tempo dao 200 e a
    /// cobranca e baixada UMA vez (uma baixa registrada e uma "ja paga").
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PagamentoWebhookPgTests
    {
        /// <summary>Rota publica do aviso do Mercado Pago.</summary>
        public const string RotaWebhook = "/api/pagamentos/webhook/mercadopago";

        /// <summary>Nome do cabecalho da assinatura.</summary>
        public const string CabecalhoAssinatura = "x-signature";

        /// <summary>Nome do cabecalho do id da requisicao.</summary>
        public const string CabecalhoRequestId = "x-request-id";

        /// <summary>Identificador numerico da cobranca no provedor de mentira (digitos, como no Mercado Pago).</summary>
        public const string IdentificadorNumerico = "900001";

        /// <summary>Segredo do webhook gravado no banco de TESTE (a integracao PAGAMENTO tem o segredo como DEFINIR_NO_BANCO).</summary>
        public const string SegredoDeTeste = "segredo-webhook-de-teste-2026";

        /// <summary>Carimbo de tempo usado na assinatura.</summary>
        public const string TsDeTeste = "1764500000";

        /// <summary>Id da requisicao usada na assinatura.</summary>
        public const string RequestIdDeTeste = "req-webhook-teste-001";

        /// <summary>Assinatura com o formato certo e o HMAC errado (64 zeros em hexadecimal).</summary>
        public const string V1Invalido = "0000000000000000000000000000000000000000000000000000000000000000";

        /// <summary>Valor da cobranca de teste.</summary>
        public const decimal ValorCobranca = 290m;

        /// <summary>Quantidade de linhas de baixa esperada: uma baixa e uma confirmacao de "ja paga".</summary>
        public const int BaixasEsperadas = 1;

        /// <summary>Quantidade de avisos "ja paga" esperada na entrega repetida.</summary>
        public const int JaPagoEsperado = 1;

        /// <summary>Consulta do status da cobranca.</summary>
        public const string SqlStatusCobranca = "SELECT status FROM pagamento WHERE id_pagamento = @p";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Assinatura invalida: 401, a cobranca continua PENDENTE e nada e baixado. Entrega valida em seguida: baixa.</summary>
        [FatoPostgres]
        public async Task AssinaturaInvalidaNaoMudaOPagamento()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            int idCobranca = await PrepararCobrancaAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string cabecalhoInvalido = "ts=" + TsDeTeste + ",v1=" + V1Invalido;
            using HttpResponseMessage recusada = await EnviarAvisoAsync(http, cabecalhoInvalido, RequestIdDeTeste);

            Assert.Equal(HttpStatusCode.Unauthorized, recusada.StatusCode);
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await cenario.ConsultarEscalarAsync<string>(SqlStatusCobranca, new NpgsqlParameter("p", idCobranca)));
        }

        /// <summary>Duas entregas identicas ao mesmo tempo: as duas respondem 200 e a cobranca e baixada uma vez so.</summary>
        [FatoPostgres]
        public async Task DuasEntregasIdenticasAoMesmoTempo_BaixamUmaVez()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            int idCobranca = await PrepararCobrancaAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string cabecalhoValido = "ts=" + TsDeTeste + ",v1=" + AssinarManifesto(IdentificadorNumerico, RequestIdDeTeste, TsDeTeste);

            HttpResponseMessage[] respostas = await ClienteHttp.ExecutarJuntosAsync(
                () => EnviarAvisoAsync(http, cabecalhoValido, RequestIdDeTeste),
                () => EnviarAvisoAsync(http, cabecalhoValido, RequestIdDeTeste));

            foreach (HttpResponseMessage resposta in respostas)
            {
                Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
                resposta.Dispose();
            }

            Assert.Equal(StatusPagamento.PAGO.ToString(), await cenario.ConsultarEscalarAsync<string>(SqlStatusCobranca, new NpgsqlParameter("p", idCobranca)));

            List<RegistroCapturado> registros = cenario.Fabrica.Log.Snapshot();
            string textoBaixado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogWebhookPagamentoBaixado, idCobranca, IdentificadorNumerico);
            string textoJaPago = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogWebhookPagamentoJaPago, idCobranca);

            Assert.Equal(BaixasEsperadas, ContarMensagens(registros, textoBaixado));
            Assert.Equal(JaPagoEsperado, ContarMensagens(registros, textoJaPago));
        }

        /// <summary>
        /// Encadeado (C2 + webhook): gera o PIX, o provedor cancela em corrida, o PIX e refeito com a referencia
        /// PAG-{id}-C{identificador}; o cliente paga esse PIX novo e o aviso (data.id do PIX novo) baixa a cobranca
        /// UMA vez, pela forma PIX. Enquanto isso, a outra cobranca (com o aviso do PIX dela) nao e baixada pelo aviso desta.
        /// </summary>
        [FatoPostgres]
        public async Task PixRefeitoAposCancelamento_RecebeBaixaPeloAvisoUmaVez()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario, provedorPixDeMentira: true, identificadorUnicoPorChamada: false);
            ProvedorPixDeMentiraUnico provedor = cenario.Fabrica.ProvedorPix!;
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenFinanceiro = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, "00000000272");
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 61, mundo.IdClienteA1, mundo.IdVendedorA);
            int idX = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, new DateOnly(2026, 12, 5), null, ValorCobranca);
            int idY = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, new DateOnly(2026, 12, 5), null, ValorCobranca);

            await cenario.ExecutarSqlAsync("UPDATE integration_setting SET valor = @s WHERE chave = 'webhook_secret' AND id_integration = (SELECT id_integration FROM integration WHERE codigo = 'PAGAMENTO')", new NpgsqlParameter("s", SegredoDeTeste));

            string x1 = await GerarPixAsync(http, tokenFinanceiro, idX);
            provedor.CancelarPeloTeste(x1);
            await cenario.ExecutarSqlAsync("UPDATE pagamento SET id_transacao = NULL, pix_expira_em = NULL, qr_code_base64 = NULL, pix_copia_e_cola = NULL WHERE id_pagamento = @p", new NpgsqlParameter("p", idX));
            string x2 = await GerarPixAsync(http, tokenFinanceiro, idX);

            Assert.NotEqual(x1, x2);
            Assert.Equal(string.Format(CultureInfo.InvariantCulture, "PAG-{0}-C{1}", idX, x1), provedor.ReferenciaDe(x2));

            string y1 = await GerarPixAsync(http, tokenFinanceiro, idY);
            provedor.CancelarPeloTeste(y1);
            await cenario.ExecutarSqlAsync("UPDATE pagamento SET id_transacao = NULL, pix_expira_em = NULL, qr_code_base64 = NULL, pix_copia_e_cola = NULL WHERE id_pagamento = @p", new NpgsqlParameter("p", idY));
            string y2 = await GerarPixAsync(http, tokenFinanceiro, idY);

            provedor.MarcarComoPagaPeloTeste(x2);

            using HttpResponseMessage aviso = await AvisoAsync(http, x2);

            Assert.Equal(HttpStatusCode.OK, aviso.StatusCode);
            Assert.Equal(StatusPagamento.PAGO.ToString(), await cenario.ConsultarEscalarAsync<string>(SqlStatusCobranca, new NpgsqlParameter("p", idX)));
            Assert.Equal("PIX", await cenario.ConsultarEscalarAsync<string>("SELECT forma FROM pagamento WHERE id_pagamento = @p", new NpgsqlParameter("p", idX)));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await cenario.ConsultarEscalarAsync<string>(SqlStatusCobranca, new NpgsqlParameter("p", idY)));

            string textoBaixado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogWebhookPagamentoBaixado, idX, x2);
            Assert.Equal(BaixasEsperadas, ContarMensagens(cenario.Fabrica.Log.Snapshot(), textoBaixado));

            provedor.MarcarComoPagaPeloTeste(y2);

            using HttpResponseMessage avisoDeY = await AvisoAsync(http, y2);

            Assert.Equal(HttpStatusCode.OK, avisoDeY.StatusCode);
            Assert.Equal(StatusPagamento.PAGO.ToString(), await cenario.ConsultarEscalarAsync<string>(SqlStatusCobranca, new NpgsqlParameter("p", idY)));
            Assert.Equal(BaixasEsperadas, ContarMensagens(cenario.Fabrica.Log.Snapshot(), string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogWebhookPagamentoBaixado, idY, y2)));
        }

        /// <summary>Gera (ou reabre) o PIX pelo financeiro e devolve o identificador do provedor.</summary>
        private static async Task<string> GerarPixAsync(HttpClient http, string token, int idCobranca)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, "/api/pagamentos/" + idCobranca + "/pix", token, null);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            System.Text.Json.JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);

            return corpo.GetProperty("identificadorProvedor").GetString() ?? string.Empty;
        }

        /// <summary>Envia um aviso assinado para o identificador informado (data.id) com o segredo de teste.</summary>
        private static Task<HttpResponseMessage> AvisoAsync(HttpClient http, string dataId)
        {
            string requestId = RequestIdDeTeste + dataId;
            string cabecalho = "ts=" + TsDeTeste + ",v1=" + AssinarManifesto(dataId, requestId, TsDeTeste);
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Post, RotaWebhook + "?data.id=" + dataId + "&type=payment");
            requisicao.Headers.Add(CabecalhoAssinatura, cabecalho);
            requisicao.Headers.Add(CabecalhoRequestId, requestId);
            requisicao.Content = new StringContent("{}", Encoding.UTF8, ClienteHttp.TipoJson);

            return http.SendAsync(requisicao);
        }

        /// <summary>Cria a cobranca PENDENTE, liga o identificador numerico e registra no provedor de mentira a cobranca PAGA. Devolve o id.</summary>
        private static async Task<int> PrepararCobrancaAsync(CenarioPostgres cenario)
        {
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 60, mundo.IdClienteA1, mundo.IdVendedorA);
            int idCobranca = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, new DateOnly(2026, 12, 5), null, ValorCobranca);

            await cenario.ExecutarSqlAsync(
                "UPDATE pagamento SET id_transacao = @t WHERE id_pagamento = @p",
                new NpgsqlParameter("t", IdentificadorNumerico),
                new NpgsqlParameter("p", idCobranca));

            await cenario.ExecutarSqlAsync(
                "UPDATE integration_setting SET valor = @s WHERE chave = 'webhook_secret' AND id_integration = (SELECT id_integration FROM integration WHERE codigo = 'PAGAMENTO')",
                new NpgsqlParameter("s", SegredoDeTeste));

            PixFakeStore loja = cenario.Fabrica.Services.GetRequiredService<PixFakeStore>();
            loja.ObterOuCriar(IdentificadorNumerico, () => new PixCobrancaResultado
            {
                IdentificadorProvedor = IdentificadorNumerico,
                ReferenciaExterna = string.Format(CultureInfo.InvariantCulture, "PAG-{0}", idCobranca),
                Status = PixStatusCobranca.AGUARDANDO_PAGAMENTO,
                Valor = ValorCobranca,
                Provedor = "FAKE"
            });
            loja.MarcarComoPaga(IdentificadorNumerico);

            return idCobranca;
        }

        /// <summary>Envia um aviso do Mercado Pago com a assinatura informada e o id da requisicao.</summary>
        private static Task<HttpResponseMessage> EnviarAvisoAsync(HttpClient http, string assinatura, string requestId)
        {
            string url = RotaWebhook + "?data.id=" + IdentificadorNumerico + "&type=payment";
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Post, url);
            requisicao.Headers.Add(CabecalhoAssinatura, assinatura);
            requisicao.Headers.Add(CabecalhoRequestId, requestId);
            requisicao.Content = new StringContent("{}", Encoding.UTF8, ClienteHttp.TipoJson);

            return http.SendAsync(requisicao);
        }

        /// <summary>HMAC-SHA256 hexadecimal (minusculo) do manifesto do aviso, com o segredo de teste.</summary>
        private static string AssinarManifesto(string dataId, string requestId, string ts)
        {
            string manifesto = "id:" + dataId + ";request-id:" + requestId + ";ts:" + ts + ";";
            byte[] hmac = HMACSHA256.HashData(Encoding.UTF8.GetBytes(SegredoDeTeste), Encoding.UTF8.GetBytes(manifesto));

            return Convert.ToHexString(hmac).ToLowerInvariant();
        }

        /// <summary>Conta as entradas capturadas cuja mensagem contem o texto informado.</summary>
        private static int ContarMensagens(List<RegistroCapturado> registros, string texto)
        {
            int total = 0;

            foreach (RegistroCapturado registro in registros)
            {
                if (registro.Mensagem.Contains(texto, StringComparison.Ordinal))
                {
                    total++;
                }
            }

            return total;
        }
    }
}
