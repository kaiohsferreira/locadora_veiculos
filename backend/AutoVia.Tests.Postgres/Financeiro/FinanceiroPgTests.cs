using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using VendaEntidade = AutoVia.Core.Entities.PgSql.Venda;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Financeiro
{
    /// <summary>
    /// Atraso de cobranca (RF-34) e indicadores do painel financeiro (RF-35) em PostgreSQL real.
    /// Atraso: pendente vencido vira ATRASADO; vence hoje, caucao e paga nao mudam; a rotina geral marca todas as
    /// locadoras e a rota manual so marca a locadora de quem chama. Indicadores: os quatro cartoes batem com as
    /// consultas do contrato painel-financeiro rodadas em SQL puro (mesmo periodo) e com os valores calculados a mao;
    /// cada locadora ve so os seus pagamentos.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class FinanceiroPgTests
    {
        /// <summary>Rota da rota manual de atraso (MarcarAtrasosDaLocadoraAsync).</summary>
        public const string RotaProcessarAtrasos = "/api/pagamentos/atrasos/processar";

        /// <summary>Nome da propriedade com a quantidade marcada na resposta da rota manual.</summary>
        public const string PropriedadeQuantidadeAtualizada = "quantidadeAtualizada";

        /// <summary>Rota do painel financeiro (indicadores).</summary>
        public const string RotaPainelFinanceiro = "/api/painel/financeiro";

        /// <summary>Inicio do periodo usado pelos indicadores.</summary>
        public const string DeDoPeriodo = "2026-11-01";

        /// <summary>Fim do periodo usado pelos indicadores.</summary>
        public const string AteDoPeriodo = "2026-11-30";

        /// <summary>CPF de apoio do funcionario financeiro da locadora A (sem validacao de digito no login).</summary>
        public const string CpfFinanceiroA = "00000000272";

        /// <summary>CPF de apoio do funcionario financeiro da locadora B.</summary>
        public const string CpfFinanceiroB = "00000000353";

        /// <summary>Consulta do status de um pagamento.</summary>
        public const string SqlStatusPagamento = "SELECT status FROM pagamento WHERE id_pagamento = @p";

        /// <summary>Consulta do soma e da quantidade dos recebidos (SQL do contrato, data_pagamento).</summary>
        public const string SqlRecebidoSoma = "SELECT COALESCE(SUM(p.valor), 0) FROM pagamento p LEFT JOIN locacao l ON l.id_locacao = p.id_locacao AND l.disabled_at IS NULL LEFT JOIN venda vd ON vd.id_venda = p.id_venda AND vd.disabled_at IS NULL JOIN veiculo v ON v.id_veiculo = COALESCE(l.id_veiculo, vd.id_veiculo) WHERE p.disabled_at IS NULL AND v.id_empresa = @e AND p.status = 'PAGO' AND p.tipo <> 'CAUCAO' AND p.data_pagamento BETWEEN @de AND @ate";

        /// <summary>Consulta da quantidade dos recebidos (SQL do contrato, data_pagamento).</summary>
        public const string SqlRecebidoQuantidade = "SELECT COUNT(*) FROM pagamento p LEFT JOIN locacao l ON l.id_locacao = p.id_locacao AND l.disabled_at IS NULL LEFT JOIN venda vd ON vd.id_venda = p.id_venda AND vd.disabled_at IS NULL JOIN veiculo v ON v.id_veiculo = COALESCE(l.id_veiculo, vd.id_veiculo) WHERE p.disabled_at IS NULL AND v.id_empresa = @e AND p.status = 'PAGO' AND p.tipo <> 'CAUCAO' AND p.data_pagamento BETWEEN @de AND @ate";

        /// <summary>Consulta do valor a receber (SQL do contrato: pendente nao vencido no periodo).</summary>
        public const string SqlAReceberSoma = "SELECT COALESCE(SUM(p.valor), 0) FROM pagamento p LEFT JOIN locacao l ON l.id_locacao = p.id_locacao AND l.disabled_at IS NULL LEFT JOIN venda vd ON vd.id_venda = p.id_venda AND vd.disabled_at IS NULL JOIN veiculo v ON v.id_veiculo = COALESCE(l.id_veiculo, vd.id_veiculo) WHERE p.disabled_at IS NULL AND v.id_empresa = @e AND p.status = 'PENDENTE' AND p.tipo <> 'CAUCAO' AND p.data_vencimento BETWEEN @de AND @ate AND p.data_vencimento >= @hoje";

        /// <summary>Consulta da quantidade a receber (SQL do contrato).</summary>
        public const string SqlAReceberQuantidade = "SELECT COUNT(*) FROM pagamento p LEFT JOIN locacao l ON l.id_locacao = p.id_locacao AND l.disabled_at IS NULL LEFT JOIN venda vd ON vd.id_venda = p.id_venda AND vd.disabled_at IS NULL JOIN veiculo v ON v.id_veiculo = COALESCE(l.id_veiculo, vd.id_veiculo) WHERE p.disabled_at IS NULL AND v.id_empresa = @e AND p.status = 'PENDENTE' AND p.tipo <> 'CAUCAO' AND p.data_vencimento BETWEEN @de AND @ate AND p.data_vencimento >= @hoje";

        /// <summary>Consulta do valor em atraso (SQL do contrato: atrasado ou pendente vencido).</summary>
        public const string SqlEmAtrasoSoma = "SELECT COALESCE(SUM(p.valor), 0) FROM pagamento p LEFT JOIN locacao l ON l.id_locacao = p.id_locacao AND l.disabled_at IS NULL LEFT JOIN venda vd ON vd.id_venda = p.id_venda AND vd.disabled_at IS NULL JOIN veiculo v ON v.id_veiculo = COALESCE(l.id_veiculo, vd.id_veiculo) WHERE p.disabled_at IS NULL AND v.id_empresa = @e AND p.tipo <> 'CAUCAO' AND (p.status = 'ATRASADO' OR (p.status = 'PENDENTE' AND p.data_vencimento < @hoje)) AND p.data_vencimento BETWEEN @de AND @ate";

        /// <summary>Consulta da quantidade em atraso (SQL do contrato).</summary>
        public const string SqlEmAtrasoQuantidade = "SELECT COUNT(*) FROM pagamento p LEFT JOIN locacao l ON l.id_locacao = p.id_locacao AND l.disabled_at IS NULL LEFT JOIN venda vd ON vd.id_venda = p.id_venda AND vd.disabled_at IS NULL JOIN veiculo v ON v.id_veiculo = COALESCE(l.id_veiculo, vd.id_veiculo) WHERE p.disabled_at IS NULL AND v.id_empresa = @e AND p.tipo <> 'CAUCAO' AND (p.status = 'ATRASADO' OR (p.status = 'PENDENTE' AND p.data_vencimento < @hoje)) AND p.data_vencimento BETWEEN @de AND @ate";

        /// <summary>Consulta da soma do ticket medio (SQL do contrato: pago, por vencimento).</summary>
        public const string SqlTicketSoma = "SELECT COALESCE(SUM(p.valor), 0) FROM pagamento p LEFT JOIN locacao l ON l.id_locacao = p.id_locacao AND l.disabled_at IS NULL LEFT JOIN venda vd ON vd.id_venda = p.id_venda AND vd.disabled_at IS NULL JOIN veiculo v ON v.id_veiculo = COALESCE(l.id_veiculo, vd.id_veiculo) WHERE p.disabled_at IS NULL AND v.id_empresa = @e AND p.status = 'PAGO' AND p.tipo <> 'CAUCAO' AND p.data_vencimento BETWEEN @de AND @ate";

        /// <summary>Consulta da quantidade do ticket medio (SQL do contrato: pago, por vencimento).</summary>
        public const string SqlTicketQuantidade = "SELECT COUNT(*) FROM pagamento p LEFT JOIN locacao l ON l.id_locacao = p.id_locacao AND l.disabled_at IS NULL LEFT JOIN venda vd ON vd.id_venda = p.id_venda AND vd.disabled_at IS NULL JOIN veiculo v ON v.id_veiculo = COALESCE(l.id_veiculo, vd.id_veiculo) WHERE p.disabled_at IS NULL AND v.id_empresa = @e AND p.status = 'PAGO' AND p.tipo <> 'CAUCAO' AND p.data_vencimento BETWEEN @de AND @ate";

        /// <summary>Instante fixo do cenario: 30/11/2026 (o "hoje" da rotina e dos indicadores).</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Pendente vencido ontem (vencido no dia 30).</summary>
        public static readonly DateOnly VencidoOntem = new DateOnly(2026, 11, 29);

        /// <summary>Pendente que vence hoje (nao esta em atraso).</summary>
        public static readonly DateOnly VenceHoje = new DateOnly(2026, 11, 30);

        /// <summary>Data antiga de vencimento, para os casos de atraso ja antigos.</summary>
        public static readonly DateOnly VencimentoAntigo = new DateOnly(2026, 11, 20);

        /// <summary>Data de referencia de pagamentos pagos no periodo.</summary>
        public static readonly DateOnly DataPaga = new DateOnly(2026, 11, 10);

        /// <summary>Atraso: a rota manual marca so a locadora de quem chama; a rotina geral marca todas; PAGA, caucao e vence-hoje nao mudam.</summary>
        [FatoPostgres]
        public async Task AtrasoMarcaVencidosComOsLimitesDaRegra()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenFinanceiroA = await CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfFinanceiroA);

            int idLocacaoA = await CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 1, mundo.IdClienteA1, mundo.IdVendedorA);
            int idLocacaoB = await CriarLocacaoAsync(cenario, mundo.IdLocadoraB, 2, mundo.IdClienteB1, mundo.IdVendedorB);

            int pendenteVencidoA = await CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VencidoOntem, null, 100m);
            int venceHojeA = await CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VenceHoje, null, 110m);
            int caucaoA = await CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.CAUCAO, StatusPagamento.PENDENTE, VencimentoAntigo, null, 120m);
            int pagaA = await CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.DIARIA, StatusPagamento.PAGO, VencimentoAntigo, DataPaga, 130m);
            int pendenteVencidoA2 = await CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.COBRANCA_EXTRA, StatusPagamento.PENDENTE, VencimentoAntigo, null, 140m);
            int pendenteVencidoB = await CriarPagamentoAsync(cenario, idLocacaoB, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VencidoOntem, null, 150m);
            int pendenteVencidoB2 = await CriarPagamentoAsync(cenario, idLocacaoB, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VencimentoAntigo, null, 160m);

            using HttpResponseMessage manual = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaProcessarAtrasos, tokenFinanceiroA, null);
            Assert.Equal(HttpStatusCode.OK, manual.StatusCode);
            JsonElement corpoManual = await ClienteHttp.LerJsonAsync(manual);
            Assert.Equal(2, corpoManual.GetProperty(PropriedadeQuantidadeAtualizada).GetInt32());

            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await StatusDoPagamentoAsync(cenario, pendenteVencidoA));
            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await StatusDoPagamentoAsync(cenario, pendenteVencidoA2));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await StatusDoPagamentoAsync(cenario, pendenteVencidoB));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await StatusDoPagamentoAsync(cenario, pendenteVencidoB2));

            int marcadosPelaRotina = await RodarRotinaGeralAsync(cenario);
            Assert.Equal(2, marcadosPelaRotina);

            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await StatusDoPagamentoAsync(cenario, pendenteVencidoB));
            Assert.Equal(StatusPagamento.ATRASADO.ToString(), await StatusDoPagamentoAsync(cenario, pendenteVencidoB2));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await StatusDoPagamentoAsync(cenario, venceHojeA));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await StatusDoPagamentoAsync(cenario, caucaoA));
            Assert.Equal(StatusPagamento.PAGO.ToString(), await StatusDoPagamentoAsync(cenario, pagaA));
        }

        /// <summary>Indicadores do painel batem com o SQL do contrato e com os valores calculados a mao; cada locadora ve so os seus.</summary>
        [FatoPostgres]
        public async Task IndicadoresDoPainelBatemComOSqlDoContratoECadaLocadoraVeSoOsSeus()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenFinanceiroA = await CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfFinanceiroA);
            string tokenFinanceiroB = await CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfFinanceiroB);

            int idLocacaoA = await CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 3, mundo.IdClienteA1, mundo.IdVendedorA);
            int idLocacaoB = await CriarLocacaoAsync(cenario, mundo.IdLocadoraB, 4, mundo.IdClienteB1, mundo.IdVendedorB);

            await CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.DIARIA, StatusPagamento.PAGO, DataPaga, DataPaga, 100m);
            await CriarVendaPagaAsync(cenario, mundo.IdLocadoraA, mundo.IdClienteA1, mundo.IdVendedorA, 5000m, DataPaga);
            await CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VencidoOntem, null, 200m);
            await CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, VenceHoje, null, 300m);
            await CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.COBRANCA_EXTRA, StatusPagamento.ATRASADO, VencimentoAntigo, null, 150m);
            await CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.CAUCAO, StatusPagamento.PAGO, DataPaga, DataPaga, 500m);
            await CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.CAUCAO, StatusPagamento.PENDENTE, VencidoOntem, null, 300m);
            await CriarPagamentoAsync(cenario, idLocacaoB, TipoPagamento.DIARIA, StatusPagamento.PAGO, DataPaga, DataPaga, 999m);
            await CriarPagamentoAsync(cenario, idLocacaoB, TipoPagamento.DIARIA, StatusPagamento.ATRASADO, VencimentoAntigo, null, 888m);

            ValoresDoPainel painelA = await LerPainelAsync(http, tokenFinanceiroA);
            ValoresDoPainel painelB = await LerPainelAsync(http, tokenFinanceiroB);

            int locadoraA = mundo.IdLocadoraA;
            Assert.Equal(await SqlDecimalAsync(cenario, SqlRecebidoSoma, locadoraA), painelA.RecebidoValor);
            Assert.Equal(await SqlLongAsync(cenario, SqlRecebidoQuantidade, locadoraA), painelA.QuantidadeRecebido);
            Assert.Equal(await SqlDecimalAsync(cenario, SqlAReceberSoma, locadoraA), painelA.AReceberValor);
            Assert.Equal(await SqlLongAsync(cenario, SqlAReceberQuantidade, locadoraA), painelA.QuantidadeAReceber);
            Assert.Equal(await SqlDecimalAsync(cenario, SqlEmAtrasoSoma, locadoraA), painelA.EmAtrasoValor);
            Assert.Equal(await SqlLongAsync(cenario, SqlEmAtrasoQuantidade, locadoraA), painelA.QuantidadeEmAtraso);

            Assert.Equal(5100m, painelA.RecebidoValor);
            Assert.Equal(2, painelA.QuantidadeRecebido);
            Assert.Equal(300m, painelA.AReceberValor);
            Assert.Equal(1, painelA.QuantidadeAReceber);
            Assert.Equal(350m, painelA.EmAtrasoValor);
            Assert.Equal(2, painelA.QuantidadeEmAtraso);
            Assert.Equal(2550m, painelA.TicketMedioValor);
            Assert.Equal(2, painelA.QuantidadeTicket);

            Assert.Equal(999m, painelB.RecebidoValor);
            Assert.Equal(1, painelB.QuantidadeRecebido);
            Assert.Equal(888m, painelB.EmAtrasoValor);
            Assert.Equal(1, painelB.QuantidadeEmAtraso);
            Assert.Equal(0m, painelB.AReceberValor);
            Assert.Equal(0, painelB.QuantidadeAReceber);
        }

        /// <summary>Cria um funcionario FINANCEIRO na locadora, faz login e devolve o token.</summary>
        public static async Task<string> CriarEFazerLoginAsync(CenarioPostgres cenario, HttpClient http, int idEmpresa, string cpf, CargoFuncionario cargo = CargoFuncionario.FINANCEIRO)
        {
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();
            string senhaHash = Semente.HashSenha(hasher);

            int idFuncionario = 0;

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idFuncionario = await Semente.FuncionarioAsync(db, idEmpresa, cargo, cpf, "Funcionario " + cpf, senhaHash, cenario.Relogio.Agora);
            }

            if (await PromocaoAutovia.DeveVirarAutoviaAsync(cenario, idEmpresa, cargo))
            {
                await PromocaoAutovia.PromoverAsync(cenario, idFuncionario);
            }

            return await ClienteHttp.LoginFuncionarioAsync(http, cpf, Semente.SenhaDeTeste);
        }

        /// <summary>Cria uma locacao EM_ANDAMENTO de um veiculo novo da locadora, para servir de origem aos pagamentos.</summary>
        public static async Task<int> CriarLocacaoAsync(CenarioPostgres cenario, int idEmpresa, int numero, int idCliente, int idFuncionario)
        {
            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, idEmpresa, await IdCategoriaAsync(cenario), AuxiliaresVenda.Placa(7000 + numero + (idEmpresa * 10)), StatusVeiculo.LOCADO, AuxiliaresVenda.ValorVendaReferencia);

            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            return await Semente.LocacaoEmAndamentoAsync(db, idVeiculo, idCliente, idFuncionario, cenario.Relogio.Agora);
        }

        /// <summary>Le o id da categoria semeada (a unica do cenario).</summary>
        private static async Task<int> IdCategoriaAsync(CenarioPostgres cenario)
        {
            int? id = await cenario.ConsultarEscalarAsync<int>("SELECT MIN(id_categoria) FROM categoria");

            return id ?? 0;
        }

        /// <summary>Cria um pagamento com origem em locacao e devolve o id.</summary>
        public static async Task<int> CriarPagamentoAsync(CenarioPostgres cenario, int idLocacao, TipoPagamento tipo, StatusPagamento status, DateOnly vencimento, DateOnly? pagamento, decimal valor)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            Pagamento pagamentoNovo = new Pagamento
            {
                IdLocacao = idLocacao,
                Tipo = tipo,
                Valor = valor,
                DataVencimento = vencimento,
                DataPagamento = pagamento,
                Status = status,
                CreatedAt = cenario.Relogio.Agora,
                UpdatedAt = cenario.Relogio.Agora
            };

            db.Pagamentos.Add(pagamentoNovo);
            await db.SaveChangesAsync();

            return pagamentoNovo.IdPagamento;
        }

        /// <summary>Cria uma venda paga (pagamento de origem venda, PAGO por data de vencimento e pagamento) e devolve o id do pagamento.</summary>
        private static async Task<int> CriarVendaPagaAsync(CenarioPostgres cenario, int idEmpresa, int idCliente, int idFuncionario, decimal valor, DateOnly data)
        {
            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, idEmpresa, await IdCategoriaAsync(cenario), AuxiliaresVenda.Placa(7500 + idEmpresa), StatusVeiculo.VENDIDO, AuxiliaresVenda.ValorVendaReferencia);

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

            return pagamento.IdPagamento;
        }

        /// <summary>Roda a rotina geral de atraso (todas as locadoras) pelo servico real, num escopo novo, e devolve a quantidade marcada.</summary>
        public static async Task<int> RodarRotinaGeralAsync(CenarioPostgres cenario)
        {
            using IServiceScope escopo = cenario.Fabrica.Services.CreateScope();
            IPagamentoAtrasoRotinaService rotina = escopo.ServiceProvider.GetRequiredService<IPagamentoAtrasoRotinaService>();

            return await rotina.MarcarAtrasosTodasLocadorasAsync();
        }

        /// <summary>Le o status atual de um pagamento por SQL puro.</summary>
        public static async Task<string> StatusDoPagamentoAsync(CenarioPostgres cenario, int idPagamento)
        {
            return await cenario.ConsultarEscalarAsync<string>(SqlStatusPagamento, new NpgsqlParameter("p", idPagamento)) ?? string.Empty;
        }

        /// <summary>Le os quatro cartoes do painel financeiro do periodo, com o token informado.</summary>
        public static async Task<ValoresDoPainel> LerPainelAsync(HttpClient http, string token)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaPainelFinanceiro + "?de=" + DeDoPeriodo + "&ate=" + AteDoPeriodo, token, null);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);

            return new ValoresDoPainel(
                json.GetProperty("recebidoValor").GetDecimal(),
                json.GetProperty("quantidadeRecebido").GetInt32(),
                json.GetProperty("aReceberValor").GetDecimal(),
                json.GetProperty("quantidadeAReceber").GetInt32(),
                json.GetProperty("emAtrasoValor").GetDecimal(),
                json.GetProperty("quantidadeEmAtraso").GetInt32(),
                json.GetProperty("ticketMedioValor").GetDecimal(),
                json.GetProperty("quantidadeTicket").GetInt32());
        }

        public static async Task<decimal> SqlDecimalAsync(CenarioPostgres cenario, string sql, int idEmpresa)
        {
            decimal? valor = await cenario.ConsultarEscalarAsync<decimal>(sql, new NpgsqlParameter("e", idEmpresa), new NpgsqlParameter("de", DateOnly.Parse(DeDoPeriodo)), new NpgsqlParameter("ate", DateOnly.Parse(AteDoPeriodo)), new NpgsqlParameter("hoje", VenceHoje));

            return valor ?? 0m;
        }

        public static async Task<int> SqlLongAsync(CenarioPostgres cenario, string sql, int idEmpresa)
        {
            long? valor = await cenario.ConsultarEscalarAsync<long>(sql, new NpgsqlParameter("e", idEmpresa), new NpgsqlParameter("de", DateOnly.Parse(DeDoPeriodo)), new NpgsqlParameter("ate", DateOnly.Parse(AteDoPeriodo)), new NpgsqlParameter("hoje", VenceHoje));

            return (int)(valor ?? 0L);
        }

        /// <summary>Valores dos quatro cartoes do painel (valor e quantidade de cada um).</summary>
        public sealed record ValoresDoPainel(
            decimal RecebidoValor,
            int QuantidadeRecebido,
            decimal AReceberValor,
            int QuantidadeAReceber,
            decimal EmAtrasoValor,
            int QuantidadeEmAtraso,
            decimal TicketMedioValor,
            int QuantidadeTicket);
    }
}
