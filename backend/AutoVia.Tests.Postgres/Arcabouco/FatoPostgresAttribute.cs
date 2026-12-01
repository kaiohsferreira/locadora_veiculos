using Xunit;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Teste que so roda com PostgreSQL real. Sem a variavel AUTOVIA_TESTE_PG_CONEXAO, o teste fica IGNORADO (Skip),
    /// e a suite normal continua verde sem banco. Com a variavel, o teste roda de verdade e falha se as travas recusarem.
    /// </summary>
    public sealed class FatoPostgresAttribute : FactAttribute
    {
        /// <summary>Marca o teste como ignorado quando a conexao de teste nao foi informada.</summary>
        public FatoPostgresAttribute()
        {
            if (string.IsNullOrWhiteSpace(ConfiguracaoPostgres.ObterConexaoBruta()))
            {
                Skip = ConfiguracaoPostgres.MotivoIgnorado;
            }
        }
    }
}
