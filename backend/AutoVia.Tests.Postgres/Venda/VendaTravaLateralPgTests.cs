using AutoVia.Communication.Enums;
using AutoVia.Tests.Postgres.Arcabouco;
using Npgsql;
using System.Diagnostics;
using System.Net;
using Xunit;

namespace AutoVia.Tests.Postgres.Venda
{
    /// <summary>
    /// Prova da TRAVA do veiculo na efetivacao da venda: uma transacao lateral segura a linha do veiculo (FOR UPDATE);
    /// a venda fica BLOQUEADA no PostgreSQL (conferido em pg_stat_activity com wait_event_type = 'Lock'), nao responde
    /// antes da liberacao, e depois da liberacao efetiva com 201.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class VendaTravaLateralPgTests
    {
        /// <summary>Trava do veiculo por SQL puro, na linha do veiculo informado.</summary>
        public const string SqlTravaVeiculo = "SELECT id_veiculo FROM veiculo WHERE id_veiculo = @v FOR UPDATE";

        /// <summary>Quantas sessoes do banco estao esperando trava (Lock) agora.</summary>
        public const string SqlSessoesEsperandoTrava = "SELECT COUNT(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'";

        /// <summary>Tempo maximo para a requisicao aparecer bloqueada no servidor.</summary>
        public const int TempoMaximoDeEsperaMs = 15000;

        /// <summary>Intervalo entre as conferencias do bloqueio.</summary>
        public const int IntervaloDeConferenciaMs = 50;

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>A efetivacao espera a trava do veiculo, fica bloqueada no PostgreSQL e so responde 201 depois da liberacao.</summary>
        [FatoPostgres]
        public async Task VendaEsperaATravaDoVeiculoEDepoisEfetiva()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);

            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(950), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int idProposta = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculo, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);

            await using TravaLateral travaLateral = await TravaLateral.AdquirirAsync(cenario, SqlTravaVeiculo, new NpgsqlParameter("v", idVeiculo));

            Task<HttpResponseMessage> pedido = AuxiliaresVenda.EfetivarAsync(http, token, idProposta, null);

            bool bloqueada = await EsperarBloqueioAsync(cenario);

            Assert.True(bloqueada, "A efetivacao nao ficou bloqueada na trava do veiculo (pg_stat_activity sem wait_event_type = Lock).");
            Assert.False(pedido.IsCompleted);

            await travaLateral.LiberarAsync();

            using HttpResponseMessage resposta = await pedido;

            Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
            Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, "SELECT COUNT(*) FROM venda WHERE id_veiculo = @v AND disabled_at IS NULL", new NpgsqlParameter("v", idVeiculo)));
        }

        /// <summary>Confere, em intervalos curtos, se alguma sessao esta esperando trava, por no maximo o tempo informado.</summary>
        private static async Task<bool> EsperarBloqueioAsync(CenarioPostgres cenario)
        {
            Stopwatch cronometro = Stopwatch.StartNew();

            while (cronometro.ElapsedMilliseconds < TempoMaximoDeEsperaMs)
            {
                long? esperando = await cenario.ConsultarEscalarAsync<long>(SqlSessoesEsperandoTrava);

                if ((esperando ?? 0L) > 0L)
                {
                    return true;
                }

                await Task.Delay(IntervaloDeConferenciaMs);
            }

            return false;
        }
    }
}
