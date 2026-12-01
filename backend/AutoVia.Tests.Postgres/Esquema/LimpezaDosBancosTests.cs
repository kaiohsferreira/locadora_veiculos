using AutoVia.Tests.Postgres.Arcabouco;
using Xunit;

namespace AutoVia.Tests.Postgres.Esquema
{
    /// <summary>
    /// Limpeza dos bancos da execucao (H1). A parte pura (sem banco) prova que uma falha num DROP nao impede os outros
    /// e e relancada no fim. A parte com banco prova que um modelo criado antes de uma falha (migracao) e apagado pela
    /// limpeza do fim, e que nao sobra banco com o nome dele.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class LimpezaDosBancosTests
    {
        /// <summary>Quantidade de nomes que a limpeza pura deve tentar (um deles falha).</summary>
        public const int NomesNaLimpezaPura = 3;

        /// <summary>Nome do banco que falha na limpeza pura (o do meio).</summary>
        public const string NomeQueFalha = "autovia_t_limpeza_b";

        /// <summary>Mensagem da falha controlada que a prova injeta depois de criar o modelo.</summary>
        public const string FalhaControlada = "falha controlada para a prova de limpeza";

        [Fact]
        public async Task LimparTodosTolerante_ErroEmUmBanco_NaoImpedeOsOutrosERelancaNoFim()
        {
            List<string> tentados = new List<string>();

            Task apagar(string nome)
            {
                tentados.Add(nome);

                if (nome == NomeQueFalha)
                {
                    throw new InvalidOperationException(FalhaControlada);
                }

                return Task.CompletedTask;
            }

            AggregateException erro = await Assert.ThrowsAsync<AggregateException>(() =>
                BancosPostgres.LimparTodosTolerante(new[] { "autovia_t_limpeza_a", NomeQueFalha, "autovia_t_limpeza_c" }, apagar));

            Assert.Equal(NomesNaLimpezaPura, tentados.Count);
            Assert.Contains("autovia_t_limpeza_c", tentados);
            Assert.Single(erro.InnerExceptions);
            Assert.Equal(FalhaControlada, erro.InnerExceptions[0].Message);
        }

        [FatoPostgres]
        public async Task ModeloCriadoAntesDaFalha_EAlcancadoPelaLimpezaDoFim()
        {
            await BancosPostgres.ApagarTudoDestaExecucaoAsync();

            string? nomeCriado = null;
            BancosPostgres.FalhaDepoisDeCriarModelo = nome =>
            {
                nomeCriado = nome;
                throw new InvalidOperationException(FalhaControlada);
            };

            try
            {
                InvalidOperationException erro = await Assert.ThrowsAsync<InvalidOperationException>(() => BancosPostgres.GarantirModeloAsync());
                Assert.Equal(FalhaControlada, erro.Message);
            }
            finally
            {
                BancosPostgres.FalhaDepoisDeCriarModelo = null;
            }

            Assert.NotNull(nomeCriado);
            List<string> nomesAntes = (await BancosPostgres.ListarBancosDaSuiteAsync()).Select(banco => banco.Nome).ToList();
            Assert.Contains(nomeCriado, nomesAntes);

            await BancosPostgres.ApagarTudoDestaExecucaoAsync();

            List<string> nomesDepois = (await BancosPostgres.ListarBancosDaSuiteAsync()).Select(banco => banco.Nome).ToList();
            Assert.DoesNotContain(nomeCriado, nomesDepois);
        }
    }
}
