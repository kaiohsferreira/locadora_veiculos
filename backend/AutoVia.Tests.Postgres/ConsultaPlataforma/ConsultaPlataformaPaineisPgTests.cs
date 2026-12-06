using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using Npgsql;
using System.Globalization;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Paineis da equipe da plataforma em PostgreSQL real. Prova 5: os indicadores do painel financeiro (recebido, a receber e
    /// em atraso) da equipe sem filtro sao a soma de A, B e C, calculada no banco; com idLocadora de A, so A. Prova 10: a lista de
    /// titulos (pagamentos de locacao e de venda) com idLocadora de A so traz pagamentos de A, pelos dois caminhos.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(ColecaoPostgres.Nome)]
    public class ConsultaPlataformaPaineisPgTests
    {
        /// <summary>Rota dos indicadores do painel financeiro.</summary>
        public const string RotaPainelFinanceiro = "/api/painel/financeiro";

        /// <summary>Rota da lista de titulos do painel financeiro.</summary>
        public const string RotaTitulosFinanceiros = "/api/painel/financeiro/titulos";

        /// <summary>Inicio do periodo dos indicadores (cobre o pagamento PAGO e o atrasado do cenario).</summary>
        public const string DeDoPeriodo = "2026-11-01";

        /// <summary>Fim do periodo dos indicadores.</summary>
        public const string AteDoPeriodo = "2026-12-31";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 4, 10, 0, 0);

        /// <summary>"Hoje" do cenario, usado pelas consultas de a receber e de atraso.</summary>
        public static readonly DateOnly HojeDoCenario = new DateOnly(2026, 12, 4);

        /// <summary>Nome do parametro da empresa nas consultas por SQL.</summary>
        public const string NomeParametroEmpresa = "e";

        /// <summary>Nome do parametro do inicio do periodo nas consultas por SQL.</summary>
        public const string NomeParametroDe = "de";

        /// <summary>Nome do parametro do fim do periodo nas consultas por SQL.</summary>
        public const string NomeParametroAte = "ate";

        /// <summary>Nome do parametro de "hoje" nas consultas por SQL.</summary>
        public const string NomeParametroHoje = "hoje";

        /// <summary>Propriedade do indicador de recebido em valor na resposta.</summary>
        public const string PropriedadeRecebidoValor = "recebidoValor";

        /// <summary>Propriedade da quantidade recebida na resposta.</summary>
        public const string PropriedadeQuantidadeRecebido = "quantidadeRecebido";

        /// <summary>Propriedade do valor a receber na resposta.</summary>
        public const string PropriedadeAReceberValor = "aReceberValor";

        /// <summary>Propriedade da quantidade a receber na resposta.</summary>
        public const string PropriedadeQuantidadeAReceber = "quantidadeAReceber";

        /// <summary>Propriedade do valor em atraso na resposta.</summary>
        public const string PropriedadeEmAtrasoValor = "emAtrasoValor";

        /// <summary>Propriedade da quantidade em atraso na resposta.</summary>
        public const string PropriedadeQuantidadeEmAtraso = "quantidadeEmAtraso";

        /// <summary>Propriedade da pagina de titulos na resposta.</summary>
        public const string PropriedadePagina = "pagina";

        /// <summary>Propriedade da lista de itens de uma pagina.</summary>
        public const string PropriedadeItens = "itens";

        /// <summary>Propriedade do id do pagamento em um titulo.</summary>
        public const string PropriedadeIdPagamento = "idPagamento";

        /// <summary>Propriedade do id da locadora em uma linha (so na visao da equipe).</summary>
        public const string PropriedadeIdLocadora = "idLocadora";

        /// <summary>Parametro de locadora nas rotas da equipe.</summary>
        public const string NomeParametroIdLocadora = "idLocadora";

        /// <summary>Consulta de ids de pagamentos de uma empresa, pelo caminho da locacao ou da venda.</summary>
        public const string SqlIdsPagamentosDaEmpresa = "SELECT p.id_pagamento FROM pagamento p LEFT JOIN locacao l ON l.id_locacao = p.id_locacao LEFT JOIN venda vd ON vd.id_venda = p.id_venda JOIN veiculo v ON v.id_veiculo = COALESCE(l.id_veiculo, vd.id_veiculo) WHERE p.disabled_at IS NULL AND v.id_empresa = @e";

        /// <summary>Prova 5: a equipe sem filtro soma A, B e C, e com idLocadora de A so traz A.</summary>
        [FatoPostgres]
        public async Task IndicadoresDaEquipeSaoASomaDasLocadorasEComFiltroSoDaLocadoraEscolhida()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioConsultaPlataformaPaineisResultado resultado = await CenarioConsultaPlataformaPaineis.CriarAsync(cenario);
            CenarioConsultaPlataforma comum = resultado.Comum;
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenEquipe = await ClienteHttp.LoginFuncionarioAsync(http, comum.CpfEquipeAdmin, Semente.SenhaDeTeste);

            IndicadoresDoPainel indicadoresA = await IndicadoresDaSqlAsync(cenario, comum.A.IdEmpresa);
            IndicadoresDoPainel indicadoresB = await IndicadoresDaSqlAsync(cenario, comum.B.IdEmpresa);
            IndicadoresDoPainel indicadoresC = await IndicadoresDaSqlAsync(cenario, comum.C.IdEmpresa);
            IndicadoresDoPainel somaEsperada = Somar(Somar(indicadoresA, indicadoresB), indicadoresC);

            IndicadoresDoPainel equipeSemFiltro = await LerIndicadoresAsync(http, tokenEquipe, null);
            Assert.Equal(somaEsperada, equipeSemFiltro);
            Assert.True(equipeSemFiltro.RecebidoValor > 0m, "O recebido da equipe sem filtro deveria ser maior que zero.");
            Assert.True(equipeSemFiltro.AReceberValor > 0m, "O a receber da equipe sem filtro deveria ser maior que zero.");
            Assert.True(equipeSemFiltro.EmAtrasoValor > 0m, "O em atraso da equipe sem filtro deveria ser maior que zero.");

            IndicadoresDoPainel equipeComA = await LerIndicadoresAsync(http, tokenEquipe, comum.A.IdEmpresa);
            Assert.Equal(indicadoresA, equipeComA);
            Assert.NotEqual(somaEsperada, equipeComA);
        }

        /// <summary>Prova 10: os titulos com idLocadora de A so trazem pagamentos de A (locacao e venda), e os de B so de B.</summary>
        [FatoPostgres]
        public async Task TitulosComIdLocadoraSoTrazemPagamentosDaLocadoraPelosDoisCaminhos()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioConsultaPlataformaPaineisResultado resultado = await CenarioConsultaPlataformaPaineis.CriarAsync(cenario);
            CenarioConsultaPlataforma comum = resultado.Comum;
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenEquipe = await ClienteHttp.LoginFuncionarioAsync(http, comum.CpfEquipeAdmin, Semente.SenhaDeTeste);

            HashSet<int> pagamentosA = await IdsDosPagamentosAsync(cenario, comum.A.IdEmpresa);
            HashSet<int> pagamentosB = await IdsDosPagamentosAsync(cenario, comum.B.IdEmpresa);

            List<LinhaDeTitulo> titulosA = await LerTitulosAsync(http, tokenEquipe, comum.A.IdEmpresa);
            Assert.NotEmpty(titulosA);
            Assert.All(titulosA, (LinhaDeTitulo linha) => Assert.Equal(comum.A.IdEmpresa, linha.IdLocadora));
            Assert.All(titulosA, (LinhaDeTitulo linha) => Assert.Contains(linha.IdPagamento, pagamentosA));
            Assert.Contains(titulosA, (LinhaDeTitulo linha) => linha.IdPagamento == comum.A.IdPagamentoLocacao);
            Assert.Contains(titulosA, (LinhaDeTitulo linha) => linha.IdPagamento == comum.A.IdPagamentoVenda);

            List<LinhaDeTitulo> titulosB = await LerTitulosAsync(http, tokenEquipe, comum.B.IdEmpresa);
            Assert.NotEmpty(titulosB);
            Assert.All(titulosB, (LinhaDeTitulo linha) => Assert.Equal(comum.B.IdEmpresa, linha.IdLocadora));
            Assert.All(titulosB, (LinhaDeTitulo linha) => Assert.Contains(linha.IdPagamento, pagamentosB));
            Assert.Contains(titulosB, (LinhaDeTitulo linha) => linha.IdPagamento == comum.B.IdPagamentoVenda);

            List<LinhaDeTitulo> titulosSemFiltro = await LerTitulosAsync(http, tokenEquipe, null);
            Assert.Contains(titulosSemFiltro, (LinhaDeTitulo linha) => linha.IdLocadora == comum.A.IdEmpresa);
            Assert.Contains(titulosSemFiltro, (LinhaDeTitulo linha) => linha.IdLocadora == comum.B.IdEmpresa);
            Assert.DoesNotContain(titulosSemFiltro, (LinhaDeTitulo linha) => linha.IdLocadora == comum.Operadora.IdEmpresa);
            Assert.DoesNotContain(titulosSemFiltro, (LinhaDeTitulo linha) => linha.IdLocadora == comum.D.IdEmpresa);
        }

        private static async Task<IndicadoresDoPainel> IndicadoresDaSqlAsync(CenarioPostgres cenario, int idEmpresa)
        {
            decimal recebido = await SomaAsync(cenario, FinanceiroPgTests.SqlRecebidoSoma, idEmpresa);
            long quantidadeRecebido = await ContagemAsync(cenario, FinanceiroPgTests.SqlRecebidoQuantidade, idEmpresa);
            decimal aReceber = await SomaAsync(cenario, FinanceiroPgTests.SqlAReceberSoma, idEmpresa);
            long quantidadeAReceber = await ContagemAsync(cenario, FinanceiroPgTests.SqlAReceberQuantidade, idEmpresa);
            decimal emAtraso = await SomaAsync(cenario, FinanceiroPgTests.SqlEmAtrasoSoma, idEmpresa);
            long quantidadeEmAtraso = await ContagemAsync(cenario, FinanceiroPgTests.SqlEmAtrasoQuantidade, idEmpresa);

            return new IndicadoresDoPainel(recebido, (int)quantidadeRecebido, aReceber, (int)quantidadeAReceber, emAtraso, (int)quantidadeEmAtraso);
        }

        private static async Task<decimal> SomaAsync(CenarioPostgres cenario, string sql, int idEmpresa)
        {
            decimal? valor = await cenario.ConsultarEscalarAsync<decimal>(sql, ParametrosDoPainel(idEmpresa));

            return valor ?? 0m;
        }

        private static async Task<long> ContagemAsync(CenarioPostgres cenario, string sql, int idEmpresa)
        {
            long? quantidade = await cenario.ConsultarEscalarAsync<long>(sql, ParametrosDoPainel(idEmpresa));

            return quantidade ?? 0L;
        }

        private static NpgsqlParameter[] ParametrosDoPainel(int idEmpresa)
        {
            return new NpgsqlParameter[]
            {
                new NpgsqlParameter(NomeParametroEmpresa, idEmpresa),
                new NpgsqlParameter(NomeParametroDe, DateOnly.Parse(DeDoPeriodo, CultureInfo.InvariantCulture)),
                new NpgsqlParameter(NomeParametroAte, DateOnly.Parse(AteDoPeriodo, CultureInfo.InvariantCulture)),
                new NpgsqlParameter(NomeParametroHoje, HojeDoCenario)
            };
        }

        private static IndicadoresDoPainel Somar(IndicadoresDoPainel primeiro, IndicadoresDoPainel segundo)
        {
            return new IndicadoresDoPainel(
                primeiro.RecebidoValor + segundo.RecebidoValor,
                primeiro.QuantidadeRecebido + segundo.QuantidadeRecebido,
                primeiro.AReceberValor + segundo.AReceberValor,
                primeiro.QuantidadeAReceber + segundo.QuantidadeAReceber,
                primeiro.EmAtrasoValor + segundo.EmAtrasoValor,
                primeiro.QuantidadeEmAtraso + segundo.QuantidadeEmAtraso);
        }

        private static async Task<IndicadoresDoPainel> LerIndicadoresAsync(HttpClient http, string token, int? idLocadora)
        {
            string url = RotaPainelFinanceiro + "?de=" + DeDoPeriodo + "&ate=" + AteDoPeriodo;

            if (idLocadora.HasValue)
            {
                url += "&" + NomeParametroIdLocadora + "=" + idLocadora.Value.ToString(CultureInfo.InvariantCulture);
            }

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, url, token, null);
            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);

            return new IndicadoresDoPainel(
                json.GetProperty(PropriedadeRecebidoValor).GetDecimal(),
                json.GetProperty(PropriedadeQuantidadeRecebido).GetInt32(),
                json.GetProperty(PropriedadeAReceberValor).GetDecimal(),
                json.GetProperty(PropriedadeQuantidadeAReceber).GetInt32(),
                json.GetProperty(PropriedadeEmAtrasoValor).GetDecimal(),
                json.GetProperty(PropriedadeQuantidadeEmAtraso).GetInt32());
        }

        private static async Task<List<LinhaDeTitulo>> LerTitulosAsync(HttpClient http, string token, int? idLocadora)
        {
            string url = RotaTitulosFinanceiros + "?de=" + DeDoPeriodo + "&ate=" + AteDoPeriodo;

            if (idLocadora.HasValue)
            {
                url += "&" + NomeParametroIdLocadora + "=" + idLocadora.Value.ToString(CultureInfo.InvariantCulture);
            }

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, url, token, null);
            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);
            JsonElement itens = json.GetProperty(PropriedadePagina).GetProperty(PropriedadeItens);
            List<LinhaDeTitulo> linhas = new List<LinhaDeTitulo>();

            foreach (JsonElement item in itens.EnumerateArray())
            {
                int? locadora = item.TryGetProperty(PropriedadeIdLocadora, out JsonElement valorLocadora) && valorLocadora.ValueKind == JsonValueKind.Number
                    ? valorLocadora.GetInt32()
                    : null;

                linhas.Add(new LinhaDeTitulo(item.GetProperty(PropriedadeIdPagamento).GetInt32(), locadora));
            }

            return linhas;
        }

        private static async Task<HashSet<int>> IdsDosPagamentosAsync(CenarioPostgres cenario, int idEmpresa)
        {
            HashSet<int> ids = new HashSet<int>();

            await using NpgsqlConnection conexao = await cenario.AbrirConexaoAsync();
            await using NpgsqlCommand comando = new NpgsqlCommand(SqlIdsPagamentosDaEmpresa, conexao);
            comando.Parameters.Add(new NpgsqlParameter(NomeParametroEmpresa, idEmpresa));

            await using NpgsqlDataReader leitor = await comando.ExecuteReaderAsync();

            while (await leitor.ReadAsync())
            {
                ids.Add(leitor.GetInt32(0));
            }

            return ids;
        }

        /// <summary>Indicadores do painel financeiro de um periodo (os seis valores que as provas comparam).</summary>
        public sealed record IndicadoresDoPainel(
            decimal RecebidoValor,
            int QuantidadeRecebido,
            decimal AReceberValor,
            int QuantidadeAReceber,
            decimal EmAtrasoValor,
            int QuantidadeEmAtraso);

        /// <summary>Linha da lista de titulos: id do pagamento e locadora (so na visao da equipe).</summary>
        public sealed record LinhaDeTitulo(int IdPagamento, int? IdLocadora);
    }
}
