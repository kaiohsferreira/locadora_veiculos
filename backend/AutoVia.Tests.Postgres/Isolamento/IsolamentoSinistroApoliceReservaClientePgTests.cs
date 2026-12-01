using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Isolamento
{
    /// <summary>
    /// P2c em PostgreSQL real: o token de funcionario da locadora B nao alcanca, pelos ids, a apolice, o sinistro, a
    /// reserva e o cliente da locadora A, e nao aparecem nas listas da B. Os registros da A sao semeados pelo DbContext.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class IsolamentoSinistroApoliceReservaClientePgTests
    {
        /// <summary>CPF de apoio do gestor de frota da locadora B.</summary>
        public const string CpfGestorB = "00000000191";

        /// <summary>CPF do cliente A1 (locadora A).</summary>
        public const string CpfClienteA1 = "39053344705";

        /// <summary>CPF do cliente B1 (locadora B).</summary>
        public const string CpfClienteB1 = "71428793860";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Gestor da B contra apolice, sinistro, reserva e cliente da A: 404 em cada rota por id e nenhuma linha da A nas listas.</summary>
        [FatoPostgres]
        public async Task GestorDaB_NaoAlcancaApoliceSinistroReservaOuClienteDaA()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string tokenGestorA = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);
            string tokenGestorB = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfGestorB, CargoFuncionario.GESTOR_FROTA);

            int idVeiculoA = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9500), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);

            int idSeguro;
            int idSinistro;

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                Seguro seguro = new Seguro
                {
                    IdVeiculo = idVeiculoA,
                    Seguradora = "Seguradora Alfa",
                    NumeroApolice = "AP-PG-9500",
                    DataInicio = new DateOnly(2026, 1, 1),
                    DataFim = new DateOnly(2027, 1, 1),
                    ValorPremio = 1200m,
                    CreatedAt = MomentoDoCenario,
                    UpdatedAt = MomentoDoCenario
                };
                db.Seguros.Add(seguro);
                await db.SaveChangesAsync();
                idSeguro = seguro.IdSeguro;

                Sinistro sinistro = new Sinistro
                {
                    IdVeiculo = idVeiculoA,
                    IdSeguro = idSeguro,
                    DataOcorrencia = new DateOnly(2026, 11, 10),
                    Tipo = TipoSinistro.COLISAO,
                    Status = StatusSinistro.ABERTO,
                    CreatedAt = MomentoDoCenario,
                    UpdatedAt = MomentoDoCenario
                };
                db.Sinistros.Add(sinistro);
                await db.SaveChangesAsync();
                idSinistro = sinistro.IdSinistro;
            }

            int idReserva = await CriarReservaAsync(cenario, mundo.IdClienteA1, idVeiculoA);

            using HttpResponseMessage seguroAlheio = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/seguros/" + idSeguro, tokenGestorB, null);
            Assert.Equal(HttpStatusCode.NotFound, seguroAlheio.StatusCode);

            using HttpResponseMessage sinistroAlheio = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/sinistros/" + idSinistro, tokenGestorB, null);
            Assert.Equal(HttpStatusCode.NotFound, sinistroAlheio.StatusCode);

            using HttpResponseMessage historicoAlheio = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/sinistros/" + idSinistro + "/historico", tokenGestorB, null);
            Assert.Equal(HttpStatusCode.NotFound, historicoAlheio.StatusCode);

            // Reserva e so do cliente (PoliticaCliente): a prova usa o cliente da B contra a reserva do cliente da A.
            string tokenClienteB = await ClienteHttp.LoginClienteAsync(http, CpfClienteB1, Semente.SenhaDeTeste);
            string tokenClienteA1 = await ClienteHttp.LoginClienteAsync(http, CpfClienteA1, Semente.SenhaDeTeste);

            using HttpResponseMessage reservaAlheia = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/reservas/" + idReserva, tokenClienteB, null);
            Assert.Equal(HttpStatusCode.NotFound, reservaAlheia.StatusCode);

            using HttpResponseMessage reservaPropria = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/reservas/" + idReserva, tokenClienteA1, null);
            Assert.Equal(HttpStatusCode.OK, reservaPropria.StatusCode);

            using HttpResponseMessage clienteAlheio = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/clientes/" + mundo.IdClienteA1, tokenGestorB, null);
            Assert.Equal(HttpStatusCode.NotFound, clienteAlheio.StatusCode);

            Assert.False(await ContemIdNaListaAsync(http, tokenGestorB, "/api/seguros", "idSeguro", idSeguro));
            Assert.False(await ContemIdNaListaAsync(http, tokenGestorB, "/api/sinistros", "idSinistro", idSinistro));

            // Controle: a propria locadora A enxerga o mesmo sinistro (a checagem da lista nao e vazia por engano).
            string corpoControle = await (await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/sinistros", tokenGestorA, null)).Content.ReadAsStringAsync();
            Assert.True(corpoControle.Contains("\"idSinistro\":" + idSinistro, StringComparison.Ordinal), "Controle da locadora A sem o sinistro: " + corpoControle);
        }

        /// <summary>Cria uma reserva ATIVA do cliente para o veiculo e devolve o id.</summary>
        private static async Task<int> CriarReservaAsync(CenarioPostgres cenario, int idCliente, int idVeiculo)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            return await Semente.ReservaAsync(db, idCliente, idVeiculo, cenario.Relogio.Agora);
        }

        /// <summary>Verdadeiro quando a lista paginada (campo itens) traz um registro com o id informado na propriedade indicada.</summary>
        private static async Task<bool> ContemIdNaListaAsync(HttpClient http, string token, string url, string propriedadeId, int idProcurado)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, url, token, null);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            string corpo = await resposta.Content.ReadAsStringAsync();

            return corpo.Contains("\"" + propriedadeId + "\":" + idProcurado, StringComparison.Ordinal);
        }
    }
}
