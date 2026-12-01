using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Manutencao
{
    /// <summary>
    /// Encerramento da manutencao (RF-38) e alertas de revisao (RF-39) em PostgreSQL real: abrir tira o veiculo da busca
    /// de disponiveis e encerrar devolve; saida antes da entrada, km menor e ordem ja encerrada; ordem de outra locadora;
    /// dois encerramentos juntos; a CHECK ck_manutencao_periodo (SQLSTATE 23514) contra UPDATE direto; alertas por locadora.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ManutencaoPgTests
    {
        /// <summary>Rota de abertura e listagem de ordens de manutencao.</summary>
        public const string RotaManutencoes = "/api/manutencoes";

        /// <summary>Rota dos alertas de revisao.</summary>
        public const string RotaAlertas = "/api/manutencoes/alertas";

        /// <summary>Rota publica da busca de veiculos disponiveis.</summary>
        public const string RotaDisponiveis = "/api/veiculos/disponiveis";

        /// <summary>Tipo corretivo (texto do enum TipoManutencao).</summary>
        public const string TipoCorretiva = "CORRETIVA";

        /// <summary>Data de entrada usada pelos cenarios (anterior ao dia do relogio).</summary>
        public const string DataEntrada = "2026-11-20";

        /// <summary>Data de saida valida usada pelos cenarios.</summary>
        public const string DataSaida = "2026-11-25";

        /// <summary>Quilometragem do veiculo no cenario.</summary>
        public const int KmDoVeiculo = 30000;

        /// <summary>Quilometragem de saida valida (acima da atual).</summary>
        public const int KmSaidaValida = 30100;

        /// <summary>CPF valido do gestor de frota da locadora B (criado pelo teste).</summary>
        public const string CpfGestorB = "00000000191";

        /// <summary>Consulta: status do veiculo.</summary>
        public const string SqlStatusVeiculo = "SELECT status FROM veiculo WHERE id_veiculo = @v";

        /// <summary>Consulta: ordens de manutencao abertas de um veiculo.</summary>
        public const string SqlOrdensAbertasDoVeiculo = "SELECT COUNT(*) FROM manutencao WHERE id_veiculo = @v AND data_saida IS NULL AND disabled_at IS NULL";

        /// <summary>Consulta: nome da restricao de periodo da manutencao.</summary>
        public const string NomeCheckPeriodo = "ck_manutencao_periodo";

        /// <summary>SQLSTATE de violacao de CHECK (class 23, check_violation).</summary>
        public const string SqlStateCheckViolation = "23514";

        /// <summary>Rodadas da corrida de encerramento.</summary>
        public const int RodadasDeEncerramentoConcorrente = 10;

        /// <summary>Codigo HTTP de sucesso sem conteudo novo.</summary>
        public const int CodigoOk = 200;

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Abrir a ordem tira o veiculo da busca de disponiveis; encerrar devolve DISPONIVEL e ele reaparece.</summary>
        [FatoPostgres]
        public async Task AbrirTiraDaBuscaDeDisponiveis_EncerrarDevolveEleReaparece()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenGestor = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);

            int idVeiculo = await CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, 1, KmDoVeiculo);

            Assert.True(await EstaNaBuscaDeDisponiveisAsync(http, idVeiculo));

            using HttpResponseMessage aberta = await AbrirOrdemAsync(http, tokenGestor, idVeiculo);
            Assert.Equal(HttpStatusCode.Created, aberta.StatusCode);
            int idOrdem = await IdDaOrdemAsync(aberta);

            Assert.Equal(StatusVeiculo.MANUTENCAO.ToString(), await cenario.ConsultarEscalarAsync<string>(SqlStatusVeiculo, new NpgsqlParameter("v", idVeiculo)));
            Assert.False(await EstaNaBuscaDeDisponiveisAsync(http, idVeiculo));

            using HttpResponseMessage encerrada = await EncerrarOrdemAsync(http, tokenGestor, idOrdem, KmSaidaValida);
            Assert.Equal(HttpStatusCode.OK, encerrada.StatusCode);

            Assert.Equal(StatusVeiculo.DISPONIVEL.ToString(), await cenario.ConsultarEscalarAsync<string>(SqlStatusVeiculo, new NpgsqlParameter("v", idVeiculo)));
            Assert.True(await EstaNaBuscaDeDisponiveisAsync(http, idVeiculo));
        }

        /// <summary>Saida antes da entrada da 400; km menor que o do veiculo da 400; ordem ja encerrada da 409. Nenhum dos 400 muda a ordem.</summary>
        [FatoPostgres]
        public async Task EncerrarComSaidaAnteriorKmMenorOuJaEncerrada_DaErroCerto()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenGestor = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);

            int idVeiculo = await CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, 2, KmDoVeiculo);
            using HttpResponseMessage aberta = await AbrirOrdemAsync(http, tokenGestor, idVeiculo);
            int idOrdem = await IdDaOrdemAsync(aberta);

            using HttpResponseMessage saidaAntes = await EncerrarOrdemComDatasAsync(http, tokenGestor, idOrdem, KmSaidaValida, "2026-11-10");
            Assert.Equal(HttpStatusCode.BadRequest, saidaAntes.StatusCode);

            using HttpResponseMessage kmMenor = await EncerrarOrdemAsync(http, tokenGestor, idOrdem, KmDoVeiculo - 1000);
            Assert.Equal(HttpStatusCode.BadRequest, kmMenor.StatusCode);
            Assert.Equal(string.Format(ConstantsMessage.ErroManutencaoKmMenor, KmDoVeiculo), await LerDetalheOuErroCampoAsync(kmMenor));

            Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlOrdensAbertasDoVeiculo, new NpgsqlParameter("v", idVeiculo)));

            using HttpResponseMessage encerrada = await EncerrarOrdemAsync(http, tokenGestor, idOrdem, KmSaidaValida);
            Assert.Equal(HttpStatusCode.OK, encerrada.StatusCode);

            using HttpResponseMessage jaEncerrada = await EncerrarOrdemAsync(http, tokenGestor, idOrdem, KmSaidaValida);
            Assert.Equal(HttpStatusCode.Conflict, jaEncerrada.StatusCode);
            Assert.Equal(ConstantsMessage.ErroManutencaoJaEncerrada, await AuxiliaresVenda.DetalheDoProblemaAsync(jaEncerrada));
        }

        /// <summary>Gestor de OUTRA locadora encerra a ordem: 404, a ordem nao muda e o log do erro chega.</summary>
        [FatoPostgres]
        public async Task OrdemDeOutraLocadora_Da404ComLog()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenGestorA = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);
            await CriarGestorBAsync(cenario, mundo.IdLocadoraB);
            string tokenGestorB = await ClienteHttp.LoginFuncionarioAsync(http, CpfGestorB, Semente.SenhaDeTeste);

            int idVeiculo = await CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, 3, KmDoVeiculo);
            using HttpResponseMessage aberta = await AbrirOrdemAsync(http, tokenGestorA, idVeiculo);
            int idOrdem = await IdDaOrdemAsync(aberta);

            long logAntes = cenario.Fabrica.Log.ContarErrosComTexto(ConstantsMessage.ErroEncerrarManutencao);

            using HttpResponseMessage alheia = await EncerrarOrdemAsync(http, tokenGestorB, idOrdem, KmSaidaValida);
            Assert.Equal(HttpStatusCode.NotFound, alheia.StatusCode);
            Assert.Equal(ConstantsMessage.ErroManutencaoNaoEncontrada, await AuxiliaresVenda.DetalheDoProblemaAsync(alheia));
            Assert.True(cenario.Fabrica.Log.ContarErrosComTexto(ConstantsMessage.ErroEncerrarManutencao) > logAntes);

            Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlOrdensAbertasDoVeiculo, new NpgsqlParameter("v", idVeiculo)));
        }

        /// <summary>Dois encerramentos da MESMA ordem ao mesmo tempo: um 200 e um 409 (ja encerrada), repetido.</summary>
        [FatoPostgres]
        public async Task DoisEncerramentosJuntos_UmOkUmConflito()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenGestor = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);

            for (int rodada = 1; rodada <= RodadasDeEncerramentoConcorrente; rodada++)
            {
                int idVeiculo = await CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, 10 + rodada, KmDoVeiculo);
                using HttpResponseMessage aberta = await AbrirOrdemAsync(http, tokenGestor, idVeiculo);
                int idOrdem = await IdDaOrdemAsync(aberta);

                HttpResponseMessage[] respostas = await ClienteHttp.ExecutarJuntosAsync(
                    () => EncerrarOrdemAsync(http, tokenGestor, idOrdem, KmSaidaValida),
                    () => EncerrarOrdemAsync(http, tokenGestor, idOrdem, KmSaidaValida));

                List<int> codigos = new List<int>();
                string detalheDoConflito = string.Empty;

                foreach (HttpResponseMessage resposta in respostas)
                {
                    codigos.Add((int)resposta.StatusCode);

                    if (resposta.StatusCode == HttpStatusCode.Conflict)
                    {
                        detalheDoConflito = await AuxiliaresVenda.DetalheDoProblemaAsync(resposta);
                    }

                    resposta.Dispose();
                }

                Assert.Equal(1, codigos.Count(codigo => codigo == CodigoOk));
                Assert.Equal(1, codigos.Count(codigo => codigo == (int)HttpStatusCode.Conflict));
                Assert.Equal(ConstantsMessage.ErroManutencaoJaEncerrada, detalheDoConflito);
                Assert.Equal(0L, await AuxiliaresVenda.ContarAsync(cenario, SqlOrdensAbertasDoVeiculo, new NpgsqlParameter("v", idVeiculo)));
            }
        }

        /// <summary>Um UPDATE direto que fura o periodo (saida antes da entrada) e barrado pela CHECK ck_manutencao_periodo (SQLSTATE 23514).</summary>
        [FatoPostgres]
        public async Task UpdateDiretoQueFuraOPeriodo_EBarradoPelaCheckComSqlState23514()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenGestor = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);

            int idVeiculo = await CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, 30, KmDoVeiculo);
            using HttpResponseMessage aberta = await AbrirOrdemAsync(http, tokenGestor, idVeiculo);
            int idOrdem = await IdDaOrdemAsync(aberta);

            PostgresException excecao = await Assert.ThrowsAsync<PostgresException>(
                () => cenario.ExecutarSqlAsync("UPDATE manutencao SET data_saida = '2026-11-01' WHERE id_manutencao = @m", new NpgsqlParameter("m", idOrdem)));

            Assert.Equal(SqlStateCheckViolation, excecao.SqlState);
            Assert.Equal(NomeCheckPeriodo, excecao.ConstraintName);
        }

        /// <summary>Veiculo com km acima do intervalo aparece nos alertas da SUA locadora e nao aparece nos da outra.</summary>
        [FatoPostgres]
        public async Task KmAcimaDoIntervalo_AparecemNosAlertasDaLocadoraEOutraNao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenGestorA = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);
            await CriarGestorBAsync(cenario, mundo.IdLocadoraB);
            string tokenGestorB = await ClienteHttp.LoginFuncionarioAsync(http, CpfGestorB, Semente.SenhaDeTeste);

            int idVeiculoA = await CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, 40, KmDoVeiculo);
            int idVeiculoB = await CriarVeiculoAsync(cenario, mundo.IdLocadoraB, mundo.IdCategoria, 41, KmDoVeiculo);

            Assert.True(await EstaNosAlertasAsync(http, tokenGestorA, idVeiculoA));
            Assert.False(await EstaNosAlertasAsync(http, tokenGestorA, idVeiculoB));
            Assert.True(await EstaNosAlertasAsync(http, tokenGestorB, idVeiculoB));
            Assert.False(await EstaNosAlertasAsync(http, tokenGestorB, idVeiculoA));
        }

        /// <summary>Cria um veiculo DISPONIVEL da locadora com a placa do numero e o km informados, e devolve o id.</summary>
        private static Task<int> CriarVeiculoAsync(CenarioPostgres cenario, int idEmpresa, int idCategoria, int numero, int km)
        {
            return CriarVeiculoComKmAsync(cenario, idEmpresa, idCategoria, numero, km);
        }

        private static async Task<int> CriarVeiculoComKmAsync(CenarioPostgres cenario, int idEmpresa, int idCategoria, int numero, int km)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            int idVeiculo = await Semente.VeiculoAsync(db, idEmpresa, idCategoria, AuxiliaresVenda.Placa(numero), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia, cenario.Relogio.Agora);

            await cenario.ExecutarSqlAsync("UPDATE veiculo SET km_atual = @k WHERE id_veiculo = @v", new NpgsqlParameter("k", km), new NpgsqlParameter("v", idVeiculo));

            return idVeiculo;
        }

        /// <summary>Cria o gestor de frota da locadora B (senha de teste, hasher real).</summary>
        private static async Task CriarGestorBAsync(CenarioPostgres cenario, int idLocadoraB)
        {
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();
            string senhaHash = Semente.HashSenha(hasher);

            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            await Semente.FuncionarioAsync(db, idLocadoraB, CargoFuncionario.GESTOR_FROTA, CpfGestorB, "Gestor Beta", senhaHash, cenario.Relogio.Agora);
        }

        private static Task<HttpResponseMessage> AbrirOrdemAsync(HttpClient http, string token, int idVeiculo)
        {
            object corpo = new
            {
                idVeiculo = idVeiculo,
                tipo = TipoCorretiva,
                oficina = "Oficina Central",
                descricao = "Troca de pastilhas",
                dataEntrada = DataEntrada
            };

            return ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaManutencoes, token, corpo);
        }

        private static Task<HttpResponseMessage> EncerrarOrdemAsync(HttpClient http, string token, int idOrdem, int km)
        {
            object corpo = new
            {
                kmAtual = km,
                dataSaida = DataSaida,
                custo = 350.50m
            };

            return ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaManutencoes + "/" + idOrdem + "/encerrar", token, corpo);
        }

        private static Task<HttpResponseMessage> EncerrarOrdemComDatasAsync(HttpClient http, string token, int idOrdem, int km, string dataSaida)
        {
            object corpo = new
            {
                kmAtual = km,
                dataSaida = dataSaida,
                custo = 350.50m
            };

            return ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaManutencoes + "/" + idOrdem + "/encerrar", token, corpo);
        }

        private static async Task<int> IdDaOrdemAsync(HttpResponseMessage resposta)
        {
            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);

            return json.GetProperty("idManutencao").GetInt32();
        }

        /// <summary>Le a mensagem de um 400 de campo (ProblemDetails com detail) ou do primeiro erro de campo.</summary>
        private static async Task<string> LerDetalheOuErroCampoAsync(HttpResponseMessage resposta)
        {
            string detalhe = await AuxiliaresVenda.DetalheDoProblemaAsync(resposta);

            return detalhe;
        }

        private static async Task<bool> EstaNaBuscaDeDisponiveisAsync(HttpClient http, int idVeiculo)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaDisponiveis + "?dataRetirada=2026-12-01&dataDevolucao=2026-12-05&pagina=1&tamanhoPagina=100", null, null);

            if (resposta.StatusCode != HttpStatusCode.OK)
            {
                string detalhe = await AuxiliaresVenda.DetalheDoProblemaAsync(resposta);
                Assert.Fail("Busca de disponiveis respondeu " + (int)resposta.StatusCode + ": " + detalhe + " | " + await resposta.Content.ReadAsStringAsync());
            }

            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);

            foreach (JsonElement item in json.GetProperty("itens").EnumerateArray())
            {
                if (item.GetProperty("idVeiculo").GetInt32() == idVeiculo)
                {
                    return true;
                }
            }

            return false;
        }

        private static async Task<bool> EstaNosAlertasAsync(HttpClient http, string token, int idVeiculo)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaAlertas, token, null);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);

            foreach (JsonElement item in json.GetProperty("itens").EnumerateArray())
            {
                if (item.GetProperty("idVeiculo").GetInt32() == idVeiculo)
                {
                    return true;
                }
            }

            return false;
        }
    }
}
