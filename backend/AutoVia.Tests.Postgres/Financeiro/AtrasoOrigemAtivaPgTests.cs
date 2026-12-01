using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Globalization;
using System.Net;
using Xunit;
using VendaEntidade = AutoVia.Core.Entities.PgSql.Venda;

namespace AutoVia.Tests.Postgres.Financeiro
{
    /// <summary>
    /// C6 e C7 em PostgreSQL real. C6: a rotina (geral e a manual da locadora) so marca cobranca cuja locacao ou venda
    /// de origem esta ATIVA; a de origem desativada fica como esta. C7: a rotina so registra log quando marcou algo.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class AtrasoOrigemAtivaPgTests
    {
        /// <summary>Rota da rota manual de atraso da locadora.</summary>
        public const string RotaProcessarAtrasos = "/api/pagamentos/atrasos/processar";

        /// <summary>Consulta: status de uma cobranca.</summary>
        public const string SqlStatus = "SELECT status FROM pagamento WHERE id_pagamento = @p";

        /// <summary>Instante fixo do cenario (o "hoje" da rotina).</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Vencimento anterior a hoje (cobranca vencida).</summary>
        public static readonly DateOnly Vencido = new DateOnly(2026, 11, 25);

        /// <summary>Prefixo fixo da mensagem de log da rotina (antes do numero).</summary>
        public static readonly string PrefixoLogAtrasos = ConstantsMessage.InfoAtrasosAtualizados.Substring(0, ConstantsMessage.InfoAtrasosAtualizados.IndexOf("{0}", StringComparison.Ordinal));

        /// <summary>Rotina geral: marca a cobranca de locacao ativa e a de venda ativa; nao marca as de origem desativada.</summary>
        [FatoPostgres]
        public async Task RotinaGeral_NaoMarcaOrigemDesativada_MarcaAsDeOrigemAtiva()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);

