using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using System.Net;
using System.Text.Json;
using VendaEntidade = AutoVia.Core.Entities.PgSql.Venda;
using ManutencaoEntidade = AutoVia.Core.Entities.PgSql.Manutencao;
using Xunit;

namespace AutoVia.Tests.Postgres.CustoResultadoFrota
{
    /// <summary>
    /// Tela 10 (GET /api/painel/custo-resultado-frota, lote 4 de 30/11/2026) em PostgreSQL real, com o relogio do cenario (30/11/2026):
    /// custo total e por tipo iguais ao SQL (RF-40: soma da coluna custo das ordens encerradas no periodo, sem custo nulo, sem
    /// desativada, sem outra locadora); faturamento igual ao recebido do painel financeiro; periodo anterior e variacao com dados
    /// de verdade; tempo medio igual ao SQL; token de outra locadora nao soma nada; gestor de frota sem valores e administrador com
    /// todos. So roda com AUTOVIA_TESTE_PG_CONEXAO.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class CustoResultadoFrotaPgTests
    {
        private const string Rota = "/api/painel/custo-resultado-frota";
        private const string PeriodoNovembro = "?de=2026-11-01&ate=2026-11-30";
        private const string CpfAdministradorA = "00000004001";
        private const string CpfGestorA = "00000004002";
        private const string CpfAdministradorB = "00000004003";
        private const int NumeroLocacaoUm = 201;
        private const int NumeroLocacaoDois = 202;
        private const int NumeroLocacaoTres = 203;
        private const int KmDasOrdens = 10000;
        private const int QuantidadeLocacoesDistintasEsperada = 2;
        private const string PropCustoTotal = "custoTotal";
        private const string PropCustoPreventiva = "custoPreventiva";
        private const string PropCustoCorretiva = "custoCorretiva";
        private const string PropFaturamento = "faturamento";
        private const string PropFaturamentoLocacoes = "faturamentoLocacoes";
        private const string PropFaturamentoSeminovos = "faturamentoSeminovos";
        private const string PropFaturamentoAnterior = "faturamentoAnterior";
        private const string PropVariacao = "variacaoFaturamentoPercentual";
        private const string PropDeAnterior = "deAnterior";
        private const string PropAteAnterior = "ateAnterior";
        private const string PropTicketMedio = "ticketMedioLocacao";
        private const string PropQuantidadeLocacoes = "quantidadeLocacoesFaturadas";
        private const string PropOrdensAbertas = "ordensAbertas";
        private const string PropOrdensEncerradas = "quantidadeOrdensEncerradas";
        private const string PropVeiculosEmManutencao = "veiculosEmManutencao";
        private const string PropTotalVeiculosEmOperacao = "totalVeiculosEmOperacao";
        private const string PropTempoMedio = "tempoMedioOficinaDias";
        private const string PropPercentualLocacoes = "percentualLocacoes";
        private const string PropPercentualSeminovos = "percentualSeminovos";
        private const string TipoPreventiva = "PREVENTIVA";
        private const string TipoCorretiva = "CORRETIVA";
        private const string SqlCustoEncerradas = "SELECT COALESCE(SUM(m.custo), 0) FROM manutencao m JOIN veiculo v ON v.id_veiculo = m.id_veiculo WHERE m.disabled_at IS NULL AND v.id_empresa = @e AND m.data_saida BETWEEN @de AND @ate";
        private const string SqlCustoDoTipo = SqlCustoEncerradas + " AND m.tipo = @t";
        private const string SqlTempoMedio = "SELECT AVG(m.data_saida - m.data_entrada) FROM manutencao m JOIN veiculo v ON v.id_veiculo = m.id_veiculo WHERE m.disabled_at IS NULL AND v.id_empresa = @e AND m.data_saida BETWEEN @de AND @ate";
        private const string SqlOrdensAbertas = "SELECT COUNT(*) FROM manutencao m JOIN veiculo v ON v.id_veiculo = m.id_veiculo WHERE m.disabled_at IS NULL AND m.data_saida IS NULL AND v.id_empresa = @e";
        private const string SqlOrdensAbertasDoTipo = "SELECT COUNT(*) FROM manutencao m JOIN veiculo v ON v.id_veiculo = m.id_veiculo WHERE m.disabled_at IS NULL AND m.data_saida IS NULL AND v.id_empresa = @e AND m.tipo = @t";
        private const string PropDe = "de";
        private const string PropAte = "ate";
        private const string PropOrdensAbertasPreventivas = "ordensAbertasPreventivas";
        private const string PropOrdensAbertasCorretivas = "ordensAbertasCorretivas";
        private const string SqlVeiculosEmManutencao = "SELECT COUNT(*) FROM veiculo WHERE disabled_at IS NULL AND id_empresa = @e AND status = 'MANUTENCAO'";
        private const string SqlVeiculosEmOperacao = "SELECT COUNT(*) FROM veiculo WHERE disabled_at IS NULL AND id_empresa = @e AND status NOT IN ('VENDIDO', 'BAIXADO')";

        private static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);
        private static readonly DateOnly DeDoPeriodo = new DateOnly(2026, 11, 1);
        private static readonly DateOnly AteDoPeriodo = new DateOnly(2026, 11, 30);

