using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using Npgsql;
using System.Net;
using Xunit;

namespace AutoVia.Tests.Postgres.Venda
{
    /// <summary>
    /// Venda de seminovo (RF-28) em PostgreSQL real, com requisicoes CONCORRENTES de verdade (barreira no mesmo
    /// servidor, cada uma com a sua transacao): mesma proposta, propostas diferentes do mesmo veiculo, veiculo locado
    /// (RP-11), nota fiscal repetida na mesma locadora e em locadoras diferentes, e a corrida com a abertura de locacao.
    /// Cada rodada cria veiculo e propostas novos. Invariantes conferidas por SQL puro.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class VendaConcorrenciaPgTests
    {
        /// <summary>Quantas rodadas de corrida cada prova repete (com dados novos em cada uma).</summary>
        public const int RodadasDeCorrida = 20;

        /// <summary>Rodadas da corrida de nota fiscal e da corrida com a locacao (mais caras: criam reserva e locacao).</summary>
        public const int RodadasDeCorridaPesada = 10;

        /// <summary>Codigo HTTP de venda criada.</summary>
        public const int CodigoCriado = 201;

        /// <summary>Codigo HTTP de sucesso.</summary>
        public const int CodigoOk = 200;

        /// <summary>Codigo HTTP de conflito de negocio.</summary>
        public const int CodigoConflito = 409;

        /// <summary>Consulta: vendas ativas de um veiculo.</summary>
        public const string SqlVendasAtivasDoVeiculo = "SELECT COUNT(*) FROM venda WHERE id_veiculo = @v AND disabled_at IS NULL";

        /// <summary>Consulta: veiculo com um status.</summary>
        public const string SqlVeiculoComStatus = "SELECT COUNT(*) FROM veiculo WHERE id_veiculo = @v AND status = @s AND disabled_at IS NULL";

        /// <summary>Consulta: propostas de um veiculo com um status.</summary>
        public const string SqlPropostasDoVeiculoComStatus = "SELECT COUNT(*) FROM proposta_compra WHERE id_veiculo = @v AND status = @s AND disabled_at IS NULL";

        /// <summary>Consulta: vendas ativas com uma nota fiscal (em todas as locadoras).</summary>
        public const string SqlVendasComNotaFiscal = "SELECT COUNT(*) FROM venda WHERE numero_nota_fiscal = @n AND disabled_at IS NULL";

        /// <summary>Consulta: locacoes em andamento de um veiculo.</summary>
        public const string SqlLocacoesEmAndamentoDoVeiculo = "SELECT COUNT(*) FROM locacao WHERE id_veiculo = @v AND status = 'EM_ANDAMENTO' AND disabled_at IS NULL";

        /// <summary>Status do veiculo depois de vendido (texto do enum StatusVeiculo).</summary>
        public const string StatusVendido = "VENDIDO";

        /// <summary>Status da proposta aceita (texto do enum StatusPropostaCompra).</summary>
        public const string StatusPropostaAceita = "ACEITA";

        /// <summary>Status da proposta recusada pela venda concorrente.</summary>
        public const string StatusPropostaRecusada = "RECUSADA";

        /// <summary>Status da proposta ainda enviada.</summary>
        public const string StatusPropostaEnviada = "ENVIADA";

        /// <summary>Instante fixo do cenario (dia util, dentro de um mes).</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Duas requisicoes da MESMA proposta ao mesmo tempo: um 201 e um 409; uma venda; veiculo VENDIDO; proposta ACEITA. Repetido.</summary>
        [FatoPostgres]
        public async Task DuasVendasDaMesmaPropostaAoMesmoTempo_UmCriadoUmConflito_Repetido()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);

            for (int rodada = 1; rodada <= RodadasDeCorrida; rodada++)
            {
                int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(rodada), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
                int idProposta = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculo, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);

                HttpResponseMessage[] respostas = await ClienteHttp.ExecutarJuntosAsync(
                    () => AuxiliaresVenda.EfetivarAsync(http, token, idProposta, null),
                    () => AuxiliaresVenda.EfetivarAsync(http, token, idProposta, null));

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

