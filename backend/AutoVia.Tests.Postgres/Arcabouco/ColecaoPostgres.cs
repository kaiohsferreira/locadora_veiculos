using Xunit;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Fixture da colecao unica da suite: ao fim da execucao (mesmo com falhas nos testes) apaga o modelo e os bancos de
    /// teste que ESTA execucao criou. Uma falha nessa limpeza aparece como falha da colecao, nao e engolida.
    /// </summary>
    public sealed class LimpezaDaExecucao : IAsyncLifetime
    {
        /// <summary>Nada a preparar: o modelo e criado sob demanda pelo primeiro teste.</summary>
        public Task InitializeAsync()
        {
            return Task.CompletedTask;
        }

        /// <summary>Apaga os bancos desta execucao; lanca se a limpeza nao completar.</summary>
        public async Task DisposeAsync()
        {
            await BancosPostgres.ApagarTudoDestaExecucaoAsync();
        }
    }

    /// <summary>Define a colecao unica das classes de banco (sem paralelismo, com a limpeza no fim).</summary>
    [CollectionDefinition(ColecaoPostgres.Nome)]
    public sealed class ColecaoPostgres : ICollectionFixture<LimpezaDaExecucao>
    {
        /// <summary>Nome da colecao usado pelo atributo Collection de cada classe de teste.</summary>
        public const string Nome = "PostgresCompartilhado";
    }
}
