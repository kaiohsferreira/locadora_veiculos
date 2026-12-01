using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Npgsql;
using System.Net;
using Xunit;

namespace AutoVia.Tests.Postgres.Financeiro
{
    /// <summary>
    /// P2a e P2b em PostgreSQL real.
    /// P2a: o painel financeiro com 200 pagamentos de semente FIXA (status, tipo, vencimento e pagamento variados, duas
    /// locadoras) bate, cartao a cartao, com as consultas SQL do contrato painel-financeiro.
    /// P2b: baixa manual e rotina de atraso ao mesmo tempo, dez vezes: a baixa nunca se perde (a cobranca fica PAGA).
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PainelVolumeBaixaConcorrentePgTests
    {
        /// <summary>Semente fixa do sorteio dos pagamentos (mesma sequencia em toda execucao).</summary>
        public const int SementeFixa = 20261130;

        /// <summary>Quantidade de pagamentos do conjunto de volume.</summary>
        public const int QuantidadePagamentos = 200;

        /// <summary>Quantidade de rodadas da corrida de baixa com a rotina.</summary>
        public const int RodadasDeBaixa = 10;

        /// <summary>Consulta: quantos pagamentos o conjunto tem na locadora A (com origem em locacao).</summary>
        public const string SqlPagamentosDaLocadoraA = "SELECT COUNT(*) FROM pagamento p JOIN locacao l ON l.id_locacao = p.id_locacao JOIN veiculo v ON v.id_veiculo = l.id_veiculo WHERE v.id_empresa = @e AND p.disabled_at IS NULL";

        /// <summary>Consulta: status e data de pagamento de uma cobranca.</summary>
        public const string SqlDataPagamento = "SELECT data_pagamento FROM pagamento WHERE id_pagamento = @p";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Painel com 200 pagamentos de semente fixa: os quatro cartoes de cada locadora batem com o SQL do contrato.</summary>
        [FatoPostgres]
        public async Task PainelComDuzentosPagamentos_BateComOSqlDoContrato()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenA = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, "00000000272");
            string tokenB = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, "00000000353");

            List<int> locacoesA = new List<int>();
            List<int> locacoesB = new List<int>();

            for (int i = 0; i < 6; i++)
            {
                locacoesA.Add(await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 200 + i, i % 2 == 0 ? mundo.IdClienteA1 : mundo.IdClienteA2, mundo.IdVendedorA));
            }

            for (int i = 0; i < 4; i++)
            {
                locacoesB.Add(await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraB, 220 + i, mundo.IdClienteB1, mundo.IdVendedorB));
            }

            Random sorteio = new Random(SementeFixa);
            TipoPagamento[] tipos = { TipoPagamento.DIARIA, TipoPagamento.COBRANCA_EXTRA, TipoPagamento.CAUCAO };
            StatusPagamento[] status = { StatusPagamento.PENDENTE, StatusPagamento.PAGO, StatusPagamento.ATRASADO, StatusPagamento.CANCELADO };

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                for (int i = 0; i < QuantidadePagamentos; i++)
                {
                    bool daLocadoraA = sorteio.Next(10) < 6;
                    int idLocacao = daLocadoraA ? locacoesA[sorteio.Next(locacoesA.Count)] : locacoesB[sorteio.Next(locacoesB.Count)];
                    StatusPagamento estado = status[sorteio.Next(status.Length)];
                    DateOnly vencimento = new DateOnly(2026, 11, 1).AddDays(sorteio.Next(0, 60));
                    DateOnly? pagamento = estado == StatusPagamento.PAGO ? vencimento.AddDays(sorteio.Next(-5, 6)) : null;

                    db.Pagamentos.Add(new Pagamento
                    {
                        IdLocacao = idLocacao,
                        Tipo = tipos[sorteio.Next(tipos.Length)],
                        Valor = 50m + sorteio.Next(0, 850) + (sorteio.Next(0, 100) / 100m),
                        DataVencimento = vencimento,
                        DataPagamento = pagamento,
                        Status = estado,
                        CreatedAt = MomentoDoCenario,
                        UpdatedAt = MomentoDoCenario
                    });
                }

                await db.SaveChangesAsync();
            }

            Assert.Equal((long)QuantidadePagamentos, await cenario.ConsultarEscalarAsync<long>("SELECT COUNT(*) FROM pagamento"));

            FinanceiroPgTests.ValoresDoPainel painelA = await FinanceiroPgTests.LerPainelAsync(http, tokenA);
            FinanceiroPgTests.ValoresDoPainel painelB = await FinanceiroPgTests.LerPainelAsync(http, tokenB);

            Assert.True(await cenario.ConsultarEscalarAsync<long>(SqlPagamentosDaLocadoraA, new NpgsqlParameter("e", mundo.IdLocadoraA)) > 0L);

            await ConferirContraSqlAsync(cenario, painelA, mundo.IdLocadoraA);
            await ConferirContraSqlAsync(cenario, painelB, mundo.IdLocadoraB);

            Assert.True(painelA.QuantidadeRecebido + painelA.QuantidadeAReceber + painelA.QuantidadeEmAtraso + painelA.QuantidadeTicket > 0);
            Assert.True(painelB.QuantidadeRecebido + painelB.QuantidadeAReceber + painelB.QuantidadeEmAtraso + painelB.QuantidadeTicket > 0);
        }

        /// <summary>Baixa manual e rotina de atraso ao mesmo tempo, dez vezes: a cobranca fica PAGA, a baixa nunca se perde.</summary>
        [FatoPostgres]
        public async Task BaixaManualEAtrasoAoMesmoTempo_BaixaNaoSePerde()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenFinanceiro = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, "00000000272");
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 240, mundo.IdClienteA1, mundo.IdVendedorA);

            for (int rodada = 1; rodada <= RodadasDeBaixa; rodada++)
            {
                int idCobranca = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, new DateOnly(2026, 11, 25), null, 300m + rodada);

                TaskCompletionSource<bool> partida = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);

                Task<HttpResponseMessage> baixa = Task.Run(async () =>
                {
                    await partida.Task;
                    return await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, "/api/pagamentos/" + idCobranca + "/baixa", tokenFinanceiro, new
                    {
                        forma = "DINHEIRO",
                        confirmarBaixaComPixGerado = false
                    });
                });

                Task<int> rotina = Task.Run(async () =>
                {
                    await partida.Task;
                    return await FinanceiroPgTests.RodarRotinaGeralAsync(cenario);
                });

                partida.SetResult(true);

                await Task.WhenAll(baixa, rotina);

                using HttpResponseMessage resposta = await baixa;

                Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
                Assert.Equal(StatusPagamento.PAGO.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, idCobranca));
                Assert.Equal(1L, await cenario.ConsultarEscalarAsync<long>("SELECT COUNT(*) FROM pagamento WHERE id_pagamento = @p AND data_pagamento IS NOT NULL", new NpgsqlParameter("p", idCobranca)));
            }
        }

        /// <summary>Confere os quatro cartoes com o SQL do contrato, no mesmo periodo e com o mesmo "hoje" da API.</summary>
        private static async Task ConferirContraSqlAsync(CenarioPostgres cenario, FinanceiroPgTests.ValoresDoPainel painel, int idEmpresa)
        {
            Assert.Equal(await FinanceiroPgTests.SqlDecimalAsync(cenario, FinanceiroPgTests.SqlRecebidoSoma, idEmpresa), painel.RecebidoValor);
            Assert.Equal(await FinanceiroPgTests.SqlLongAsync(cenario, FinanceiroPgTests.SqlRecebidoQuantidade, idEmpresa), painel.QuantidadeRecebido);
            Assert.Equal(await FinanceiroPgTests.SqlDecimalAsync(cenario, FinanceiroPgTests.SqlAReceberSoma, idEmpresa), painel.AReceberValor);
            Assert.Equal(await FinanceiroPgTests.SqlLongAsync(cenario, FinanceiroPgTests.SqlAReceberQuantidade, idEmpresa), painel.QuantidadeAReceber);
            Assert.Equal(await FinanceiroPgTests.SqlDecimalAsync(cenario, FinanceiroPgTests.SqlEmAtrasoSoma, idEmpresa), painel.EmAtrasoValor);
            Assert.Equal(await FinanceiroPgTests.SqlLongAsync(cenario, FinanceiroPgTests.SqlEmAtrasoQuantidade, idEmpresa), painel.QuantidadeEmAtraso);
            decimal somaTicket = await FinanceiroPgTests.SqlDecimalAsync(cenario, FinanceiroPgTests.SqlTicketSoma, idEmpresa);
            int quantidadeTicket = await FinanceiroPgTests.SqlLongAsync(cenario, FinanceiroPgTests.SqlTicketQuantidade, idEmpresa);
            Assert.Equal(quantidadeTicket == 0 ? 0m : Math.Round(somaTicket / quantidadeTicket, 2), painel.TicketMedioValor);
            Assert.Equal(await FinanceiroPgTests.SqlLongAsync(cenario, FinanceiroPgTests.SqlTicketQuantidade, idEmpresa), painel.QuantidadeTicket);
        }
    }
}