        private static NpgsqlParameter[] ParametrosDoPeriodo(int idEmpresa)
        {
            return new NpgsqlParameter[]
            {
                new NpgsqlParameter("e", idEmpresa),
                new NpgsqlParameter("de", DeDoPeriodo),
                new NpgsqlParameter("ate", AteDoPeriodo)
            };
        }

        private static async Task<JsonElement> ObterAsync(HttpClient http, string token, string query)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, Rota + query, token, null);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            return await ClienteHttp.LerJsonAsync(resposta);
        }

        /// <summary>Cria um veiculo da locadora com o status informado e devolve o id.</summary>
        private static Task<int> CriarVeiculoAsync(CenarioPostgres cenario, int idEmpresa, int idCategoria, int numero, StatusVeiculo status)
        {
            return AuxiliaresVenda.CriarVeiculoAsync(cenario, idEmpresa, idCategoria, AuxiliaresVenda.Placa(numero), status, null);
        }

        /// <summary>Cria uma ordem de manutencao do veiculo (desativada quando pedido) e devolve o id.</summary>
        private static async Task<int> CriarOrdemAsync(CenarioPostgres cenario, int idVeiculo, TipoManutencao tipo, decimal? custo, DateOnly entrada, DateOnly? saida, bool desativada = false)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            ManutencaoEntidade ordem = new ManutencaoEntidade
            {
                IdVeiculo = idVeiculo,
                Tipo = tipo,
                Custo = custo,
                DataEntrada = entrada,
                DataSaida = saida,
                KmRegistrado = KmDasOrdens,
                CreatedAt = cenario.Relogio.Agora,
                UpdatedAt = cenario.Relogio.Agora,
                DisabledAt = desativada ? cenario.Relogio.Agora : null
            };

            db.Manutencoes.Add(ordem);
            await db.SaveChangesAsync();

            return ordem.IdManutencao;
        }

        /// <summary>Venda paga de seminovo da locadora: venda, pagamento de origem venda (VENDA, PAGO) na data informada.</summary>
        private static async Task CriarVendaPagaAsync(CenarioPostgres cenario, int idEmpresa, int idCliente, int idFuncionario, decimal valor, DateOnly data)
        {
            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, idEmpresa, await IdCategoriaAsync(cenario), AuxiliaresVenda.Placa(9500 + idEmpresa), StatusVeiculo.VENDIDO, AuxiliaresVenda.ValorVendaReferencia);

            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            VendaEntidade venda = new VendaEntidade
            {
                IdVeiculo = idVeiculo,
                IdCliente = idCliente,
                IdFuncionario = idFuncionario,
                DataVenda = data,
                ValorVenda = valor,
                FormaPagamento = FormaPagamentoVenda.A_VISTA,
                StatusDocumentacao = StatusDocumentacaoVenda.PENDENTE,
                CreatedAt = cenario.Relogio.Agora,
                UpdatedAt = cenario.Relogio.Agora
            };

            db.Vendas.Add(venda);
            await db.SaveChangesAsync();

            Pagamento pagamento = new Pagamento
            {
                IdVenda = venda.IdVenda,
                Tipo = TipoPagamento.VENDA,
                Valor = valor,
                DataVencimento = data,
                DataPagamento = data,
                Status = StatusPagamento.PAGO,
                CreatedAt = cenario.Relogio.Agora,
                UpdatedAt = cenario.Relogio.Agora
            };

            db.Pagamentos.Add(pagamento);
            await db.SaveChangesAsync();
        }

        private static async Task<int> IdCategoriaAsync(CenarioPostgres cenario)
        {
            int? id = await cenario.ConsultarEscalarAsync<int>("SELECT MIN(id_categoria) FROM categoria");

            return id ?? 0;
        }

        /// <summary>
        /// Locadora A: seis ordens (duas preventivas e duas corretivas encerradas no periodo, uma de custo nulo, uma desativada, uma
        /// fora do periodo e uma aberta), frota com manutencao, locado, disponivel, vendido e baixado, locacoes com cobrancas PAGO
        /// (locacao e caucao e pendente e fora do periodo) e um seminovo pago. Locacao 201 e 202 recebem no periodo; 203 no anterior.
        /// </summary>
        private static async Task SemearLocadoraAAsync(CenarioPostgres cenario, MundoVenda mundo)
        {
            int idA = mundo.IdLocadoraA;
            int idCategoria = mundo.IdCategoria;

            int veiculoUm = await CriarVeiculoAsync(cenario, idA, idCategoria, 9001, StatusVeiculo.DISPONIVEL);
            int veiculoDois = await CriarVeiculoAsync(cenario, idA, idCategoria, 9002, StatusVeiculo.DISPONIVEL);
            int veiculoTres = await CriarVeiculoAsync(cenario, idA, idCategoria, 9003, StatusVeiculo.DISPONIVEL);
            int veiculoQuatro = await CriarVeiculoAsync(cenario, idA, idCategoria, 9004, StatusVeiculo.DISPONIVEL);
            int veiculoCinco = await CriarVeiculoAsync(cenario, idA, idCategoria, 9005, StatusVeiculo.DISPONIVEL);
            int veiculoSeis = await CriarVeiculoAsync(cenario, idA, idCategoria, 9006, StatusVeiculo.DISPONIVEL);
            await CriarVeiculoAsync(cenario, idA, idCategoria, 9007, StatusVeiculo.MANUTENCAO);
            await CriarVeiculoAsync(cenario, idA, idCategoria, 9008, StatusVeiculo.MANUTENCAO);
            await CriarVeiculoAsync(cenario, idA, idCategoria, 9009, StatusVeiculo.VENDIDO);
            await CriarVeiculoAsync(cenario, idA, idCategoria, 9010, StatusVeiculo.BAIXADO);

            await CriarOrdemAsync(cenario, veiculoUm, TipoManutencao.PREVENTIVA, 100m, new DateOnly(2026, 11, 2), new DateOnly(2026, 11, 5));
            await CriarOrdemAsync(cenario, veiculoDois, TipoManutencao.CORRETIVA, 250.50m, new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 14));
            await CriarOrdemAsync(cenario, veiculoTres, TipoManutencao.CORRETIVA, null, new DateOnly(2026, 11, 15), new DateOnly(2026, 11, 16));
            await CriarOrdemAsync(cenario, veiculoQuatro, TipoManutencao.PREVENTIVA, 80m, new DateOnly(2026, 11, 18), new DateOnly(2026, 11, 20), desativada: true);
            await CriarOrdemAsync(cenario, veiculoCinco, TipoManutencao.PREVENTIVA, 500m, new DateOnly(2026, 10, 20), new DateOnly(2026, 10, 28));
            await CriarOrdemAsync(cenario, veiculoSeis, TipoManutencao.CORRETIVA, 70m, new DateOnly(2026, 11, 19), null);

            int locacaoUm = await FinanceiroPgTests.CriarLocacaoAsync(cenario, idA, NumeroLocacaoUm, mundo.IdClienteA1, mundo.IdAtendenteA);
            int locacaoDois = await FinanceiroPgTests.CriarLocacaoAsync(cenario, idA, NumeroLocacaoDois, mundo.IdClienteA1, mundo.IdAtendenteA);
            int locacaoTres = await FinanceiroPgTests.CriarLocacaoAsync(cenario, idA, NumeroLocacaoTres, mundo.IdClienteA1, mundo.IdAtendenteA);

            await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoUm, TipoPagamento.DIARIA, StatusPagamento.PAGO, new DateOnly(2026, 11, 5), new DateOnly(2026, 11, 5), 300m);
            await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoDois, TipoPagamento.DIARIA, StatusPagamento.PAGO, new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 10), 200m);
            await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoUm, TipoPagamento.COBRANCA_EXTRA, StatusPagamento.PAGO, new DateOnly(2026, 11, 20), new DateOnly(2026, 11, 20), 50m);
            await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoTres, TipoPagamento.DIARIA, StatusPagamento.PAGO, new DateOnly(2026, 10, 15), new DateOnly(2026, 10, 15), 400m);
            await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoTres, TipoPagamento.CAUCAO, StatusPagamento.PAGO, new DateOnly(2026, 11, 3), new DateOnly(2026, 11, 3), 1000m);
            await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoDois, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, new DateOnly(2026, 11, 25), null, 75m);
            await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoUm, TipoPagamento.DIARIA, StatusPagamento.PAGO, new DateOnly(2026, 9, 30), new DateOnly(2026, 9, 30), 777m);

            await CriarVendaPagaAsync(cenario, idA, mundo.IdClienteA1, mundo.IdAtendenteA, 1000m, new DateOnly(2026, 11, 12));
        }

        /// <summary>Locadora B: uma ordem encerrada no periodo (custo 999) e nenhuma cobranca recebida.</summary>
        private static async Task SemearLocadoraBAsync(CenarioPostgres cenario, MundoVenda mundo)
        {
            int veiculoB = await CriarVeiculoAsync(cenario, mundo.IdLocadoraB, mundo.IdCategoria, 9101, StatusVeiculo.DISPONIVEL);

            await CriarOrdemAsync(cenario, veiculoB, TipoManutencao.CORRETIVA, 999m, new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 12));
        }

        /// <summary>Custo total, por tipo, quantidade, ordens abertas, frota e tempo medio batem com o SQL puro; faturamento igual ao painel financeiro; anterior e variacao com dados.</summary>
        [FatoPostgres]
        public async Task CustoEFaturamento_BatemComSqlEComOPainelFinanceiro()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenAdmin = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministradorA, CargoFuncionario.ADMINISTRADOR);
            await SemearLocadoraAAsync(cenario, mundo);

            JsonElement corpo = await ObterAsync(http, tokenAdmin, PeriodoNovembro);

            decimal custoSql = await cenario.ConsultarEscalarAsync<decimal>(SqlCustoEncerradas, ParametrosDoPeriodo(mundo.IdLocadoraA));
            decimal custoPreventivaSql = await cenario.ConsultarEscalarAsync<decimal>(SqlCustoDoTipo, ParametrosDoPeriodo(mundo.IdLocadoraA).Append(new NpgsqlParameter("t", TipoPreventiva)).ToArray());
            decimal custoCorretivaSql = await cenario.ConsultarEscalarAsync<decimal>(SqlCustoDoTipo, ParametrosDoPeriodo(mundo.IdLocadoraA).Append(new NpgsqlParameter("t", TipoCorretiva)).ToArray());
            decimal mediaSql = await cenario.ConsultarEscalarAsync<decimal>(SqlTempoMedio, ParametrosDoPeriodo(mundo.IdLocadoraA));
            long abertasSql = await cenario.ConsultarEscalarAsync<long>(SqlOrdensAbertas, new NpgsqlParameter("e", mundo.IdLocadoraA));
            long manutencaoSql = await cenario.ConsultarEscalarAsync<long>(SqlVeiculosEmManutencao, new NpgsqlParameter("e", mundo.IdLocadoraA));
            long operacaoSql = await cenario.ConsultarEscalarAsync<long>(SqlVeiculosEmOperacao, new NpgsqlParameter("e", mundo.IdLocadoraA));

            Assert.Equal(350.50m, custoSql);
            Assert.Equal(custoSql, corpo.GetProperty(PropCustoTotal).GetDecimal());
            Assert.Equal(custoPreventivaSql, corpo.GetProperty(PropCustoPreventiva).GetDecimal());
            Assert.Equal(custoCorretivaSql, corpo.GetProperty(PropCustoCorretiva).GetDecimal());
            Assert.Equal(3, corpo.GetProperty(PropOrdensEncerradas).GetInt32());
            Assert.Equal(Math.Round(mediaSql, 1, MidpointRounding.AwayFromZero), corpo.GetProperty(PropTempoMedio).GetDecimal());
            Assert.Equal((int)abertasSql, corpo.GetProperty(PropOrdensAbertas).GetInt32());
            Assert.Equal((int)manutencaoSql, corpo.GetProperty(PropVeiculosEmManutencao).GetInt32());
            Assert.Equal((int)operacaoSql, corpo.GetProperty(PropTotalVeiculosEmOperacao).GetInt32());

            decimal faturamento = corpo.GetProperty(PropFaturamento).GetDecimal();
            decimal recebidoPainel = (await FinanceiroPgTests.LerPainelAsync(http, tokenAdmin)).RecebidoValor;
            Assert.Equal(recebidoPainel, faturamento);
            Assert.Equal(1550m, faturamento);
            Assert.Equal(550m, corpo.GetProperty(PropFaturamentoLocacoes).GetDecimal());
            Assert.Equal(1000m, corpo.GetProperty(PropFaturamentoSeminovos).GetDecimal());
            Assert.Equal(faturamento, corpo.GetProperty(PropFaturamentoLocacoes).GetDecimal() + corpo.GetProperty(PropFaturamentoSeminovos).GetDecimal());

            Assert.Equal("2026-10-02", corpo.GetProperty(PropDeAnterior).GetString());
            Assert.Equal("2026-10-31", corpo.GetProperty(PropAteAnterior).GetString());
            Assert.Equal(400m, corpo.GetProperty(PropFaturamentoAnterior).GetDecimal());
            Assert.Equal(287.5m, corpo.GetProperty(PropVariacao).GetDecimal());

            Assert.Equal(QuantidadeLocacoesDistintasEsperada, corpo.GetProperty(PropQuantidadeLocacoes).GetInt32());
            Assert.Equal(275.00m, corpo.GetProperty(PropTicketMedio).GetDecimal());
            Assert.Equal(35.5m, corpo.GetProperty(PropPercentualLocacoes).GetDecimal());
            Assert.Equal(64.5m, corpo.GetProperty(PropPercentualSeminovos).GetDecimal());
        }

        /// <summary>Gestor de frota nao ve valores (campos nulos); administrador ve todos.</summary>
        [FatoPostgres]
        public async Task GestorDeFrota_TemValoresNulos_EAdministradorTemTodos()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenGestor = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfGestorA, CargoFuncionario.GESTOR_FROTA);
            string tokenAdmin = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministradorA, CargoFuncionario.ADMINISTRADOR);
            await SemearLocadoraAAsync(cenario, mundo);

            JsonElement gestor = await ObterAsync(http, tokenGestor, PeriodoNovembro);
            JsonElement administrador = await ObterAsync(http, tokenAdmin, PeriodoNovembro);

            Assert.Equal(JsonValueKind.Null, gestor.GetProperty(PropFaturamento).ValueKind);
            Assert.Equal(JsonValueKind.Null, gestor.GetProperty(PropFaturamentoAnterior).ValueKind);
            Assert.Equal(JsonValueKind.Null, gestor.GetProperty(PropVariacao).ValueKind);
            Assert.Equal(JsonValueKind.Null, gestor.GetProperty(PropTicketMedio).ValueKind);
            Assert.Equal(350.50m, gestor.GetProperty(PropCustoTotal).GetDecimal());
            Assert.Equal(1550m, administrador.GetProperty(PropFaturamento).GetDecimal());
            Assert.Equal(287.5m, administrador.GetProperty(PropVariacao).GetDecimal());
        }

        /// <summary>Token de outra locadora ve so as suas ordens; a locadora A nao entra na soma dela.</summary>
        [FatoPostgres]
        public async Task TokenDeOutraLocadora_NaoSomaNadaDaPrimeira()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenB = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfAdministradorB, CargoFuncionario.ADMINISTRADOR);
            await SemearLocadoraAAsync(cenario, mundo);
            await SemearLocadoraBAsync(cenario, mundo);

            JsonElement corpo = await ObterAsync(http, tokenB, PeriodoNovembro);

            Assert.Equal(999m, corpo.GetProperty(PropCustoTotal).GetDecimal());
            Assert.Equal(1, corpo.GetProperty(PropOrdensEncerradas).GetInt32());
            Assert.Equal(0m, corpo.GetProperty(PropFaturamento).GetDecimal());
            Assert.Equal(0, corpo.GetProperty(PropOrdensAbertas).GetInt32());
            Assert.Equal(0, corpo.GetProperty(PropVeiculosEmManutencao).GetInt32());
        }

        /// <summary>Borda inclusiva do periodo: saida em de e em ate entra; um dia antes e um dia depois ficam fora. Confere com o SQL.</summary>
        [FatoPostgres]
        public async Task BordaInclusiva_DoPeriodo_BateComOSql()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministradorA, CargoFuncionario.ADMINISTRADOR);
            int idA = mundo.IdLocadoraA;
            int idCategoria = mundo.IdCategoria;
            int umDiaAntes = await CriarVeiculoAsync(cenario, idA, idCategoria, 9201, StatusVeiculo.DISPONIVEL);
            int naDataInicial = await CriarVeiculoAsync(cenario, idA, idCategoria, 9202, StatusVeiculo.DISPONIVEL);
            int naDataFinal = await CriarVeiculoAsync(cenario, idA, idCategoria, 9203, StatusVeiculo.DISPONIVEL);
            int umDiaDepois = await CriarVeiculoAsync(cenario, idA, idCategoria, 9204, StatusVeiculo.DISPONIVEL);

            await CriarOrdemAsync(cenario, umDiaAntes, TipoManutencao.PREVENTIVA, 1000m, new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 4));
            await CriarOrdemAsync(cenario, naDataInicial, TipoManutencao.PREVENTIVA, 10m, new DateOnly(2026, 11, 3), new DateOnly(2026, 11, 5));
            await CriarOrdemAsync(cenario, naDataFinal, TipoManutencao.CORRETIVA, 20m, new DateOnly(2026, 11, 18), new DateOnly(2026, 11, 20));
            await CriarOrdemAsync(cenario, umDiaDepois, TipoManutencao.CORRETIVA, 2000m, new DateOnly(2026, 11, 19), new DateOnly(2026, 11, 21));

            JsonElement corpo = await ObterAsync(http, token, "?de=2026-11-05&ate=2026-11-20");
            decimal custoSql = await cenario.ConsultarEscalarAsync<decimal>(SqlCustoEncerradas, new NpgsqlParameter("e", idA), new NpgsqlParameter("de", new DateOnly(2026, 11, 5)), new NpgsqlParameter("ate", new DateOnly(2026, 11, 20)));

            Assert.Equal(30m, custoSql);
            Assert.Equal(custoSql, corpo.GetProperty(PropCustoTotal).GetDecimal());
            Assert.Equal(2, corpo.GetProperty(PropOrdensEncerradas).GetInt32());
        }

        /// <summary>Ordens abertas separadas por tipo batem com o SQL (e nao so o total); a ordem ja encerrada nao conta.</summary>
        [FatoPostgres]
        public async Task OrdensAbertasPorTipo_BatemComOSql()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministradorA, CargoFuncionario.ADMINISTRADOR);
            int idA = mundo.IdLocadoraA;
            int idCategoria = mundo.IdCategoria;
            int veiculoUm = await CriarVeiculoAsync(cenario, idA, idCategoria, 9301, StatusVeiculo.DISPONIVEL);
            int veiculoDois = await CriarVeiculoAsync(cenario, idA, idCategoria, 9302, StatusVeiculo.DISPONIVEL);
            int veiculoTres = await CriarVeiculoAsync(cenario, idA, idCategoria, 9303, StatusVeiculo.DISPONIVEL);
            int veiculoQuatro = await CriarVeiculoAsync(cenario, idA, idCategoria, 9304, StatusVeiculo.DISPONIVEL);

            await CriarOrdemAsync(cenario, veiculoUm, TipoManutencao.PREVENTIVA, null, new DateOnly(2026, 11, 2), null);
            await CriarOrdemAsync(cenario, veiculoDois, TipoManutencao.PREVENTIVA, null, new DateOnly(2026, 11, 3), null);
            await CriarOrdemAsync(cenario, veiculoTres, TipoManutencao.CORRETIVA, 70m, new DateOnly(2026, 11, 10), null);
            await CriarOrdemAsync(cenario, veiculoQuatro, TipoManutencao.CORRETIVA, 40m, new DateOnly(2026, 11, 4), new DateOnly(2026, 11, 6));

            JsonElement corpo = await ObterAsync(http, token, PeriodoNovembro);
            long preventivasSql = await cenario.ConsultarEscalarAsync<long>(SqlOrdensAbertasDoTipo, new NpgsqlParameter("e", idA), new NpgsqlParameter("t", TipoPreventiva));
            long corretivasSql = await cenario.ConsultarEscalarAsync<long>(SqlOrdensAbertasDoTipo, new NpgsqlParameter("e", idA), new NpgsqlParameter("t", TipoCorretiva));

            Assert.Equal(2L, preventivasSql);
            Assert.Equal(1L, corretivasSql);
            Assert.Equal((int)preventivasSql, corpo.GetProperty(PropOrdensAbertasPreventivas).GetInt32());
            Assert.Equal((int)corretivasSql, corpo.GetProperty(PropOrdensAbertasCorretivas).GetInt32());
            Assert.Equal(3, corpo.GetProperty(PropOrdensAbertas).GetInt32());
        }

        /// <summary>Sem datas, a rota usa do dia 1 ate hoje (30/11/2026 no cenario): a ordem de outubro fica de fora e bate com o SQL do mesmo periodo.</summary>
        [FatoPostgres]
        public async Task PeriodoPadrao_SemDatas_UsaODiaUmAteHoje()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministradorA, CargoFuncionario.ADMINISTRADOR);
            int idA = mundo.IdLocadoraA;
            int veiculoNovembro = await CriarVeiculoAsync(cenario, idA, mundo.IdCategoria, 9401, StatusVeiculo.DISPONIVEL);
            int veiculoOutubro = await CriarVeiculoAsync(cenario, idA, mundo.IdCategoria, 9402, StatusVeiculo.DISPONIVEL);

            await CriarOrdemAsync(cenario, veiculoNovembro, TipoManutencao.PREVENTIVA, 100m, new DateOnly(2026, 11, 2), new DateOnly(2026, 11, 5));
            await CriarOrdemAsync(cenario, veiculoOutubro, TipoManutencao.CORRETIVA, 500m, new DateOnly(2026, 10, 20), new DateOnly(2026, 10, 28));

            JsonElement corpo = await ObterAsync(http, token, string.Empty);
            decimal custoSql = await cenario.ConsultarEscalarAsync<decimal>(SqlCustoEncerradas, new NpgsqlParameter("e", idA), new NpgsqlParameter("de", new DateOnly(2026, 11, 1)), new NpgsqlParameter("ate", new DateOnly(2026, 11, 30)));

            Assert.Equal("2026-11-01", corpo.GetProperty(PropDe).GetString());
            Assert.Equal("2026-11-30", corpo.GetProperty(PropAte).GetString());
            Assert.Equal(100m, custoSql);
            Assert.Equal(custoSql, corpo.GetProperty(PropCustoTotal).GetDecimal());
        }

        /// <summary>Cobranca cancelada e cobranca de locacao desativada ficam fora do faturamento; a soma bate com o painel financeiro.</summary>
        [FatoPostgres]
        public async Task CanceladoEOrigemDesativada_FicamForaDoFaturamento()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministradorA, CargoFuncionario.ADMINISTRADOR);
            int idA = mundo.IdLocadoraA;
            int locacaoAtiva = await FinanceiroPgTests.CriarLocacaoAsync(cenario, idA, 301, mundo.IdClienteA1, mundo.IdAtendenteA);
            int locacaoDesativada = await FinanceiroPgTests.CriarLocacaoAsync(cenario, idA, 302, mundo.IdClienteA1, mundo.IdAtendenteA);

            await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoAtiva, TipoPagamento.DIARIA, StatusPagamento.PAGO, new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 10), 200m);
            await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoAtiva, TipoPagamento.DIARIA, StatusPagamento.CANCELADO, new DateOnly(2026, 11, 11), new DateOnly(2026, 11, 11), 500m);
            await FinanceiroPgTests.CriarPagamentoAsync(cenario, locacaoDesativada, TipoPagamento.DIARIA, StatusPagamento.PAGO, new DateOnly(2026, 11, 12), new DateOnly(2026, 11, 12), 300m);

            await using (AutoViaDbContext db = cenario.CriarContextoDaLocadora(idA))
            {
                Locacao desativada = await db.Locacoes.SingleAsync(x => x.IdLocacao == locacaoDesativada);
                desativada.DisabledAt = cenario.Relogio.Agora;
                await db.SaveChangesAsync();
            }

            JsonElement corpo = await ObterAsync(http, token, PeriodoNovembro);
            decimal recebidoPainel = (await FinanceiroPgTests.LerPainelAsync(http, token)).RecebidoValor;

            Assert.Equal(200m, corpo.GetProperty(PropFaturamento).GetDecimal());
            Assert.Equal(recebidoPainel, corpo.GetProperty(PropFaturamento).GetDecimal());
            Assert.Equal(1, corpo.GetProperty(PropQuantidadeLocacoes).GetInt32());
        }
    }
}
