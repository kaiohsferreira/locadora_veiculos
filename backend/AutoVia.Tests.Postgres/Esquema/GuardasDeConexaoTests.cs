using AutoVia.Tests.Postgres.Arcabouco;
using Npgsql;
using Xunit;

namespace AutoVia.Tests.Postgres.Esquema
{
    /// <summary>
    /// Guardas de seguranca da suite: a conexao da variavel de ambiente e local, e as travas recusam o que nao e
    /// banco descartavel. Os testes sem banco (Fact) rodam sempre; o que toca o servidor usa FatoPostgres.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class GuardasDeConexaoTests
    {
        /// <summary>Host de teste que NAO e loopback: a trava tem de recusar.</summary>
        public const string HostRemotoDeExemplo = "10.20.30.40";

        /// <summary>Nome de host publico de exemplo (como o do Railway): a trava tem de recusar.</summary>
        public const string HostPublicoDeExemplo = "banco.exemplo.com.br";

        /// <summary>Nome de banco de producao de exemplo: sem o prefixo de teste, a trava tem de recusar.</summary>
        public const string BancoDeProducaoDeExemplo = "autovia";

        /// <summary>Nome do banco de manutencao do servidor: nao e banco de teste, a trava tem de recusar.</summary>
        public const string BancoPostgresDeExemplo = "postgres";

        /// <summary>Nome com prefixo de teste mas com caracteres perigosos para o SQL montado: a trava tem de recusar.</summary>
        public const string NomeComInjecaoDeExemplo = "autovia_t_x\"; DROP DATABASE postgres; --";

        /// <summary>Nome de teste valido de exemplo: a trava tem de aceitar.</summary>
        public const string NomeDeTesteValidoDeExemplo = "autovia_t_0123abcd";

        /// <summary>Nome de modelo valido de exemplo: a trava tem de aceitar.</summary>
        public const string NomeDeModeloValidoDeExemplo = "autovia_modelo_0123456789abcdef0123456789abcdef";

        /// <summary>A conexao do ambiente e local e o servidor responde a partir de loopback.</summary>
        [FatoPostgres]
        public async Task ConexaoEhLocal()
        {
            NpgsqlConnectionStringBuilder construtor = ConfiguracaoPostgres.ConexaoBaseLocal();

            Assert.True(ConfiguracaoPostgres.HostEhLocal(construtor.Host));

            await using NpgsqlConnection conexao = new NpgsqlConnection(ConfiguracaoPostgres.MontarConexaoDeManutencao());
            await conexao.OpenAsync();

            await ConfiguracaoPostgres.ConfirmarServidorLocalAsync(conexao);
        }

        /// <summary>As travas recusam host remoto, banco sem prefixo e nomes com caracteres perigosos; aceitam os validos.</summary>
        [Fact]
        public void TravasRecusamHostEBancoFora_DoPadrao()
        {
            Assert.True(ConfiguracaoPostgres.HostEhLocal("127.0.0.1"));
            Assert.True(ConfiguracaoPostgres.HostEhLocal("localhost"));
            Assert.True(ConfiguracaoPostgres.HostEhLocal("::1"));

            Assert.False(ConfiguracaoPostgres.HostEhLocal(HostRemotoDeExemplo));
            Assert.False(ConfiguracaoPostgres.HostEhLocal(HostPublicoDeExemplo));
            Assert.False(ConfiguracaoPostgres.HostEhLocal(string.Empty));
            Assert.False(ConfiguracaoPostgres.HostEhLocal(null));

            Assert.True(ConfiguracaoPostgres.NomeBancoEhPermitido(NomeDeTesteValidoDeExemplo));
            Assert.True(ConfiguracaoPostgres.NomeBancoEhPermitido(NomeDeModeloValidoDeExemplo));

            Assert.False(ConfiguracaoPostgres.NomeBancoEhPermitido(BancoDeProducaoDeExemplo));
            Assert.False(ConfiguracaoPostgres.NomeBancoEhPermitido(BancoPostgresDeExemplo));
            Assert.False(ConfiguracaoPostgres.NomeBancoEhPermitido(NomeComInjecaoDeExemplo));
            Assert.False(ConfiguracaoPostgres.NomeBancoEhPermitido(string.Empty));
            Assert.False(ConfiguracaoPostgres.NomeBancoEhPermitido(null));
        }

        /// <summary>Exigir nome nao permitido lanca antes de qualquer comando ao servidor.</summary>
        [Fact]
        public void ExigirNomeBancoLancaParaNomeFora()
        {
            Assert.Throws<InvalidOperationException>(() => ConfiguracaoPostgres.ExigirNomeBancoPermitido(BancoDeProducaoDeExemplo));
            Assert.Throws<InvalidOperationException>(() => ConfiguracaoPostgres.ExigirNomeBancoPermitido(NomeComInjecaoDeExemplo));
        }
    }
}