            int locacaoAtiva = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 80, mundo.IdClienteA1, mundo.IdVendedorA);
            int locacaoDesativada = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 81, mundo.IdClienteA2, mundo.IdVendedorA);
            await cenario.ExecutarSqlAsync("UPDATE locacao SET disabled_at = now() WHERE id_locacao = @l", new NpgsqlParameter("l", locacaoDesativada));

            int vendaAtiva = await CriarVendaComPendenteAsync(cenario, mundo, mundo.IdLocadoraA, 82);
            int vendaDesativada = await CriarVendaComPendenteAsync(cenario, mundo, mundo.IdLocadoraA, 83);
            await cenario.ExecutarSqlAsync("UPDATE venda SET disabled_at = now() WHERE id_venda = @v", new NpgsqlParameter("v", vendaDesativada));

            int pagamentoLocacaoAtiva = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoAtiva, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, Vencido, null, 100m);
            int pagamentoLocacaoDesativada = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoDesativada, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, Vencido, null, 110m);
            int pagamentoVendaAtiva = await CriarPagamentoDeVendaAsync(cenario, vendaAtiva, 120m);
            int pagamentoVendaDesativada = await CriarPagamentoDeVendaAsync(cenario, vendaDesativada, 130m);

            int marcados = await FinanceiroPgTests.RodarRotinaGeralAsync(cenario);

            Assert.Equal(2, marcados);
            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await StatusDe(cenario, pagamentoLocacaoAtiva));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await StatusDe(cenario, pagamentoLocacaoDesativada));
            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await StatusDe(cenario, pagamentoVendaAtiva));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await StatusDe(cenario, pagamentoVendaDesativada));
        }

        /// <summary>Rota manual da locadora: a mesma regra (ignora a origem desativada).</summary>
        [FatoPostgres]
        public async Task RotinaManual_TambemIgnoraOrigemDesativada()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenFinanceiro = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, "00000000272");

            int locacaoAtiva = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 84, mundo.IdClienteA1, mundo.IdVendedorA);
            int locacaoDesativada = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 85, mundo.IdClienteA2, mundo.IdVendedorA);
            await cenario.ExecutarSqlAsync("UPDATE locacao SET disabled_at = now() WHERE id_locacao = @l", new NpgsqlParameter("l", locacaoDesativada));

            int pagamentoAtivo = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoAtiva, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, Vencido, null, 140m);
            int pagamentoDesativado = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoDesativada, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, Vencido, null, 150m);

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaProcessarAtrasos, tokenFinanceiro, null);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(1, (await ClienteHttp.LerJsonAsync(resposta)).GetProperty(FinanceiroPgTests.PropriedadeQuantidadeAtualizada).GetInt32());
            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await StatusDe(cenario, pagamentoAtivo));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await StatusDe(cenario, pagamentoDesativado));
        }

        /// <summary>C7: sem nada a marcar a rotina nao registra o log de atrasos; com uma cobranca a marcar, o log aparece (controle).</summary>
        [FatoPostgres]
        public async Task RotinaSemNadaAMarcar_NaoRegistraLog_ComUmaMarcadaRegistra()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);

            int marcadosSemNada = await FinanceiroPgTests.RodarRotinaGeralAsync(cenario);

            Assert.Equal(0, marcadosSemNada);
            Assert.Equal(0, ContarLogsDaRotina(cenario));

            int locacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 86, mundo.IdClienteA1, mundo.IdVendedorA);
            await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, Vencido, null, 160m);

            int marcadosComUma = await FinanceiroPgTests.RodarRotinaGeralAsync(cenario);

            Assert.Equal(1, marcadosComUma);
            Assert.Equal(1, ContarLogsDaRotina(cenario));
        }

        /// <summary>Conta as entradas de log da rotina de atrasos (pelo prefixo fixo da mensagem).</summary>
        private static int ContarLogsDaRotina(CenarioPostgres cenario)
        {
            int total = 0;

            foreach (AutoVia.Tests.Postgres.Arcabouco.RegistroCapturado registro in cenario.Fabrica.Log.Snapshot())
            {
                if (registro.Mensagem.Contains(PrefixoLogAtrasos, StringComparison.Ordinal))
                {
                    total++;
                }
            }

            return total;
        }

        private static async Task<string> StatusDe(CenarioPostgres cenario, int idPagamento)
        {
            return await cenario.ConsultarEscalarAsync<string>(SqlStatus, new NpgsqlParameter("p", idPagamento)) ?? string.Empty;
        }

        /// <summary>Cria uma venda do veiculo novo da locadora (venda ativa ou depois desativada) e devolve o id.</summary>
        private static async Task<int> CriarVendaComPendenteAsync(CenarioPostgres cenario, MundoVenda mundo, int idEmpresa, int numero)
        {
            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, idEmpresa, mundo.IdCategoria, AuxiliaresVenda.Placa(9200 + numero), StatusVeiculo.VENDIDO, AuxiliaresVenda.ValorVendaReferencia);

            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            VendaEntidade venda = new VendaEntidade
            {
                IdVeiculo = idVeiculo,
                IdCliente = mundo.IdClienteA1,
                IdFuncionario = mundo.IdVendedorA,
                DataVenda = new DateOnly(2026, 11, 1),
                ValorVenda = AuxiliaresVenda.ValorVendaReferencia,
                FormaPagamento = FormaPagamentoVenda.A_VISTA,
                StatusDocumentacao = StatusDocumentacaoVenda.PENDENTE,
                CreatedAt = cenario.Relogio.Agora,
                UpdatedAt = cenario.Relogio.Agora
            };

            db.Vendas.Add(venda);
            await db.SaveChangesAsync();

            return venda.IdVenda;
        }

        /// <summary>Cria a cobranca PENDENTE vencida com origem em venda e devolve o id.</summary>
        private static async Task<int> CriarPagamentoDeVendaAsync(CenarioPostgres cenario, int idVenda, decimal valor)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            Pagamento pagamento = new Pagamento
            {
                IdVenda = idVenda,
                Tipo = TipoPagamento.VENDA,
                Valor = valor,
                DataVencimento = Vencido,
                Status = StatusPagamento.PENDENTE,
                CreatedAt = cenario.Relogio.Agora,
                UpdatedAt = cenario.Relogio.Agora
            };

            db.Pagamentos.Add(pagamento);
            await db.SaveChangesAsync();

            return pagamento.IdPagamento;
        }
    }
}
