using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.RegularExpressions;
using Xunit;

namespace AutoVia.Tests.Postgres.Painel
{
    /// <summary>
    /// Painel operacional da tela 15 (lote 4 de 30/11/2026) em PostgreSQL real, com o relogio do cenario: reserva de hoje com
    /// categoria e CPF mascarado; token de outra locadora nao ve; vistoria pendente que deixa de contar com a ENTRADA; devolucao
    /// de hoje conta e a de ontem nao; ocupacao igual a da visao geral. So roda com AUTOVIA_TESTE_PG_CONEXAO.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PainelOperacionalPgTests
    {
        private const string RotaHoje = "/api/painel-operacional/hoje";
        private const string RotaVisaoGeral = "/api/painel/visao-geral?periodo=HOJE";
        private const string CpfAtendenteA = "00000000272";
        private const string CpfAtendenteB = "00000000353";
        private const string PropRetiradas = "retiradas";
        private const string PropDevolucoes = "devolucoes";
        private const string PropIdReserva = "idReserva";
        private const string PropIdLocacao = "idLocacao";
        private const string PropCategoria = "categoriaVeiculo";
        private const string PropCpfMascarado = "cpfMascarado";
        private const string PropVistoriaPendente = "vistoriaPendente";
        private const string PropVistoriasPendentes = "vistoriasPendentes";
        private const string PropDevolucoesConcluidas = "devolucoesConcluidasHoje";
        private const string PropTaxaOcupacao = "taxaOcupacaoPercentual";
        private const string SqlNomeCategoria = "SELECT nome FROM categoria WHERE id_categoria = @p";
        private const string SqlCpfCliente = "SELECT cpf FROM cliente WHERE id_cliente = @p";
        private const string FormatoCpfMascarado = @"^\d{3}\.\*\*\*\.\*\*\*-\d{2}$";

        private static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        private static async Task<JsonElement> ObterHojeAsync(HttpClient http, string token)
        {
            using HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, RotaHoje);
            requisicao.Headers.Authorization = new AuthenticationHeaderValue(AutoVia.Helpers.ConstantsValues.TipoTokenBearer, token);
            using HttpResponseMessage resposta = await http.SendAsync(requisicao);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            return await ClienteHttp.LerJsonAsync(resposta);
        }