                Assert.Equal(1, codigos.Count(codigo => codigo == CodigoCriado));
                Assert.Equal(1, codigos.Count(codigo => codigo == CodigoConflito));
                Assert.Equal(ConstantsMessage.ErroVendaVeiculoJaVendido, detalheDoConflito);

                Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlVendasAtivasDoVeiculo, new NpgsqlParameter("v", idVeiculo)));
                Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlVeiculoComStatus, new NpgsqlParameter("v", idVeiculo), new NpgsqlParameter("s", StatusVendido)));
                Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlPropostasDoVeiculoComStatus, new NpgsqlParameter("v", idVeiculo), new NpgsqlParameter("s", StatusPropostaAceita)));
            }
        }

        /// <summary>Duas propostas DIFERENTES do mesmo veiculo ao mesmo tempo: um 201 e um 409; uma venda; uma ACEITA e a outra RECUSADA. Repetido.</summary>
        [FatoPostgres]
        public async Task DuasPropostasDoMesmoVeiculoAoMesmoTempo_UmaVendaEAOutraRecusada_Repetido()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);

            for (int rodada = 1; rodada <= RodadasDeCorrida; rodada++)
            {
                int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(100 + rodada), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
                int idPropostaUm = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculo, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);
                int idPropostaDois = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculo, mundo.IdClienteA2, AuxiliaresVenda.ValorVendaReferencia);

                HttpResponseMessage[] respostas = await ClienteHttp.ExecutarJuntosAsync(
                    () => AuxiliaresVenda.EfetivarAsync(http, token, idPropostaUm, null),
                    () => AuxiliaresVenda.EfetivarAsync(http, token, idPropostaDois, null));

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

                Assert.Equal(1, codigos.Count(codigo => codigo == CodigoCriado));
                Assert.Equal(1, codigos.Count(codigo => codigo == CodigoConflito));
                Assert.Equal(ConstantsMessage.ErroVendaVeiculoJaVendido, detalheDoConflito);

                Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlVendasAtivasDoVeiculo, new NpgsqlParameter("v", idVeiculo)));
                Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlVeiculoComStatus, new NpgsqlParameter("v", idVeiculo), new NpgsqlParameter("s", StatusVendido)));
                Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlPropostasDoVeiculoComStatus, new NpgsqlParameter("v", idVeiculo), new NpgsqlParameter("s", StatusPropostaAceita)));
                Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlPropostasDoVeiculoComStatus, new NpgsqlParameter("v", idVeiculo), new NpgsqlParameter("s", StatusPropostaRecusada)));
                Assert.Equal(0L, await AuxiliaresVenda.ContarAsync(cenario, SqlPropostasDoVeiculoComStatus, new NpgsqlParameter("v", idVeiculo), new NpgsqlParameter("s", StatusPropostaEnviada)));
            }
        }

        /// <summary>Veiculo com locacao EM_ANDAMENTO: a venda responde 409 com a RP-11, nao cria venda e o log do erro chega.</summary>
        [FatoPostgres]
        public async Task VeiculoComLocacaoEmAndamento_Da409ComRP11ENaoCriaVenda()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);

            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(200), StatusVeiculo.LOCADO, AuxiliaresVenda.ValorVendaReferencia);
            int idProposta = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculo, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await Semente.LocacaoEmAndamentoAsync(db, idVeiculo, mundo.IdClienteA2, mundo.IdAtendenteA, cenario.Relogio.Agora);
            }

            long logAntes = cenario.Fabrica.Log.ContarErrosComTexto(ConstantsMessage.ErroEfetivarVenda);

            using HttpResponseMessage resposta = await AuxiliaresVenda.EfetivarAsync(http, token, idProposta, null);

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            Assert.Equal(ConstantsMessage.ErroVendaVeiculoLocado, await AuxiliaresVenda.DetalheDoProblemaAsync(resposta));
            Assert.Equal(0L, await AuxiliaresVenda.ContarAsync(cenario, SqlVendasAtivasDoVeiculo, new NpgsqlParameter("v", idVeiculo)));
            Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlPropostasDoVeiculoComStatus, new NpgsqlParameter("v", idVeiculo), new NpgsqlParameter("s", StatusPropostaEnviada)));
            Assert.True(cenario.Fabrica.Log.ContarErrosComTexto(ConstantsMessage.ErroEfetivarVenda) > logAntes);
        }

        /// <summary>Duas vendas de veiculos diferentes com a MESMA nota na MESMA locadora ao mesmo tempo: um 201 e um 409 com a nota duplicada.</summary>
        [FatoPostgres]
        public async Task NotaFiscalRepetidaNaMesmaLocadoraAoMesmoTempo_UmCriadoUmConflito()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);

            for (int rodada = 1; rodada <= RodadasDeCorridaPesada; rodada++)
            {
                string nota = "NF-CORRIDA-" + rodada.ToString("D3");

                int idVeiculoUm = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(300 + (rodada * 2)), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
                int idVeiculoDois = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(301 + (rodada * 2)), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
                int idPropostaUm = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculoUm, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);
                int idPropostaDois = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculoDois, mundo.IdClienteA2, AuxiliaresVenda.ValorVendaReferencia);

                HttpResponseMessage[] respostas = await ClienteHttp.ExecutarJuntosAsync(
                    () => AuxiliaresVenda.EfetivarAsync(http, token, idPropostaUm, nota),
                    () => AuxiliaresVenda.EfetivarAsync(http, token, idPropostaDois, nota));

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

                Assert.Equal(1, codigos.Count(codigo => codigo == CodigoCriado));
                Assert.Equal(1, codigos.Count(codigo => codigo == CodigoConflito));
                Assert.Equal(ConstantsMessage.ErroVendaNotaFiscalDuplicada, detalheDoConflito);
                Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlVendasComNotaFiscal, new NpgsqlParameter("n", nota)));
            }
        }

        /// <summary>Duas vendas com a MESMA nota em locadoras DIFERENTES ao mesmo tempo: as duas passam (201 e 201).</summary>
        [FatoPostgres]
        public async Task MesmaNotaEmLocadorasDiferentes_AsDuasPassam()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenA = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);
            string tokenB = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorB, Semente.SenhaDeTeste);
            const string nota = "NF-MULTI-001";

            int idVeiculoA = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(400), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int idVeiculoB = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraB, mundo.IdCategoria, AuxiliaresVenda.Placa(401), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int idPropostaA = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculoA, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);
            int idPropostaB = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculoB, mundo.IdClienteB1, AuxiliaresVenda.ValorVendaReferencia);

            HttpResponseMessage[] respostas = await ClienteHttp.ExecutarJuntosAsync(
                () => AuxiliaresVenda.EfetivarAsync(http, tokenA, idPropostaA, nota),
                () => AuxiliaresVenda.EfetivarAsync(http, tokenB, idPropostaB, nota));

            List<int> codigos = new List<int>();

            foreach (HttpResponseMessage resposta in respostas)
            {
                codigos.Add((int)resposta.StatusCode);
                resposta.Dispose();
            }

            Assert.Equal(2, codigos.Count(codigo => codigo == CodigoCriado));
            Assert.Equal(2L, await AuxiliaresVenda.ContarAsync(cenario, SqlVendasComNotaFiscal, new NpgsqlParameter("n", nota)));
        }

        /// <summary>Controle da corrida: sem concorrencia, a abertura de locacao de uma reserva ativa responde 201.</summary>
        [FatoPostgres]
        public async Task AberturaDeLocacaoSozinha_DaCriado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenAtendente = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfAtendenteA, Semente.SenhaDeTeste);

            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(500), StatusVeiculo.RESERVADO, AuxiliaresVenda.ValorVendaReferencia);
            int idReserva = await CriarReservaAsync(cenario, mundo.IdClienteA1, idVeiculo);

            using HttpResponseMessage resposta = await AbrirLocacaoAsync(http, tokenAtendente, idReserva);
            string detalhe = resposta.StatusCode == HttpStatusCode.Created ? string.Empty : await AuxiliaresVenda.DetalheDoProblemaAsync(resposta);

            Assert.True(resposta.StatusCode == HttpStatusCode.Created, "Abertura sozinha respondeu " + (int)resposta.StatusCode + ": " + detalhe);
            Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlLocacoesEmAndamentoDoVeiculo, new NpgsqlParameter("v", idVeiculo)));
        }

        /// <summary>
        /// Venda e abertura de locacao do MESMO veiculo ao mesmo tempo: exatamente um dos dois ganha (um 201 e um 409) e
        /// nunca ficam juntas uma venda ativa e uma locacao em andamento. Repetido.
        /// </summary>
        [FatoPostgres]
        public async Task VendaEAberturaDeLocacaoAoMesmoTempo_NuncaCoexistem()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenVendedor = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);
            string tokenAtendente = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfAtendenteA, Semente.SenhaDeTeste);

            for (int rodada = 1; rodada <= RodadasDeCorridaPesada; rodada++)
            {
                int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(600 + rodada), StatusVeiculo.RESERVADO, AuxiliaresVenda.ValorVendaReferencia);
                int idProposta = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculo, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);
                int idReserva = await CriarReservaAsync(cenario, mundo.IdClienteA2, idVeiculo);

                HttpResponseMessage[] respostas = await ClienteHttp.ExecutarJuntosAsync(
                    () => AuxiliaresVenda.EfetivarAsync(http, tokenVendedor, idProposta, null),
                    () => AbrirLocacaoAsync(http, tokenAtendente, idReserva));

                List<int> codigos = new List<int>();

                foreach (HttpResponseMessage resposta in respostas)
                {
                    codigos.Add((int)resposta.StatusCode);
                    resposta.Dispose();
                }

                Assert.Equal(1, codigos.Count(codigo => codigo == CodigoCriado));
                Assert.Equal(1, codigos.Count(codigo => codigo == CodigoConflito));

                long vendasAtivas = await AuxiliaresVenda.ContarAsync(cenario, SqlVendasAtivasDoVeiculo, new NpgsqlParameter("v", idVeiculo));
                long locacoesEmAndamento = await AuxiliaresVenda.ContarAsync(cenario, SqlLocacoesEmAndamentoDoVeiculo, new NpgsqlParameter("v", idVeiculo));

                Assert.Equal(1L, vendasAtivas + locacoesEmAndamento);
            }
        }

        /// <summary>
        /// Dois avancos do estagio da documentacao para o MESMO destino ao mesmo tempo: o estado final e o destino
        /// (um so), e cada resposta e 200 ou 409 (transicao ja feita). Pelo desenho, o esperado era 200 e 200 (destino igual);
        /// o que o codigo responde e conferido aqui sem presumir.
        /// </summary>
        [FatoPostgres]
        public async Task DoisAvancosDeDocumentacaoAoMesmoTempo_EstadoFinalUnico()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);

            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(900), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int idProposta = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculo, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);

            using HttpResponseMessage criada = await AuxiliaresVenda.EfetivarAsync(http, token, idProposta, null);
            Assert.Equal(HttpStatusCode.Created, criada.StatusCode);
            int idVenda = await AuxiliaresVenda.IdDaVendaAsync(criada);

            HttpResponseMessage[] respostas = await ClienteHttp.ExecutarJuntosAsync(
                () => AuxiliaresVenda.AvancarDocumentacaoAsync(http, token, idVenda, AuxiliaresVenda.EstagioEmTransferencia),
                () => AuxiliaresVenda.AvancarDocumentacaoAsync(http, token, idVenda, AuxiliaresVenda.EstagioEmTransferencia));

            List<int> codigos = new List<int>();

            foreach (HttpResponseMessage resposta in respostas)
            {
                codigos.Add((int)resposta.StatusCode);
                resposta.Dispose();
            }

            Console.WriteLine("ESTAGIO_CONCORRENTE_CODIGOS=" + string.Join(",", codigos));
            Assert.All(codigos, codigo => Assert.True(codigo == CodigoOk || codigo == CodigoConflito));
            Assert.True(codigos.Count(codigo => codigo == CodigoOk) >= 1);
            Assert.Equal(AuxiliaresVenda.EstagioEmTransferencia, await cenario.ConsultarEscalarAsync<string>("SELECT status_documentacao FROM venda WHERE id_venda = @v", new NpgsqlParameter("v", idVenda)));
        }

        /// <summary>Cria uma reserva ATIVA do cliente para o veiculo e devolve o id.</summary>
        private static async Task<int> CriarReservaAsync(CenarioPostgres cenario, int idCliente, int idVeiculo)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            return await Semente.ReservaAsync(db, idCliente, idVeiculo, cenario.Relogio.Agora);
        }

        /// <summary>Pede a abertura da locacao a partir da reserva (POST /api/locacoes), sem caucao.</summary>
        private static Task<HttpResponseMessage> AbrirLocacaoAsync(HttpClient http, string token, int idReserva)
        {
            object corpo = new
            {
                idReserva = idReserva
            };

            return ClienteHttp.EnviarAsync(http, HttpMethod.Post, "/api/locacoes", token, corpo);
        }
    }
}
