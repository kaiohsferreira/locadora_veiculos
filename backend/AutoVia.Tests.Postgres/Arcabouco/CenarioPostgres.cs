using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Services;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Um cenario de teste: um banco de teste proprio (copiado do modelo migrado), um servidor da API ligado a ele e
    /// acesso ao banco por SQL puro (sem o filtro de locadora do EF, para a suite conferir o estado real).
    /// Dispose derruba o servidor e apaga o banco (FORCE). Nenhum teste compartilha banco com outro.
    /// </summary>
    public sealed class CenarioPostgres : IAsyncDisposable
    {
        private readonly string _conexao;

        private CenarioPostgres(string nomeBanco, FabricaAutoVia fabrica, string conexao)
        {
            NomeBanco = nomeBanco;
            Fabrica = fabrica;
            _conexao = conexao;
        }

        /// <summary>Nome do banco de teste deste cenario (prefixo autovia_t_).</summary>
        public string NomeBanco { get; }

        /// <summary>Servidor da API ligado a este banco.</summary>
        public FabricaAutoVia Fabrica { get; }

        /// <summary>Relogio do cenario (o mesmo que a API usa).</summary>
        public RelogioAvancavel Relogio => Fabrica.Relogio;

        /// <summary>Cria o banco do cenario a partir do modelo migrado e sobe o servidor ligado a ele.</summary>
        public static async Task<CenarioPostgres> CriarAsync(DateTime agora, bool provedorPixDeMentira = false, bool identificadorUnicoPorChamada = false, bool cadastroLocadoraHabilitado = false)
        {
            string modelo = await BancosPostgres.GarantirModeloAsync();
            string banco = await BancosPostgres.CriarBancoDeTesteAsync(modelo);
            string conexao = ConfiguracaoPostgres.MontarConexaoDoBanco(banco);

            FabricaAutoVia fabrica = new FabricaAutoVia(banco, agora, provedorPixDeMentira, identificadorUnicoPorChamada, cadastroLocadoraHabilitado);

            return new CenarioPostgres(banco, fabrica, conexao);
        }

        /// <summary>Contexto do EF sobre o banco deste cenario, sem escopo de locadora (para semear e conferir por entidade).</summary>
        public AutoViaDbContext CriarContextoSemEscopo()
        {
            return new AutoViaDbContext(BancosPostgres.CriarOpcoes(_conexao), new ContextoEmpresa(new LogService(NullLogger<LogService>.Instance)));
        }

        /// <summary>Contexto do EF com a locadora informada definida (escopo ligado), para provar a consulta por locadora no repositorio.</summary>
        public AutoViaDbContext CriarContextoDaLocadora(int idEmpresa)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new LogService(NullLogger<LogService>.Instance));
            contexto.Definir(idEmpresa, 1, CargoFuncionario.VENDEDOR, false);

            return new AutoViaDbContext(BancosPostgres.CriarOpcoes(_conexao), contexto);
        }

        /// <summary>Executa um comando SQL puro no banco do cenario e devolve o numero de linhas afetadas.</summary>
        public async Task<int> ExecutarSqlAsync(string sql, params NpgsqlParameter[] parametros)
        {
            await using NpgsqlConnection conexao = new NpgsqlConnection(_conexao);
            await conexao.OpenAsync();
            await ConfiguracaoPostgres.ConfirmarServidorLocalAsync(conexao);

            await using NpgsqlCommand comando = new NpgsqlCommand(sql, conexao);
            comando.Parameters.AddRange(parametros);

            return await comando.ExecuteNonQueryAsync();
        }

        /// <summary>Le UM valor escalar por SQL puro (sem o filtro de locadora do EF).</summary>
        public async Task<T?> ConsultarEscalarAsync<T>(string sql, params NpgsqlParameter[] parametros)
        {
            await using NpgsqlConnection conexao = new NpgsqlConnection(_conexao);
            await conexao.OpenAsync();
            await ConfiguracaoPostgres.ConfirmarServidorLocalAsync(conexao);

            await using NpgsqlCommand comando = new NpgsqlCommand(sql, conexao);
            comando.Parameters.AddRange(parametros);

            object? valor = await comando.ExecuteScalarAsync();

            if (valor == null || valor == DBNull.Value)
            {
                return default;
            }

            return (T)Convert.ChangeType(valor, typeof(T));
        }

        /// <summary>Abre uma conexao SQL pura ao banco deste cenario (validada como local). Quem chama fecha.</summary>
        public async Task<NpgsqlConnection> AbrirConexaoAsync()
        {
            NpgsqlConnection conexao = new NpgsqlConnection(_conexao);
            await conexao.OpenAsync();
            await ConfiguracaoPostgres.ConfirmarServidorLocalAsync(conexao);

            return conexao;
        }

        /// <summary>Destroi o servidor e apaga o banco de teste.</summary>
        public async ValueTask DisposeAsync()
        {
            Fabrica.Dispose();
            await BancosPostgres.ApagarBancoDeTesteAsync(NomeBanco);
        }
    }
}
