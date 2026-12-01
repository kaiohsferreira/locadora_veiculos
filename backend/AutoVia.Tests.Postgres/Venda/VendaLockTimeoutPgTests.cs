using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Tests.Postgres.Arcabouco;
using Npgsql;
using System.Diagnostics;
using System.Net;
using Xunit;

namespace AutoVia.Tests.Postgres.Venda
{
    /// <summary>
    /// D2 em PostgreSQL real: a efetivacao espera a trava do veiculo no MAXIMO 5 s (SET LOCAL lock_timeout). Com a trava
    /// presa por outra conexao, a venda responde 409 (texto que ja existe) em cerca de 5 s, com log; liberada a trava, uma
    /// nova tentativa efetiva com 201.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class VendaLockTimeoutPgTests
    {
        /// <summary>Limite inferior aceito para a espera (o lock_timeout e de 5 s; a folga cobre a ida e volta da requisicao).</summary>
        public const int EsperaMinimaMs = 4500;

        /// <summary>Limite superior aceito para a espera (5 s mais folga para o servidor de teste).</summary>
        public const int EsperaMaximaMs = 8000;

        /// <summary>Consulta: vendas ativas do veiculo.</summary>
        public const string SqlVendasAtivas = "SELECT COUNT(*) FROM venda WHERE id_veiculo = @v AND disabled_at IS NULL";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Trava presa por mais de 5 s: a venda responde 409 em cerca de 5 s, com log; liberada, a nova tentativa efetiva.</summary>
        [FatoPostgres]
        public async Task TravaPresaPorMaisDeCincoSegundos_DaConflitoEmCincoSegundosComLog_EDepoisEfetiva()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);

            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9300), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int idProposta = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculo, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);

            await using TravaLateral trava = await TravaLateral.AdquirirAsync(cenario, VendaTravaLateralPgTests.SqlTravaVeiculo, new NpgsqlParameter("v", idVeiculo));

            long logAntes = cenario.Fabrica.Log.ContarErrosComTexto(ConstantsMessage.ErroEfetivarVenda);

            Stopwatch cronometro = Stopwatch.StartNew();
            using HttpResponseMessage bloqueada = await AuxiliaresVenda.EfetivarAsync(http, token, idProposta, null);
            cronometro.Stop();
            Console.WriteLine("LOCK_TIMEOUT_MS=" + cronometro.ElapsedMilliseconds);

            Assert.Equal(HttpStatusCode.Conflict, bloqueada.StatusCode);
            Assert.Equal(ConstantsMessage.ErroVendaAlteradaAoMesmoTempo, await AuxiliaresVenda.DetalheDoProblemaAsync(bloqueada));
            Assert.True(cronometro.ElapsedMilliseconds >= EsperaMinimaMs, "A venda respondeu antes dos 5 s de espera da trava: " + cronometro.ElapsedMilliseconds + " ms.");
            Assert.True(cronometro.ElapsedMilliseconds <= EsperaMaximaMs, "A venda demorou mais que o esperado para responder 409: " + cronometro.ElapsedMilliseconds + " ms.");
            Assert.True(cenario.Fabrica.Log.ContarErrosComTexto(ConstantsMessage.ErroEfetivarVenda) > logAntes);
            Assert.Equal(0L, await AuxiliaresVenda.ContarAsync(cenario, SqlVendasAtivas, new NpgsqlParameter("v", idVeiculo)));

            await trava.LiberarAsync();

            using HttpResponseMessage depois = await AuxiliaresVenda.EfetivarAsync(http, token, idProposta, null);

            Assert.Equal(HttpStatusCode.Created, depois.StatusCode);
            Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlVendasAtivas, new NpgsqlParameter("v", idVeiculo)));
        }
    }
}