        /// <summary>Reserva com retirada hoje aparece em retiradas, com categoria e CPF mascarado (e nunca o CPF inteiro).</summary>
        [FatoPostgres]
        public async Task ReservaComRetiradaHoje_AparececomCategoriaECpfMascarado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAtendenteA, CargoFuncionario.ATENDENTE);
            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(8101), StatusVeiculo.DISPONIVEL, null);
            int idReserva;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idReserva = await Semente.ReservaAsync(db, mundo.IdClienteA1, idVeiculo, cenario.Relogio.Agora);
            }

            JsonElement corpo = await ObterHojeAsync(http, token);

            JsonElement item = corpo.GetProperty(PropRetiradas).EnumerateArray().Single(x => x.GetProperty(PropIdReserva).ValueKind == JsonValueKind.Number && x.GetProperty(PropIdReserva).GetInt32() == idReserva);
            string nomeCategoria = await cenario.ConsultarEscalarAsync<string>(SqlNomeCategoria, new NpgsqlParameter("p", mundo.IdCategoria)) ?? string.Empty;
            string cpfCliente = await cenario.ConsultarEscalarAsync<string>(SqlCpfCliente, new NpgsqlParameter("p", mundo.IdClienteA1)) ?? string.Empty;
            Assert.Equal(nomeCategoria, item.GetProperty(PropCategoria).GetString());
            Assert.Matches(FormatoCpfMascarado, item.GetProperty(PropCpfMascarado).GetString()!);
            Assert.DoesNotContain(cpfCliente, corpo.GetRawText());
        }

        /// <summary>Token de outra locadora nao ve a reserva da locadora A.</summary>
        [FatoPostgres]
        public async Task TokenDeOutraLocadora_NaoVeAReservaDaLocadoraA()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenB = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfAtendenteB, CargoFuncionario.ATENDENTE);
            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(8102), StatusVeiculo.DISPONIVEL, null);
            int idReserva;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idReserva = await Semente.ReservaAsync(db, mundo.IdClienteA1, idVeiculo, cenario.Relogio.Agora);
            }

            JsonElement corpo = await ObterHojeAsync(http, tokenB);

            Assert.DoesNotContain(corpo.GetProperty(PropRetiradas).EnumerateArray(), x => x.GetProperty(PropIdReserva).ValueKind == JsonValueKind.Number && x.GetProperty(PropIdReserva).GetInt32() == idReserva);
        }

        /// <summary>Locacao aberta hoje sem vistoria ENTRADA conta em vistoriasPendentes; registrada a ENTRADA, deixa de contar.</summary>
        [FatoPostgres]
        public async Task LocacaoAbertaSemVistoriaEntrada_ContaAteARegistrarAEntrada()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAtendenteA, CargoFuncionario.ATENDENTE);
            int idLocacao = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 81, mundo.IdClienteA1, mundo.IdAtendenteA);

            JsonElement antes = await ObterHojeAsync(http, token);
            Assert.Equal(1, antes.GetProperty(PropVistoriasPendentes).GetInt32());
            JsonElement itemAntes = antes.GetProperty(PropRetiradas).EnumerateArray().Single(x => x.GetProperty(PropIdLocacao).ValueKind == JsonValueKind.Number && x.GetProperty(PropIdLocacao).GetInt32() == idLocacao);
            Assert.True(itemAntes.GetProperty(PropVistoriaPendente).GetBoolean());

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                db.Vistorias.Add(new Vistoria
                {
                    IdLocacao = idLocacao,
                    IdFuncionario = mundo.IdAtendenteA,
                    Tipo = TipoVistoria.ENTRADA,
                    DataHora = cenario.Relogio.Agora,
                    KmRegistrado = 30000,
                    ComparacaoRealizada = false,
                    CreatedAt = cenario.Relogio.Agora,
                    UpdatedAt = cenario.Relogio.Agora
                });
                await db.SaveChangesAsync();
            }

            JsonElement depois = await ObterHojeAsync(http, token);
            Assert.Equal(0, depois.GetProperty(PropVistoriasPendentes).GetInt32());
            JsonElement itemDepois = depois.GetProperty(PropRetiradas).EnumerateArray().Single(x => x.GetProperty(PropIdLocacao).ValueKind == JsonValueKind.Number && x.GetProperty(PropIdLocacao).GetInt32() == idLocacao);
            Assert.False(itemDepois.GetProperty(PropVistoriaPendente).GetBoolean());
        }

        /// <summary>Locacao finalizada hoje conta em devolucoesConcluidasHoje; a finalizada ontem nao conta.</summary>
        [FatoPostgres]
        public async Task LocacaoFinalizadaHoje_Conta_E_FinalizadaOntemNao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAtendenteA, CargoFuncionario.ATENDENTE);
            int hoje = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 82, mundo.IdClienteA1, mundo.IdAtendenteA);
            int ontem = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 83, mundo.IdClienteA1, mundo.IdAtendenteA);

            await using (AutoViaDbContext db = cenario.CriarContextoDaLocadora(mundo.IdLocadoraA))
            {
                Locacao locacaoHoje = await db.Locacoes.SingleAsync(x => x.IdLocacao == hoje);
                locacaoHoje.Status = StatusLocacao.FINALIZADA;
                locacaoHoje.DataDevolucaoEfetiva = cenario.Relogio.Agora;
                Locacao locacaoOntem = await db.Locacoes.SingleAsync(x => x.IdLocacao == ontem);
                locacaoOntem.Status = StatusLocacao.FINALIZADA;
                locacaoOntem.DataRetirada = cenario.Relogio.Agora.Date.AddDays(-2).AddHours(8);
                locacaoOntem.DataDevolucaoEfetiva = cenario.Relogio.Agora.Date.AddDays(-1).AddHours(18);
                await db.SaveChangesAsync();
            }

            JsonElement corpo = await ObterHojeAsync(http, token);

            Assert.Equal(1, corpo.GetProperty(PropDevolucoesConcluidas).GetInt32());
        }

        /// <summary>
        /// E6 (30/11/2026): tres locacoes abertas hoje. Com ENTRADA ativa: nao pendente. So SAIDA: pendente. ENTRADA desativada:
        /// pendente (a desativada nao conta). vistoriasPendentes = 2.
        /// </summary>
        [FatoPostgres]
        public async Task TresLocacoesAbertasHoje_VistoriaPendenteSoQuandoNaoHaEntradaAtiva()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAtendenteA, CargoFuncionario.ATENDENTE);
            int comEntradaAtiva = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 84, mundo.IdClienteA1, mundo.IdAtendenteA);
            int soSaida = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 85, mundo.IdClienteA1, mundo.IdAtendenteA);
            int comEntradaDesativada = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 86, mundo.IdClienteA1, mundo.IdAtendenteA);

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                db.Vistorias.Add(NovaVistoria(cenario, comEntradaAtiva, mundo.IdAtendenteA, TipoVistoria.ENTRADA, null));
                db.Vistorias.Add(NovaVistoria(cenario, soSaida, mundo.IdAtendenteA, TipoVistoria.SAIDA, null));
                db.Vistorias.Add(NovaVistoria(cenario, comEntradaDesativada, mundo.IdAtendenteA, TipoVistoria.ENTRADA, cenario.Relogio.Agora));
                await db.SaveChangesAsync();
            }

            JsonElement corpo = await ObterHojeAsync(http, token);

            Assert.Equal(2, corpo.GetProperty(PropVistoriasPendentes).GetInt32());
            Assert.False(ItemDaLocacao(corpo, comEntradaAtiva).GetProperty(PropVistoriaPendente).GetBoolean());
            Assert.True(ItemDaLocacao(corpo, soSaida).GetProperty(PropVistoriaPendente).GetBoolean());
            Assert.True(ItemDaLocacao(corpo, comEntradaDesativada).GetProperty(PropVistoriaPendente).GetBoolean());
        }

        /// <summary>Vistoria nova da locacao, com a data do cenario e desativacao opcional (DisabledAt).</summary>
        private static Vistoria NovaVistoria(CenarioPostgres cenario, int idLocacao, int idFuncionario, TipoVistoria tipo, DateTime? desativadaEm)
        {
            return new Vistoria
            {
                IdLocacao = idLocacao,
                IdFuncionario = idFuncionario,
                Tipo = tipo,
                DataHora = cenario.Relogio.Agora,
                KmRegistrado = 30000,
                ComparacaoRealizada = false,
                CreatedAt = cenario.Relogio.Agora,
                UpdatedAt = cenario.Relogio.Agora,
                DisabledAt = desativadaEm
            };
        }

        /// <summary>Item de retiradas de uma locacao, pelo id.</summary>
        private static JsonElement ItemDaLocacao(JsonElement corpo, int idLocacao)
        {
            return corpo.GetProperty(PropRetiradas).EnumerateArray().Single(x => x.GetProperty(PropIdLocacao).ValueKind == JsonValueKind.Number && x.GetProperty(PropIdLocacao).GetInt32() == idLocacao);
        }

        /// <summary>
        /// A taxa de ocupacao do painel operacional e a mesma da visao geral. E6 (30/11/2026): cria um veiculo LOCADO dentro do
        /// teste, para a comparacao nao ser 0 com 0; a taxa precisa ser maior que zero nos dois.
        /// </summary>
        [FatoPostgres]
        public async Task TaxaDeOcupacao_E_IgualAVisaoGeral()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAtendenteA, CargoFuncionario.ATENDENTE);
            await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(8103), StatusVeiculo.LOCADO, null);

            JsonElement operacional = await ObterHojeAsync(http, token);
            using HttpRequestMessage requisicaoVisao = new HttpRequestMessage(HttpMethod.Get, RotaVisaoGeral);
            requisicaoVisao.Headers.Authorization = new AuthenticationHeaderValue(AutoVia.Helpers.ConstantsValues.TipoTokenBearer, token);
            using HttpResponseMessage respostaVisao = await http.SendAsync(requisicaoVisao);
            JsonElement visao = await ClienteHttp.LerJsonAsync(respostaVisao);

            decimal taxaOperacional = operacional.GetProperty(PropTaxaOcupacao).GetDecimal();
            Assert.True(taxaOperacional > 0m);
            Assert.Equal(visao.GetProperty(PropTaxaOcupacao).GetDecimal(), taxaOperacional);
        }
    }
}
