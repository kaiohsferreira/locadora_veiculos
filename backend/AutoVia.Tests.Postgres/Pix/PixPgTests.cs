using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Integrations.Communication.Pix;
using AutoVia.Integrations.Services.Pix;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Pix
{
    /// <summary>
    /// PIX da cobranca (RF-32) em PostgreSQL real, com o provedor de mentira (FAKE) e o relogio controlado.
    /// Gerar pelo financeiro e pelo cliente grava identificador, QR, copia e cola e validade; reabrir devolve o mesmo PIX;
    /// cobranca de outra locadora da 404 e o provedor nao e chamado; baixa em dinheiro com PIX gerado pede confirmacao
    /// (409) e, confirmada, cancela o PIX no provedor; caucao e cobranca paga dao 409.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PixPgTests
    {
        /// <summary>Rota de geracao/reabertura do PIX pelo financeiro (recebe o id da cobranca).</summary>
        public const string RotaPixFuncionario = "/api/pagamentos/";

        /// <summary>Rota de geracao/reabertura do PIX pelo cliente.</summary>
        public const string RotaPixCliente = "/api/pagamentos/meus/";

        /// <summary>Rota de baixa manual da cobranca.</summary>
        public const string RotaBaixa = "/api/pagamentos/";

        /// <summary>Sufixo da rota de PIX.</summary>
        public const string SufixoPix = "/pix";

        /// <summary>Sufixo da rota de baixa.</summary>
        public const string SufixoBaixa = "/baixa";

        /// <summary>Nome da propriedade do identificador do provedor na resposta.</summary>
        public const string PropriedadeIdentificador = "identificadorProvedor";

        /// <summary>Nome da propriedade da copia e cola na resposta.</summary>
        public const string PropriedadeCopiaECola = "copiaECola";

        /// <summary>Nome da propriedade do QR na resposta.</summary>
        public const string PropriedadeQr = "qrCodeBase64";

        /// <summary>Forma de pagamento usada na baixa manual (texto do PIX ou dinheiro).</summary>
        public const string FormaDinheiro = "DINHEIRO";

        /// <summary>CPF do cliente A1 (cadastro aprovado na locadora A; senha de teste).</summary>
        public const string CpfClienteA1 = "39053344705";

        /// <summary>Consulta do identificador e da copia e cola gravados no pagamento.</summary>
        public const string SqlPixGravado = "SELECT id_transacao FROM pagamento WHERE id_pagamento = @p";

        /// <summary>Consulta da copia e cola gravada no pagamento.</summary>
        public const string SqlCopiaGravada = "SELECT pix_copia_e_cola FROM pagamento WHERE id_pagamento = @p";

        /// <summary>Consulta da validade gravada no pagamento.</summary>
        public const string SqlValidadeGravada = "SELECT pix_expira_em FROM pagamento WHERE id_pagamento = @p";

        /// <summary>Consulta do QR gravado no pagamento.</summary>
        public const string SqlQrGravado = "SELECT qr_code_base64 FROM pagamento WHERE id_pagamento = @p";

        /// <summary>Consulta do status da cobranca.</summary>
        public const string SqlStatusCobranca = "SELECT status FROM pagamento WHERE id_pagamento = @p";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Vencimento futuro da cobranca de teste.</summary>
        public static readonly DateOnly VencimentoFuturo = new DateOnly(2026, 12, 5);

        /// <summary>Gerar pelo financeiro grava identificador, QR, copia e cola e validade; reabrir devolve o mesmo PIX.</summary>
        [FatoPostgres]
        public async Task GerarPixGravaTudoEReabrirDevolveOMesmo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenFinanceiroA = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, "00000000272");
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 50, mundo.IdClienteA1, mundo.IdVendedorA);
            int idCobranca = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VencimentoFuturo, null, 250m);

            using HttpResponseMessage primeira = await GerarPixFuncionarioAsync(http, tokenFinanceiroA, idCobranca);
            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            JsonElement corpoPrimeira = await ClienteHttp.LerJsonAsync(primeira);
            string identificador = corpoPrimeira.GetProperty(PropriedadeIdentificador).GetString() ?? string.Empty;
            string copia = corpoPrimeira.GetProperty(PropriedadeCopiaECola).GetString() ?? string.Empty;

            Assert.False(string.IsNullOrWhiteSpace(identificador));
            Assert.False(string.IsNullOrWhiteSpace(copia));
            Assert.False(string.IsNullOrWhiteSpace(corpoPrimeira.GetProperty(PropriedadeQr).GetString()));

            Assert.Equal(identificador, await cenario.ConsultarEscalarAsync<string>(SqlPixGravado, new NpgsqlParameter("p", idCobranca)));
            Assert.Equal(copia, await cenario.ConsultarEscalarAsync<string>(SqlCopiaGravada, new NpgsqlParameter("p", idCobranca)));
            Assert.NotNull(await cenario.ConsultarEscalarAsync<string>(SqlQrGravado, new NpgsqlParameter("p", idCobranca)));
            DateTime? validade = await cenario.ConsultarEscalarAsync<DateTime>(SqlValidadeGravada, new NpgsqlParameter("p", idCobranca));
            Assert.NotNull(validade);

            using HttpResponseMessage reaberta = await GerarPixFuncionarioAsync(http, tokenFinanceiroA, idCobranca);
            Assert.Equal(HttpStatusCode.OK, reaberta.StatusCode);
            JsonElement corpoReaberta = await ClienteHttp.LerJsonAsync(reaberta);

            Assert.Equal(identificador, corpoReaberta.GetProperty(PropriedadeIdentificador).GetString());
            Assert.Equal(copia, corpoReaberta.GetProperty(PropriedadeCopiaECola).GetString());
        }

        /// <summary>Cobranca de OUTRA locadora da 404 e o provedor nao e chamado (a quantidade de cobrancas no provedor nao muda).</summary>
        [FatoPostgres]
        public async Task CobrancaDeOutraLocadora_Da404ESemChamarOProvedor()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenFinanceiroB = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, "00000000353");
            int idLocacaoA = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 51, mundo.IdClienteA1, mundo.IdVendedorA);
            int idCobrancaA = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VencimentoFuturo, null, 260m);

            PixFakeStore loja = cenario.Fabrica.Services.GetRequiredService<PixFakeStore>();
            int antes = loja.Quantidade;

            using HttpResponseMessage alheia = await GerarPixFuncionarioAsync(http, tokenFinanceiroB, idCobrancaA);

            Assert.Equal(HttpStatusCode.NotFound, alheia.StatusCode);
            Assert.Equal(antes, loja.Quantidade);
            Assert.Null(await cenario.ConsultarEscalarAsync<string>(SqlPixGravado, new NpgsqlParameter("p", idCobrancaA)));
        }

        /// <summary>O cliente gera o PIX da PROPRIA cobranca; reabrir devolve o mesmo.</summary>
        [FatoPostgres]
        public async Task PixDoClienteGravaEReabreMesmo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenCliente = await ClienteHttp.LoginClienteAsync(http, CpfClienteA1, Semente.SenhaDeTeste);
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 52, mundo.IdClienteA1, mundo.IdVendedorA);
            int idCobranca = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VencimentoFuturo, null, 270m);

            using HttpResponseMessage primeira = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaPixCliente + idCobranca + SufixoPix, tokenCliente, null);
            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            JsonElement corpoPrimeira = await ClienteHttp.LerJsonAsync(primeira);
            string copia = corpoPrimeira.GetProperty(PropriedadeCopiaECola).GetString() ?? string.Empty;

            Assert.False(string.IsNullOrWhiteSpace(copia));
            Assert.False(string.IsNullOrWhiteSpace(corpoPrimeira.GetProperty(PropriedadeQr).GetString()));

            string? identificador = await cenario.ConsultarEscalarAsync<string>(SqlPixGravado, new NpgsqlParameter("p", idCobranca));
            Assert.False(string.IsNullOrWhiteSpace(identificador));
            Assert.Equal(copia, await cenario.ConsultarEscalarAsync<string>(SqlCopiaGravada, new NpgsqlParameter("p", idCobranca)));

            using HttpResponseMessage reaberta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaPixCliente + idCobranca + SufixoPix, tokenCliente, null);
            Assert.Equal(HttpStatusCode.OK, reaberta.StatusCode);
            Assert.Equal(copia, (await ClienteHttp.LerJsonAsync(reaberta)).GetProperty(PropriedadeCopiaECola).GetString());
            Assert.Equal(identificador, await cenario.ConsultarEscalarAsync<string>(SqlPixGravado, new NpgsqlParameter("p", idCobranca)));
        }

        /// <summary>Baixa em dinheiro com PIX gerado pede confirmacao (409, nada muda); confirmada, baixa e cancela o PIX no provedor.</summary>
        [FatoPostgres]
        public async Task BaixaEmDinheiroComPixGerado_PedeConfirmacaoECancelaOPix()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenFinanceiroA = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, "00000000272");
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 53, mundo.IdClienteA1, mundo.IdVendedorA);
            int idCobranca = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VencimentoFuturo, null, 280m);

            using HttpResponseMessage pix = await GerarPixFuncionarioAsync(http, tokenFinanceiroA, idCobranca);
            Assert.Equal(HttpStatusCode.OK, pix.StatusCode);
            string identificador = (await ClienteHttp.LerJsonAsync(pix)).GetProperty(PropriedadeIdentificador).GetString() ?? string.Empty;

            using HttpResponseMessage semConfirmacao = await BaixarAsync(http, tokenFinanceiroA, idCobranca, FormaDinheiro, false);
            Assert.Equal(HttpStatusCode.Conflict, semConfirmacao.StatusCode);
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await cenario.ConsultarEscalarAsync<string>(SqlStatusCobranca, new NpgsqlParameter("p", idCobranca)));

            using HttpResponseMessage comConfirmacao = await BaixarAsync(http, tokenFinanceiroA, idCobranca, FormaDinheiro, true);
            Assert.Equal(HttpStatusCode.OK, comConfirmacao.StatusCode);
            Assert.Equal(StatusPagamento.PAGO.ToString(), await cenario.ConsultarEscalarAsync<string>(SqlStatusCobranca, new NpgsqlParameter("p", idCobranca)));

            PixFakeStore loja = cenario.Fabrica.Services.GetRequiredService<PixFakeStore>();
            PixCobrancaResultado? cobrancaNaLoja = loja.Obter(identificador);
            Assert.NotNull(cobrancaNaLoja);
            Assert.Equal(PixStatusCobranca.CANCELADA, cobrancaNaLoja!.Status);
        }

        /// <summary>Caucao e cobranca ja paga nao geram PIX: 409 nas duas.</summary>
        [FatoPostgres]
        public async Task CaucaoEPagaNaoGeramPix_Da409()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenFinanceiroA = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, "00000000272");
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 54, mundo.IdClienteA1, mundo.IdVendedorA);
            int idCaucao = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.CAUCAO, StatusPagamento.PENDENTE, VencimentoFuturo, null, 300m);
            int idPaga = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PAGO, VencimentoFuturo, VencimentoFuturo, 310m);

            using HttpResponseMessage caucao = await GerarPixFuncionarioAsync(http, tokenFinanceiroA, idCaucao);
            Assert.Equal(HttpStatusCode.Conflict, caucao.StatusCode);

            using HttpResponseMessage paga = await GerarPixFuncionarioAsync(http, tokenFinanceiroA, idPaga);
            Assert.Equal(HttpStatusCode.Conflict, paga.StatusCode);
        }

        private static Task<HttpResponseMessage> GerarPixFuncionarioAsync(HttpClient http, string token, int idCobranca)
        {
            return ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaPixFuncionario + idCobranca + SufixoPix, token, null);
        }

        private static Task<HttpResponseMessage> BaixarAsync(HttpClient http, string token, int idCobranca, string forma, bool confirmar)
        {
            object corpo = new
            {
                forma = forma,
                confirmarBaixaComPixGerado = confirmar
            };

            return ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaBaixa + idCobranca + SufixoBaixa, token, corpo);
        }
    }
}
