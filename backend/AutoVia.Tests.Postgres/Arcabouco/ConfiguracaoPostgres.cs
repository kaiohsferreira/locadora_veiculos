using System.Net;
using Npgsql;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Configuracao e TRAVAS de seguranca da suite em PostgreSQL. Esta classe e o unico ponto que decide se uma conexao
    /// pode ser usada para criar, migrar ou apagar banco. Regras: host so 127.0.0.1, localhost ou ::1; nome de banco de
    /// teste so com o prefixo autovia_t_ ou autovia_modelo_; depois de conectar, inet_server_addr() tem de ser loopback.
    /// A suite nunca le ConnectionStrings__AutoViaConnection nem appsettings.
    /// </summary>
    public static class ConfiguracaoPostgres
    {
        /// <summary>Nome da unica variavel de ambiente que a suite le. Ausente = testes ignorados.</summary>
        public const string NomeVariavelConexao = "AUTOVIA_TESTE_PG_CONEXAO";

        /// <summary>Prefixo obrigatorio do banco criado para cada teste.</summary>
        public const string PrefixoBancoTeste = "autovia_t_";

        /// <summary>Prefixo obrigatorio do banco modelo (migrado uma vez por execucao).</summary>
        public const string PrefixoBancoModelo = "autovia_modelo_";

        /// <summary>Banco de manutencao do servidor, usado so para CREATE e DROP DATABASE.</summary>
        public const string BancoDeManutencao = "postgres";

        /// <summary>Host IPv4 de loopback aceito.</summary>
        public const string HostLoopbackIpv4 = "127.0.0.1";

        /// <summary>Nome de host de loopback aceito.</summary>
        public const string HostLoopbackNome = "localhost";

        /// <summary>Host IPv6 de loopback aceito.</summary>
        public const string HostLoopbackIpv6 = "::1";

        /// <summary>Mensagem do motivo de ignorar os testes quando a variavel nao existe.</summary>
        public const string MotivoIgnorado = "Suite em PostgreSQL: defina AUTOVIA_TESTE_PG_CONEXAO com a conexao do banco descartavel local (127.0.0.1).";

        /// <summary>Mensagem de trava: host fora de loopback.</summary>
        public const string ErroHostNaoLocal = "Trava da suite: o host da conexao nao e loopback (127.0.0.1, localhost ou ::1). Suite abortada.";

        /// <summary>Mensagem de trava: nome de banco sem o prefixo de teste.</summary>
        public const string ErroNomeBancoNaoPermitido = "Trava da suite: nome de banco sem o prefixo autovia_t_ ou autovia_modelo_. Suite abortada.";

        /// <summary>Mensagem de trava: o servidor respondeu com endereco que nao e loopback.</summary>
        public const string ErroServidorNaoLocal = "Trava da suite: inet_server_addr() nao e loopback. Suite abortada.";

        /// <summary>Mensagem de trava: a conexao nao informou o endereco do servidor.</summary>
        public const string ErroServidorSemEndereco = "Trava da suite: inet_server_addr() veio vazio (conexao fora de TCP). Suite abortada.";

        /// <summary>Mensagem de trava: a conexao do ambiente nao tem host.</summary>
        public const string ErroConexaoSemHost = "Trava da suite: a conexao informada nao tem host.";

        /// <summary>Mensagem de trava: caracteres fora de letras minusculas, digitos e underline no nome do banco.</summary>
        public const string ErroNomeBancoCaracteres = "Trava da suite: nome de banco com caracteres fora de [a-z0-9_].";

        /// <summary>Consulta do endereco do servidor, so leitura.</summary>
        public const string ConsultaEnderecoServidor = "SELECT inet_server_addr()";

        /// <summary>Le a variavel de ambiente da conexao de teste, sem validar.</summary>
        public static string? ObterConexaoBruta()
        {
            return Environment.GetEnvironmentVariable(NomeVariavelConexao);
        }

        /// <summary>Verdadeiro quando o host e loopback permitido.</summary>
        public static bool HostEhLocal(string? host)
        {
            if (string.IsNullOrWhiteSpace(host))
            {
                return false;
            }

            return host.Equals(HostLoopbackIpv4, StringComparison.OrdinalIgnoreCase)
                || host.Equals(HostLoopbackNome, StringComparison.OrdinalIgnoreCase)
                || host.Equals(HostLoopbackIpv6, StringComparison.OrdinalIgnoreCase);
        }

        /// <summary>Verdadeiro quando o nome do banco e de teste ou modelo, com caracteres seguros.</summary>
        public static bool NomeBancoEhPermitido(string? nome)
        {
            if (string.IsNullOrWhiteSpace(nome))
            {
                return false;
            }

            bool prefixoValido = nome.StartsWith(PrefixoBancoTeste, StringComparison.Ordinal)
                || nome.StartsWith(PrefixoBancoModelo, StringComparison.Ordinal);

            return prefixoValido && NomeTemSoCaracteresSeguros(nome);
        }

        /// <summary>Confere que o nome tem so minusculas, digitos e underline (nada que quebre o SQL montado).</summary>
        public static bool NomeTemSoCaracteresSeguros(string nome)
        {
            foreach (char caractere in nome)
            {
                bool minuscula = caractere >= 'a' && caractere <= 'z';
                bool digito = caractere >= '0' && caractere <= '9';
                bool underline = caractere == '_';

                if (!minuscula && !digito && !underline)
                {
                    return false;
                }
            }

            return true;
        }

        /// <summary>Lanca se o nome de banco nao for permitido. Usado antes de CREATE e DROP.</summary>
        public static void ExigirNomeBancoPermitido(string? nome)
        {
            if (!NomeBancoEhPermitido(nome))
            {
                throw new InvalidOperationException(ErroNomeBancoNaoPermitido);
            }
        }

        /// <summary>Monta o construtor da conexao a partir da variavel de ambiente, ja validado para ser local.</summary>
        public static NpgsqlConnectionStringBuilder ConexaoBaseLocal()
        {
            string? bruta = ObterConexaoBruta();

            if (string.IsNullOrWhiteSpace(bruta))
            {
                throw new InvalidOperationException(MotivoIgnorado);
            }

            NpgsqlConnectionStringBuilder construtor = new NpgsqlConnectionStringBuilder(bruta);

            if (string.IsNullOrWhiteSpace(construtor.Host))
            {
                throw new InvalidOperationException(ErroConexaoSemHost);
            }

            if (!HostEhLocal(construtor.Host))
            {
                throw new InvalidOperationException(ErroHostNaoLocal);
            }

            construtor.Pooling = false;

            return construtor;
        }

        /// <summary>Monta a conexao de um banco de teste ou modelo, com as travas de nome e host aplicadas.</summary>
        public static string MontarConexaoDoBanco(string nomeBanco)
        {
            ExigirNomeBancoPermitido(nomeBanco);

            NpgsqlConnectionStringBuilder construtor = ConexaoBaseLocal();
            construtor.Database = nomeBanco;

            return construtor.ConnectionString;
        }

        /// <summary>Conexao ao banco de manutencao (postgres), usada so para CREATE e DROP.</summary>
        public static string MontarConexaoDeManutencao()
        {
            NpgsqlConnectionStringBuilder construtor = ConexaoBaseLocal();
            construtor.Database = BancoDeManutencao;

            return construtor.ConnectionString;
        }

        /// <summary>
        /// Confere, depois de conectar, que o servidor que respondeu e loopback. Lanca se nao for.
        /// </summary>
        public static async Task ConfirmarServidorLocalAsync(NpgsqlConnection conexao)
        {
            await using NpgsqlCommand comando = new NpgsqlCommand(ConsultaEnderecoServidor, conexao);
            object? valor = await comando.ExecuteScalarAsync();

            if (valor == null || valor == DBNull.Value)
            {
                throw new InvalidOperationException(ErroServidorSemEndereco);
            }

            IPAddress endereco = IPAddress.Parse(valor.ToString()!);

            if (!IPAddress.IsLoopback(endereco))
            {
                throw new InvalidOperationException(ErroServidorNaoLocal);
            }
        }
    }
}
