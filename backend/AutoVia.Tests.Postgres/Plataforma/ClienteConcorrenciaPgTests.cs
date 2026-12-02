using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using System.Collections.Concurrent;
using System.Data.Common;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Bloqueio e desbloqueio do cliente sob concorrencia, no PostgreSQL real (SetAtivoAsync, transacao RepeatableRead e nova
    /// tentativa limitada na falha de serializacao 40001). Prova (i), deterministica: uma mudanca confirmada por OUTRO contexto
    /// entre a leitura e a gravacao (um interceptor de comando dispara a mudanca exatamente antes do primeiro UPDATE). Prova
    /// (ii), de carga: trocas paralelas no mesmo cliente; so pode vazar a falha de tentativas esgotadas, e a versao lida ao longo
    /// do tempo nunca diminui. A prova (ii) NAO prova ordem exata de cada troca nem contagem exata de confirmacoes: prova o
    /// sentido (monotonia e ausencia de excecao inesperada) e registra quantas tentativas se esgotaram.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ClienteConcorrenciaPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const string SqlZerarCliente = "UPDATE cliente SET ativo = TRUE, versao_sessao = 0 WHERE id_cliente = @id";
        private const string SqlVersaoCliente = "SELECT versao_sessao FROM cliente WHERE id_cliente = @id";
        private const string SqlAtivoCliente = "SELECT ativo FROM cliente WHERE id_cliente = @id";
        private const string SqlDuasTrocasDeOutroContexto = "UPDATE cliente SET ativo = FALSE, versao_sessao = versao_sessao + 1 WHERE id_cliente = @id; UPDATE cliente SET ativo = TRUE, versao_sessao = versao_sessao + 1 WHERE id_cliente = @id;";
        private const string TextoUpdateCliente = "UPDATE cliente";
        private const string NomeParametroId = "id";
        private const int TarefasParalelas = 6;
        private const int TrocasPorTarefa = 15;
        private const int EsperaDoLeitorMs = 5;

        /// <summary>Interceptor: antes do primeiro UPDATE de cliente, roda uma mudanca confirmada por outra conexao (outro contexto).</summary>
        private sealed class MudancaDeOutroContextoAntesDaGravacao : DbCommandInterceptor
        {
            private readonly Func<Task> _mudanca;
            private int _disparou;

            public MudancaDeOutroContextoAntesDaGravacao(Func<Task> mudanca)
            {
                _mudanca = mudanca;
            }

            /// <summary>Quantas vezes a mudanca de outro contexto foi disparada (esperado: uma).</summary>
            public bool Disparou => Volatile.Read(ref _disparou) == 1;

            public override async ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(DbCommand command, CommandEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
            {
                await DispararSeForUpdateDeClienteAsync(command);

                return result;
            }

            public override async ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
            {
                await DispararSeForUpdateDeClienteAsync(command);

                return result;
            }

            public override async ValueTask<InterceptionResult<object>> ScalarExecutingAsync(DbCommand command, CommandEventData eventData, InterceptionResult<object> result, CancellationToken cancellationToken = default)
            {
                await DispararSeForUpdateDeClienteAsync(command);

                return result;
            }

            private async Task DispararSeForUpdateDeClienteAsync(DbCommand command)
            {
                if (command.CommandText.Contains(TextoUpdateCliente, StringComparison.Ordinal) && Interlocked.Exchange(ref _disparou, 1) == 0)
                {
                    await _mudanca();
                }
            }
        }

        private static DbContextOptions<AutoViaDbContext> CriarOpcoes(string conexao, DbCommandInterceptor? interceptor)
        {
            DbContextOptionsBuilder<AutoViaDbContext> construtor = new DbContextOptionsBuilder<AutoViaDbContext>()
                .UseNpgsql(conexao, npgsql => npgsql.MigrationsAssembly(BancosPostgres.AssemblyDeMigrations));

            if (interceptor != null)
            {
                construtor.AddInterceptors(interceptor);
            }

            return construtor.Options;
        }

        private static ClienteRepository CriarRepositorio(AutoViaDbContext db)
        {
            return new ClienteRepository(db, new LogService(NullLogger<LogService>.Instance));
        }

        private static async Task<string> ConexaoDoCenarioAsync(CenarioPostgres cenario)
        {
            await using NpgsqlConnection conexao = await cenario.AbrirConexaoAsync();

            return conexao.ConnectionString;
        }

        private static async Task<int> VersaoAsync(CenarioPostgres cenario, int idCliente)
        {
            int? versao = await cenario.ConsultarEscalarAsync<int>(SqlVersaoCliente, new NpgsqlParameter(NomeParametroId, idCliente));

            return versao ?? -1;
        }

        private static async Task<bool> AtivoAsync(CenarioPostgres cenario, int idCliente)
        {
            bool? ativo = await cenario.ConsultarEscalarAsync<bool>(SqlAtivoCliente, new NpgsqlParameter(NomeParametroId, idCliente));

            return ativo ?? false;
        }

        /// <summary>Uma troca confirmada por outro contexto entre a leitura e a gravacao: a versao final e maior que todas as anteriores e o estado e o da ultima gravacao.</summary>
        [FatoPostgres]
        public async Task MudancaConfirmadaEntreLeituraEGravacao_VersaoFinalMaiorQueTodas()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            int idAlvo = mundo.IdClienteA1;
            await cenario.ExecutarSqlAsync(SqlZerarCliente, new NpgsqlParameter(NomeParametroId, idAlvo));
            string conexao = await ConexaoDoCenarioAsync(cenario);

            // Outro contexto: duas trocas confirmadas (bloqueia e desbloqueia), versao 0 -> 2, estado final ativo.
            MudancaDeOutroContextoAntesDaGravacao interceptor = new MudancaDeOutroContextoAntesDaGravacao(async () =>
            {
                await using NpgsqlConnection outra = new NpgsqlConnection(conexao);
                await outra.OpenAsync();
                await using NpgsqlCommand comando = new NpgsqlCommand(SqlDuasTrocasDeOutroContexto, outra);
                comando.Parameters.AddWithValue(NomeParametroId, idAlvo);
                await comando.ExecuteNonQueryAsync();
            });

            await using AutoViaDbContext db = new AutoViaDbContext(CriarOpcoes(conexao, interceptor), new ContextoEmpresa(new LogService(NullLogger<LogService>.Instance)));
            ClienteRepository repositorio = CriarRepositorio(db);

            // Este contexto le (ativo, versao 0) e quer bloquear: a gravacao colide com a troca de fora.
            bool gravou = await repositorio.SetAtivoAsync(idAlvo, false);

            Assert.True(gravou);
            Assert.True(interceptor.Disparou, "A mudanca de outro contexto precisa ter acontecido entre a leitura e a gravacao.");
            Assert.Equal(3, await VersaoAsync(cenario, idAlvo));
            Assert.False(await AtivoAsync(cenario, idAlvo));
        }

        /// <summary>Trocas paralelas no mesmo cliente: nenhuma excecao alem da de tentativas esgotadas, e a versao lida ao longo do tempo nunca diminui.</summary>
        [FatoPostgres]
        public async Task TrocasParalelas_VersaoNuncaDiminui_SoFalhaDeTentativasEsgotadasVaza()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            int idAlvo = mundo.IdClienteA1;
            await cenario.ExecutarSqlAsync(SqlZerarCliente, new NpgsqlParameter(NomeParametroId, idAlvo));
            string conexao = await ConexaoDoCenarioAsync(cenario);

            ConcurrentQueue<int> versoesLidas = new ConcurrentQueue<int>();
            ConcurrentQueue<Exception> inesperadas = new ConcurrentQueue<Exception>();
            int esgotadas = 0;
            int concluidas = 0;
            using CancellationTokenSource fim = new CancellationTokenSource();

            Task leitor = Task.Run(async () =>
            {
                while (!fim.IsCancellationRequested)
                {
                    versoesLidas.Enqueue(await VersaoAsync(cenario, idAlvo));
                    await Task.Delay(EsperaDoLeitorMs);
                }
            });

            Task[] tarefas = new Task[TarefasParalelas];

            for (int t = 0; t < TarefasParalelas; t++)
            {
                int tarefa = t;
                tarefas[t] = Task.Run(async () =>
                {
                    await using AutoViaDbContext db = new AutoViaDbContext(CriarOpcoes(conexao, null), new ContextoEmpresa(new LogService(NullLogger<LogService>.Instance)));
                    ClienteRepository repositorio = CriarRepositorio(db);

                    for (int i = 0; i < TrocasPorTarefa; i++)
                    {
                        try
                        {
                            await repositorio.SetAtivoAsync(idAlvo, (i + tarefa) % 2 == 0);
                            Interlocked.Increment(ref concluidas);
                        }
                        catch (Exception ex) when (EhFalhaDeSerializacao(ex))
                        {
                            Interlocked.Increment(ref esgotadas);
                        }
                        catch (Exception ex)
                        {
                            inesperadas.Enqueue(ex);
                        }
                    }
                });
            }

            await Task.WhenAll(tarefas);
            fim.Cancel();
            await leitor;

            Assert.Empty(inesperadas);

            int anterior = int.MinValue;
            foreach (int versao in versoesLidas)
            {
                Assert.True(versao >= anterior, $"A versao lida diminuiu: {anterior} -> {versao}.");
                anterior = versao;
            }

            int final = await VersaoAsync(cenario, idAlvo);
            Assert.True(final >= anterior);
            Assert.True(final <= TarefasParalelas * TrocasPorTarefa);
            Assert.True(concluidas + esgotadas == TarefasParalelas * TrocasPorTarefa);
        }

        private static bool EhFalhaDeSerializacao(Exception ex)
        {
            for (Exception? atual = ex; atual != null; atual = atual.InnerException)
            {
                if (atual is PostgresException postgres && postgres.SqlState == AutoVia.Helpers.ConstantsValues.CodigoFalhaSerializacaoPostgres)
                {
                    return true;
                }
            }

            return false;
        }
    }
}
