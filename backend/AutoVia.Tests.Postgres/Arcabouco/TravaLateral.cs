using Npgsql;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Trava lateral: uma transacao A PARTE (outra conexao) faz SELECT ... FOR UPDATE numa linha e a segura ate ser
    /// liberada. Serve para provar que a requisicao da API ESPERA a trava (fica bloqueada no PostgreSQL) e so depois
    /// segue. Liberar faz COMMIT (a transacao lateral nao grava nada).
    /// </summary>
    public sealed class TravaLateral : IAsyncDisposable
    {
        private readonly NpgsqlConnection _conexao;
        private readonly NpgsqlTransaction _transacao;
        private bool _liberada;

        private TravaLateral(NpgsqlConnection conexao, NpgsqlTransaction transacao)
        {
            _conexao = conexao;
            _transacao = transacao;
        }

        /// <summary>Abre a transacao lateral e segura a linha informada com FOR UPDATE.</summary>
        public static async Task<TravaLateral> AdquirirAsync(CenarioPostgres cenario, string sqlSelecaoParaTravar, params NpgsqlParameter[] parametros)
        {
            NpgsqlConnection conexao = await cenario.AbrirConexaoAsync();
            NpgsqlTransaction transacao = await conexao.BeginTransactionAsync();

            await using NpgsqlCommand comando = new NpgsqlCommand(sqlSelecaoParaTravar, conexao, transacao);
            comando.Parameters.AddRange(parametros);
            await comando.ExecuteScalarAsync();

            return new TravaLateral(conexao, transacao);
        }

        /// <summary>Quantas sessoes do banco estao esperando trava (Lock) agora.</summary>
        public const string SqlSessoesEsperandoTrava = "SELECT COUNT(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'";

        /// <summary>Tempo maximo para uma requisicao aparecer bloqueada no servidor.</summary>
        public const int TempoMaximoDeEsperaMs = 15000;

        /// <summary>Intervalo entre as conferencias do bloqueio.</summary>
        public const int IntervaloDeConferenciaMs = 50;

        /// <summary>Confere, em intervalos curtos, se alguma sessao esta esperando trava, por no maximo o tempo informado.</summary>
        public static async Task<bool> EsperarBloqueioAsync(CenarioPostgres cenario)
        {
            System.Diagnostics.Stopwatch cronometro = System.Diagnostics.Stopwatch.StartNew();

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

        /// <summary>Libera a trava (COMMIT da transacao lateral). Pode ser chamado uma vez.</summary>
        public async Task LiberarAsync()
        {
            if (_liberada)
            {
                return;
            }

            await _transacao.CommitAsync();
            _liberada = true;
        }

        /// <summary>Solta a trava se ainda estiver presa e fecha a conexao lateral.</summary>
        public async ValueTask DisposeAsync()
        {
            if (!_liberada)
            {
                await _transacao.RollbackAsync();
            }

            await _transacao.DisposeAsync();
            await _conexao.DisposeAsync();
        }
    }
}
