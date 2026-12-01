using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using System.Data.Common;
using System.Diagnostics;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Financeiro
{
    /// <summary>
    /// Corrida entre a baixa e a rotina de atraso (contrato pagamento-atraso v3, correcao_corrida_baixa_30_11_2026), em PostgreSQL real.
    /// A baixa e simulada por uma transacao crua que grava PAGO e NAO confirma; a rotina (geral ou manual) fica presa na trava da
    /// linha; so depois a transacao confirma. A cobranca tem de continuar PAGA e fora da contagem da rotina. Tambem prova que a
    /// rota manual nao mexe em outra locadora, em origem desativada nem em caucao, e confere a forma do UPDATE executado.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class AtrasoCorridaBaixaPgTests
    {
        /// <summary>Baixa simulada: grava PAGO e a data da baixa na cobranca, sem confirmar (a transacao fica aberta).</summary>
        private const string SqlBaixaSimulada = "UPDATE pagamento SET status = 'PAGO', data_pagamento = @d WHERE id_pagamento = @p";

        /// <summary>Conta as rotinas de atraso presas numa trava de linha (UPDATE de pagamento esperando outra transacao).</summary>
        private const string SqlRotinaBloqueadaNaTrava = "SELECT COUNT(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock' AND query LIKE 'UPDATE%pagamento%'";

        /// <summary>Conta a cobranca paga com a data da baixa.</summary>
        private const string SqlPagamentoBaixado = "SELECT COUNT(*) FROM pagamento WHERE id_pagamento = @p AND status = 'PAGO' AND data_pagamento = @d";

        /// <summary>Desativa a locacao (origem) de uma cobranca.</summary>
        private const string SqlDesativarLocacao = "UPDATE locacao SET disabled_at = @d WHERE id_locacao = @p";

        /// <summary>Segundos maximos para a rotina ficar presa na trava antes de a prova falhar.</summary>
        private const int SegundosDeEsperaDaTrava = 20;

        /// <summary>Intervalo entre as consultas de pg_stat_activity.</summary>
        private const int MilissegundosEntreConsultas = 50;

        /// <summary>Data da baixa simulada.</summary>
        private static readonly DateOnly DataDaBaixa = new DateOnly(2026, 11, 30);

        /// <summary>Mensagem de falha quando a rotina nao fica presa na trava (a prova nao chegou ao ponto da corrida).</summary>
        private const string MensagemRotinaSemBloqueio = "A rotina de atraso nao ficou presa na trava da linha dentro do limite.";

        /// <summary>Captura o texto de cada UPDATE executado, sem suprimir: o comando roda no banco de teste de verdade.</summary>
        private sealed class CapturaSqlInterceptor : DbCommandInterceptor
        {
            public List<string> Atualizacoes { get; } = new List<string>();

            public override InterceptionResult<int> NonQueryExecuting(DbCommand command, CommandEventData eventData, InterceptionResult<int> result)
            {
                Atualizacoes.Add(command.CommandText);

                return result;
            }

            public override ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(DbCommand command, CommandEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
            {
                Atualizacoes.Add(command.CommandText);

                return ValueTask.FromResult(result);
            }
        }

        /// <summary>Rotina geral: a baixa commitada enquanto a rotina espera a trava nao pode ser desfeita (PAGO, data preservada, fora da contagem).</summary>
        [FatoPostgres]
        public async Task RotinaGeral_BaixaConfirmadaDuranteAEsperaDaTrava_CobrancaFicaPaga()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(FinanceiroPgTests.MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 301, mundo.IdClienteA1, mundo.IdVendedorA);
            int idCobranca = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 100m);

            await using NpgsqlConnection conexaoDaBaixa = await cenario.AbrirConexaoAsync();
            await using NpgsqlTransaction transacaoDaBaixa = await conexaoDaBaixa.BeginTransactionAsync();
            await using NpgsqlCommand comandoDaBaixa = new NpgsqlCommand(SqlBaixaSimulada, conexaoDaBaixa, transacaoDaBaixa);
            comandoDaBaixa.Parameters.Add(new NpgsqlParameter("d", DataDaBaixa));
            comandoDaBaixa.Parameters.Add(new NpgsqlParameter("p", idCobranca));
            await comandoDaBaixa.ExecuteNonQueryAsync();

            Task<int> rotina = Task.Run(() => FinanceiroPgTests.RodarRotinaGeralAsync(cenario));

            await AguardarRotinaNaTravaAsync(cenario, rotina);
            await transacaoDaBaixa.CommitAsync();

            int marcadas = await rotina;

            Assert.Equal(StatusPagamento.PAGO.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, idCobranca));
            Assert.Equal(1L, await ConferirBaixaAsync(cenario, idCobranca));
            Assert.Equal(0, marcadas);
        }

        /// <summary>Rota manual da locadora: a baixa confirmada enquanto a rota espera a trava nao pode ser desfeita (PAGO, data preservada, fora da contagem).</summary>
        [FatoPostgres]
        public async Task RotinaManual_BaixaConfirmadaDuranteAEsperaDaTrava_CobrancaFicaPaga()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(FinanceiroPgTests.MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenFinanceiro = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, FinanceiroPgTests.CpfFinanceiroA);
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 302, mundo.IdClienteA1, mundo.IdVendedorA);
            int idCobranca = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacao, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 100m);

            await using NpgsqlConnection conexaoDaBaixa = await cenario.AbrirConexaoAsync();
            await using NpgsqlTransaction transacaoDaBaixa = await conexaoDaBaixa.BeginTransactionAsync();
            await using NpgsqlCommand comandoDaBaixa = new NpgsqlCommand(SqlBaixaSimulada, conexaoDaBaixa, transacaoDaBaixa);
            comandoDaBaixa.Parameters.Add(new NpgsqlParameter("d", DataDaBaixa));
            comandoDaBaixa.Parameters.Add(new NpgsqlParameter("p", idCobranca));
            await comandoDaBaixa.ExecuteNonQueryAsync();

            Task<HttpResponseMessage> manual = Task.Run(() => ClienteHttp.EnviarAsync(http, HttpMethod.Post, FinanceiroPgTests.RotaProcessarAtrasos, tokenFinanceiro, null));

            await AguardarRotinaNaTravaAsync(cenario, manual);
            await transacaoDaBaixa.CommitAsync();

            using HttpResponseMessage resposta = await manual;

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(StatusPagamento.PAGO.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, idCobranca));
            Assert.Equal(1L, await ConferirBaixaAsync(cenario, idCobranca));
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            Assert.Equal(0, corpo.GetProperty(FinanceiroPgTests.PropriedadeQuantidadeAtualizada).GetInt32());
        }

        /// <summary>Rota manual: so marca a cobranca vencida da locadora de quem chama; outra locadora, origem desativada e caucao ficam PENDENTE.</summary>
        [FatoPostgres]
        public async Task RotinaManual_NaoMexeEmOutraLocadoraEmOrigemDesativadaNemEmCaucao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(FinanceiroPgTests.MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenFinanceiroA = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, FinanceiroPgTests.CpfFinanceiroA);

            int locacaoA = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 311, mundo.IdClienteA1, mundo.IdVendedorA);
            int locacaoADesativada = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 312, mundo.IdClienteA2, mundo.IdVendedorA);
            int locacaoB = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraB, 313, mundo.IdClienteB1, mundo.IdVendedorB);

            int pendenteVencidoA = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoA, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 100m);
            int caucaoVencidaA = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoA, TipoPagamento.CAUCAO, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 120m);
            int origemDesativada = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoADesativada, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 130m);
            int pendenteVencidoB = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoB, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 140m);

            await cenario.ExecutarSqlAsync(SqlDesativarLocacao, new NpgsqlParameter("d", cenario.Relogio.Agora), new NpgsqlParameter("p", locacaoADesativada));

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, FinanceiroPgTests.RotaProcessarAtrasos, tokenFinanceiroA, null);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            Assert.Equal(1, corpo.GetProperty(FinanceiroPgTests.PropriedadeQuantidadeAtualizada).GetInt32());

            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, pendenteVencidoA));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, caucaoVencidaA));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, origemDesativada));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, pendenteVencidoB));
        }

        /// <summary>Rotina geral: origem desativada e caucao ficam PENDENTE; a vencida de origem ativa de cada locadora vira ATRASADO.</summary>
        [FatoPostgres]
        public async Task RotinaGeral_NaoMexeEmOrigemDesativadaNemEmCaucao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(FinanceiroPgTests.MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);

            int locacaoA = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 321, mundo.IdClienteA1, mundo.IdVendedorA);
            int locacaoADesativada = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 322, mundo.IdClienteA2, mundo.IdVendedorA);
            int locacaoB = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraB, 323, mundo.IdClienteB1, mundo.IdVendedorB);

            int pendenteVencidoA = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoA, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 100m);
            int caucaoVencidaA = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoA, TipoPagamento.CAUCAO, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 120m);
            int origemDesativada = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoADesativada, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 130m);
            int pendenteVencidoB = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoB, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 140m);

            await cenario.ExecutarSqlAsync(SqlDesativarLocacao, new NpgsqlParameter("d", cenario.Relogio.Agora), new NpgsqlParameter("p", locacaoADesativada));

            int marcadas = await FinanceiroPgTests.RodarRotinaGeralAsync(cenario);

            Assert.Equal(2, marcadas);
            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, pendenteVencidoA));
            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, pendenteVencidoB));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, caucaoVencidaA));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, origemDesativada));
        }

        /// <summary>
        /// S5d (30/11/2026): sem cobranca vencida, as duas rotinas saem com 0 e nao executam nenhum UPDATE (a lista de ids vazia
        /// para antes da gravacao).
        /// </summary>
        [FatoPostgres]
        public async Task AtualizacaoDeAtrasos_SemVencidos_SaiComZeroSemExecutarUpdate()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(FinanceiroPgTests.MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            DateOnly hoje = DateOnly.FromDateTime(FinanceiroPgTests.MomentoDoCenario);

            CapturaSqlInterceptor capturaGeral = new CapturaSqlInterceptor();
            await using AutoViaDbContext dbGeral = CriarContextoCapturado(cenario, 0, capturaGeral);
            PagamentoRepository repositorioGeral = new PagamentoRepository(dbGeral, new LogService(NullLogger<LogService>.Instance));
            CapturaSqlInterceptor capturaManual = new CapturaSqlInterceptor();
            await using AutoViaDbContext dbManual = CriarContextoCapturado(cenario, mundo.IdLocadoraA, capturaManual);
            PagamentoRepository repositorioManual = new PagamentoRepository(dbManual, new LogService(NullLogger<LogService>.Instance));

            Assert.Equal(0, await repositorioGeral.AtualizarAtrasosTodasLocadorasAsync(hoje, cenario.Relogio.Agora));
            Assert.Equal(0, await repositorioManual.AtualizarAtrasosDaLocadoraAsync(hoje, cenario.Relogio.Agora));
            Assert.Empty(capturaGeral.Atualizacoes);
            Assert.Empty(capturaManual.Atualizacoes);
        }

        /// <summary>
        /// S3 (30/11/2026): a rota manual com IdEmpresaContexto zero (sem locadora no contexto) devolve 0 e nao grava nada: as
        /// cobrancas vencidas de todas as locadoras continuam PENDENTE.
        /// </summary>
        [FatoPostgres]
        public async Task RotinaManual_SemLocadoraNoContexto_DevolveZeroENaoGravaNada()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(FinanceiroPgTests.MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            int locacaoA = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 341, mundo.IdClienteA1, mundo.IdVendedorA);
            int locacaoB = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraB, 342, mundo.IdClienteB1, mundo.IdVendedorB);
            int pendenteVencidoA = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoA, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 100m);
            int pendenteVencidoB = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoB, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 140m);

            DateOnly hoje = DateOnly.FromDateTime(FinanceiroPgTests.MomentoDoCenario);
            CapturaSqlInterceptor captura = new CapturaSqlInterceptor();
            await using AutoViaDbContext db = CriarContextoCapturado(cenario, 0, captura);
            PagamentoRepository repositorio = new PagamentoRepository(db, new LogService(NullLogger<LogService>.Instance));

            int marcadas = await repositorio.AtualizarAtrasosDaLocadoraAsync(hoje, cenario.Relogio.Agora);

            Assert.Equal(0, marcadas);
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, pendenteVencidoA));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, pendenteVencidoB));
            Assert.Empty(captura.Atualizacoes);
        }

        /// <summary>Forma do UPDATE nas duas rotinas: a condicao do status fica na linha alvo, sem subconsulta nem juncao, e o UPDATE roda de verdade.</summary>
        [FatoPostgres]
        public async Task AtualizacaoDeAtrasos_UpdateTemACondicaoNaLinhaAlvoSemSubconsulta()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(FinanceiroPgTests.MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            int locacaoA = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 331, mundo.IdClienteA1, mundo.IdVendedorA);
            int pendenteVencidoA = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoA, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 100m);

            DateOnly hoje = DateOnly.FromDateTime(FinanceiroPgTests.MomentoDoCenario);
            DateTime agora = cenario.Relogio.Agora;

            CapturaSqlInterceptor capturaGeral = new CapturaSqlInterceptor();
            await using AutoViaDbContext dbGeral = CriarContextoCapturado(cenario, 0, capturaGeral);
            PagamentoRepository repositorioGeral = new PagamentoRepository(dbGeral, new LogService(NullLogger<LogService>.Instance));

            int marcadasGeral = await repositorioGeral.AtualizarAtrasosTodasLocadorasAsync(hoje, agora);

            Assert.Equal(1, marcadasGeral);
            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, pendenteVencidoA));
            ConferirFormaDoUpdate(capturaGeral);

            int locacaoB = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraB, 332, mundo.IdClienteB1, mundo.IdVendedorB);
            int pendenteVencidoB = await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoB, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, FinanceiroPgTests.VencidoOntem, null, 150m);

            CapturaSqlInterceptor capturaManual = new CapturaSqlInterceptor();
            await using AutoViaDbContext dbManual = CriarContextoCapturado(cenario, mundo.IdLocadoraB, capturaManual);
            PagamentoRepository repositorioManual = new PagamentoRepository(dbManual, new LogService(NullLogger<LogService>.Instance));

            int marcadasManual = await repositorioManual.AtualizarAtrasosDaLocadoraAsync(hoje, agora);

            Assert.Equal(1, marcadasManual);
            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await FinanceiroPgTests.StatusDoPagamentoAsync(cenario, pendenteVencidoB));
            ConferirFormaDoUpdate(capturaManual);
        }

        /// <summary>Confere a forma do UPDATE capturado: um comando, sem subconsulta, sem juncao e com o status na clausula WHERE da propria tabela.</summary>
        private static void ConferirFormaDoUpdate(CapturaSqlInterceptor captura)
        {
            string comando = Assert.Single(captura.Atualizacoes);

            Assert.StartsWith("UPDATE pagamento", comando, StringComparison.Ordinal);
            Assert.DoesNotContain("SELECT", comando, StringComparison.Ordinal);
            Assert.DoesNotContain("FROM", comando, StringComparison.Ordinal);
            Assert.DoesNotContain("JOIN", comando, StringComparison.Ordinal);
            Assert.DoesNotContain("EXISTS", comando, StringComparison.Ordinal);

            int inicioDoWhere = comando.IndexOf("WHERE", StringComparison.Ordinal);

            Assert.True(inicioDoWhere > 0);

            string clausulaWhere = comando.Substring(inicioDoWhere);

            Assert.Contains("status", clausulaWhere, StringComparison.Ordinal);
            Assert.Contains("'PENDENTE'", clausulaWhere, StringComparison.Ordinal);
            Assert.Contains("disabled_at", clausulaWhere, StringComparison.Ordinal);
            Assert.Contains("'CAUCAO'", clausulaWhere, StringComparison.Ordinal);
            Assert.Contains("data_vencimento", clausulaWhere, StringComparison.Ordinal);
        }

        /// <summary>Contexto do EF sobre o banco do cenario, com o interceptor de captura. Sem locadora (0) ou com a locadora informada.</summary>
        private static AutoViaDbContext CriarContextoCapturado(CenarioPostgres cenario, int idEmpresa, CapturaSqlInterceptor captura)
        {
            DbContextOptions<AutoViaDbContext> opcoes = new DbContextOptionsBuilder<AutoViaDbContext>(BancosPostgres.CriarOpcoes(ConfiguracaoPostgres.MontarConexaoDoBanco(cenario.NomeBanco)))
                .AddInterceptors(captura)
                .Options;
            ContextoEmpresa contexto = new ContextoEmpresa(new LogService(NullLogger<LogService>.Instance));

            if (idEmpresa > 0)
            {
                contexto.Definir(idEmpresa, 1, CargoFuncionario.FINANCEIRO, false);
            }

            return new AutoViaDbContext(opcoes, contexto);
        }

        /// <summary>
        /// Espera, com limite de tempo medido por Stopwatch, ate uma rotina de atraso ficar presa na trava de linha. Se a rotina
        /// ja tiver falhado, para com a excecao dela (S5e); se terminou sem ficar presa, a prova falha com a mensagem de sempre.
        /// </summary>
        private static async Task AguardarRotinaNaTravaAsync(CenarioPostgres cenario, Task rotina)
        {
            Stopwatch cronometro = Stopwatch.StartNew();

            while (cronometro.Elapsed < TimeSpan.FromSeconds(SegundosDeEsperaDaTrava))
            {
                if (rotina.IsCompleted)
                {
                    await rotina;
                    Assert.Fail(MensagemRotinaSemBloqueio);
                }

                long bloqueadas = await cenario.ConsultarEscalarAsync<long>(SqlRotinaBloqueadaNaTrava);

                if (bloqueadas > 0L)
                {
                    return;
                }

                await Task.Delay(TimeSpan.FromMilliseconds(MilissegundosEntreConsultas));
            }

            Assert.Fail(MensagemRotinaSemBloqueio);
        }

        /// <summary>Quantas vezes a cobranca esta paga com a data da baixa (1 = PAGO com a data preservada).</summary>
        private static async Task<long> ConferirBaixaAsync(CenarioPostgres cenario, int idCobranca)
        {
            long quantidade = await cenario.ConsultarEscalarAsync<long>(SqlPagamentoBaixado, new NpgsqlParameter("p", idCobranca), new NpgsqlParameter("d", DataDaBaixa));

            return quantidade;
        }
    }
}
