using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.Extensions.Logging;
using Npgsql;
using System.Net;
using Xunit;

namespace AutoVia.Tests.Postgres.Manutencao
{
    /// <summary>
    /// C5 em PostgreSQL real: o encerramento que passa pelo codigo mas quebra o periodo NO BANCO (CHECK
    /// ck_manutencao_periodo, SQLSTATE 23514) vira a recusa de campo 400 com a mensagem do periodo, e nao o erro cru.
    /// Como mostrar: o codigo le a ordem com a entrada antiga; uma transacao lateral troca a data de entrada para depois
    /// da saida e so confirma depois que o encerramento ja esta bloqueado no UPDATE da ordem.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ManutencaoCheckPgTests
    {
        /// <summary>Valores da linha semeada, que NAO podem aparecer no log do erro do banco (G3).</summary>
        public const string PlacaDoCheck = "TST9100";

        /// <summary>Oficina gravada na ordem de teste.</summary>
        public const string OficinaDoCheck = "Oficina Central";

        /// <summary>Descricao gravada na ordem de teste.</summary>
        public const string DescricaoDoCheck = "Revisao";

        /// <summary>Data de entrada que a lateral grava na linha.</summary>
        public const string DataEntradaTrocada = "2026-11-27";

        /// <summary>Consulta: status e saida da ordem (ordem aberta = saida nula).</summary>
        public const string SqlOrdemAberta = "SELECT COUNT(*) FROM manutencao WHERE id_manutencao = @m AND data_saida IS NULL";

        /// <summary>Consulta: quilometragem do veiculo.</summary>
        public const string SqlKmDoVeiculo = "SELECT km_atual FROM veiculo WHERE id_veiculo = @v";

        /// <summary>Consulta: data de entrada da ordem.</summary>
        public const string SqlDataEntradaDaOrdem = "UPDATE manutencao SET data_entrada = '2026-11-27' WHERE id_manutencao = @m";

        /// <summary>Quilometragem inicial do veiculo do cenario.</summary>
        public const int KmInicial = 30000;

        /// <summary>Quilometragem de saida valida do cenario.</summary>
        public const int KmSaida = 30100;

        /// <summary>Data de entrada original da ordem (anterior a saida).</summary>
        public const string DataEntrada = "2026-11-20";

        /// <summary>Data de saida enviada pelo encerramento (depois da entrada original, antes da entrada trocada pela lateral).</summary>
        public const string DataSaida = "2026-11-25";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>O periodo que quebra no banco vira 400 de campo com a mensagem do periodo, a ordem continua aberta e o log registra.</summary>
        [FatoPostgres]
        public async Task PeriodoQueQuebraNoBanco_DaRecusaDeCampo400ComAMensagemDoPeriodo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenGestor = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);

            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9100), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            await cenario.ExecutarSqlAsync("UPDATE veiculo SET km_atual = @k WHERE id_veiculo = @v", new NpgsqlParameter("k", KmInicial), new NpgsqlParameter("v", idVeiculo));

            using HttpResponseMessage aberta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, "/api/manutencoes", tokenGestor, new
            {
                idVeiculo = idVeiculo,
                tipo = "CORRETIVA",
                oficina = "Oficina Central",
                descricao = "Revisao",
                dataEntrada = DataEntrada
            });
            Assert.Equal(HttpStatusCode.Created, aberta.StatusCode);
            int idOrdem = (await ClienteHttp.LerJsonAsync(aberta)).GetProperty("idManutencao").GetInt32();

            await using TravaLateral lateral = await TravaLateral.AdquirirAsync(cenario, SqlDataEntradaDaOrdem, new NpgsqlParameter("m", idOrdem));

            long logAntes = cenario.Fabrica.Log.ContarErrosComTexto(ConstantsMessage.ErroEncerrarManutencao);

            Task<HttpResponseMessage> encerramento = ClienteHttp.EnviarAsync(http, HttpMethod.Patch, "/api/manutencoes/" + idOrdem + "/encerrar", tokenGestor, new
            {
                kmAtual = KmSaida,
                dataSaida = DataSaida,
                custo = 10m
            });

            bool bloqueado = await TravaLateral.EsperarBloqueioAsync(cenario);
            Assert.True(bloqueado, "O encerramento nao ficou bloqueado no UPDATE da ordem enquanto a lateral trocava a entrada.");

            await lateral.LiberarAsync();

            using HttpResponseMessage resposta = await encerramento;

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(ConstantsMessage.ErroManutencaoDataSaidaAnterior, await AuxiliaresVenda.DetalheDoProblemaAsync(resposta));
            Assert.True(cenario.Fabrica.Log.ContarErrosComTexto(ConstantsMessage.ErroEncerrarManutencao) > logAntes);
            Assert.Equal(1L, await AuxiliaresVenda.ContarAsync(cenario, SqlOrdemAberta, new NpgsqlParameter("m", idOrdem)));
            Assert.Equal((long)KmInicial, await AuxiliaresVenda.ContarAsync(cenario, "SELECT km_atual FROM veiculo WHERE id_veiculo = @v AND km_atual = @k", new NpgsqlParameter("v", idVeiculo), new NpgsqlParameter("k", KmInicial)));

            // G3: o log do erro do banco nao pode trazer os valores da linha (placa, oficina, descricao, datas).
            string textoDosErros = string.Join("\n", cenario.Fabrica.Log.Snapshot()
                .Where(registro => registro.Nivel >= LogLevel.Error)
                .Select(registro => registro.Mensagem + "\n" + (registro.Excecao?.ToString() ?? string.Empty)));

            Assert.Contains(ConstantsMessage.ErroEncerrarManutencao, textoDosErros);
            Assert.DoesNotContain(PlacaDoCheck, textoDosErros);
            Assert.DoesNotContain(OficinaDoCheck, textoDosErros);
            Assert.DoesNotContain(DescricaoDoCheck, textoDosErros);
            Assert.DoesNotContain(DataEntradaTrocada, textoDosErros);
        }
    }
}
