using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using System.Collections.Concurrent;
using System.Globalization;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Ciclo de vida dos bancos da suite. Cada EXECUCAO tem um identificador (RunId: data e hora de inicio mais 8 letras
    /// aleatorias), usado no nome de todos os bancos que ela cria: autovia_modelo_{RunId} e autovia_t_{RunId}_{guid8}.
    /// Assim a limpeza sabe de quem e cada banco. Regras:
    /// - a execucao apaga, no fim (fixture de colecao do xUnit, que roda mesmo com falhas), o modelo e os bancos de teste
    ///   que ELA criou, pelo nome exato; qualquer falha nessa limpeza e lancada, nao engolida;
    /// - no inicio, so considera ORFAOS de outras execucoes com a data de inicio mais antiga que o limite (2 horas) e sem
    ///   conexao ativa; sao apagados. Os demais bancos de prefixo da suite (de outra execucao em andamento, como a do QA)
    ///   sao apenas AVISADOS na saida, nunca apagados;
    /// - todo DROP e CREATE passa por ConfiguracaoPostgres (loopback, prefixo, caracteres seguros).
    /// </summary>
    public static class BancosPostgres
    {
        /// <summary>Caminho relativo, a partir da pasta do backend, do script de dado que a suite executa tal como esta.</summary>
        public const string CaminhoScriptPix900 = "docs/sql/24_ConfigurarExpiracaoPix900.sql";

        /// <summary>Nome da pasta de migrations, usado pelo EF (igual ao de AddDbContextStartup da API).</summary>
        public const string AssemblyDeMigrations = "AutoVia.Infrastructure";

        /// <summary>Consulta do historico de migrations aplicadas.</summary>
        public const string ConsultaHistoricoMigrations = "SELECT COUNT(*) FROM \"__EFMigrationsHistory\"";

        /// <summary>Consulta dos bancos com prefixo da suite e o numero de conexoes ativas em cada um.</summary>
        public const string ConsultaBancosDaSuite = "SELECT d.datname, (SELECT COUNT(*) FROM pg_stat_activity a WHERE a.datname = d.datname) FROM pg_database d WHERE d.datname LIKE 'autovia\\_%' ORDER BY 1";

        /// <summary>Mensagem da excecao agregada quando a limpeza do fim nao consegue apagar algum banco.</summary>
        public const string MensagemFalhasNaLimpeza = "Limpeza dos bancos da suite incompleta: ha bancos que nao foram apagados; veja as excecoes internas.";

        /// <summary>Formato da data de inicio dentro do RunId e dos nomes.</summary>
        public const string FormatoDataDaExecucao = "yyyyMMddHHmmss";

        /// <summary>Idade a partir da qual um banco de outra execucao e considerado orfao (se nao houver conexao ativa).</summary>
        public static readonly TimeSpan IdadeDeOrfao = TimeSpan.FromHours(2);

        /// <summary>Identificador desta execucao: data e hora de inicio e 8 letras aleatorias.</summary>
        public static readonly string RunId = DateTime.Now.ToString(FormatoDataDaExecucao, CultureInfo.InvariantCulture) + "_" + Guid.NewGuid().ToString("N").Substring(0, 8);

        private static readonly SemaphoreSlim _trava = new SemaphoreSlim(1, 1);
        private static readonly ConcurrentDictionary<string, byte> _bancosDaExecucao = new ConcurrentDictionary<string, byte>();
        private static string? _nomeModelo;

        /// <summary>Nome do banco modelo desta execucao (null antes de GarantirModeloAsync).</summary>
        public static string? NomeModelo => _nomeModelo;

        /// <summary>
        /// Cria (uma vez por execucao) o banco modelo: antes, avisa e apaga so orfaos antigos de outras execucoes; depois
        /// CREATE DATABASE vazio, MigrateAsync com o contexto do EF e o script 24. Chamadas seguintes devolvem o mesmo nome.
        /// </summary>
        public static async Task<string> GarantirModeloAsync()
        {
            await _trava.WaitAsync();

            try
            {
                if (_nomeModelo != null)
                {
                    return _nomeModelo;
                }

                await LimparOrfaosDeOutrasExecucoesAsync();

                string nome = ConfiguracaoPostgres.PrefixoBancoModelo + RunId;
                ConfiguracaoPostgres.ExigirNomeBancoPermitido(nome);

                await CriarBancoAsync(nome, null);
                _bancosDaExecucao[nome] = 0;

                if (FalhaDepoisDeCriarModelo != null)
                {
                    await FalhaDepoisDeCriarModelo(nome);
                }

                string conexao = ConfiguracaoPostgres.MontarConexaoDoBanco(nome);

                DbContextOptions<AutoViaDbContext> opcoes = CriarOpcoes(conexao);

                await using (AutoViaDbContext contexto = new AutoViaDbContext(opcoes, new ContextoEmpresa(new LogService(NullLogger<LogService>.Instance))))
                {
                    await contexto.Database.MigrateAsync();
                }

                await ExecutarScriptAsync(conexao, LocalizarScript());

                _nomeModelo = nome;

                return nome;
            }
            finally
            {
                _trava.Release();
            }
        }

        /// <summary>Copia o modelo para um banco novo do teste (CREATE DATABASE ... TEMPLATE). Devolve o nome.</summary>
        public static async Task<string> CriarBancoDeTesteAsync(string nomeModelo)
        {
            ConfiguracaoPostgres.ExigirNomeBancoPermitido(nomeModelo);

            string nome = ConfiguracaoPostgres.PrefixoBancoTeste + RunId + "_" + Guid.NewGuid().ToString("N").Substring(0, 8);
            ConfiguracaoPostgres.ExigirNomeBancoPermitido(nome);

            await CriarBancoAsync(nome, nomeModelo);
            _bancosDaExecucao[nome] = 0;

            return nome;
        }

        /// <summary>Apaga um banco de teste (FORCE derruba conexoes abertas). So aceita nomes com o prefixo de teste.</summary>
        public static async Task ApagarBancoDeTesteAsync(string nome)
        {
            ConfiguracaoPostgres.ExigirNomeBancoPermitido(nome);

            if (!nome.StartsWith(ConfiguracaoPostgres.PrefixoBancoTeste, StringComparison.Ordinal))
            {
                throw new InvalidOperationException(ConfiguracaoPostgres.ErroNomeBancoNaoPermitido);
            }

            await DerrubarAsync(nome);
            _bancosDaExecucao.TryRemove(nome, out _);
        }

        /// <summary>
        /// Limpeza no fim da execucao (chamada pelo fixture de colecao): apaga os bancos de teste que ainda restarem desta
        /// execucao e o modelo. Qualquer falha e lancada: a suite nao pode terminar "limpa" se nao ficou limpa.
        /// </summary>
        public static async Task ApagarTudoDestaExecucaoAsync()
        {
            await LimparTodosTolerante(_bancosDaExecucao.Keys.ToArray(), ApagarUmDaExecucaoAsync);

            _nomeModelo = null;
        }

        /// <summary>
        /// Tenta apagar TODOS os nomes, mesmo que um falhe: cada falha e guardada e, no fim, todas sao relancadas juntas
        /// (AggregateException). Uma falha num banco nao deixa os outros para tras.
        /// </summary>
        public static async Task LimparTodosTolerante(IEnumerable<string> nomes, Func<string, Task> apagar)
        {
            List<Exception> falhas = new List<Exception>();

            foreach (string nome in nomes)
            {
                try
                {
                    await apagar(nome);
                }
                catch (Exception ex)
                {
                    falhas.Add(ex);
                }
            }

            if (falhas.Count > 0)
            {
                throw new AggregateException(MensagemFalhasNaLimpeza, falhas);
            }
        }

        /// <summary>Apaga um banco desta execucao (o modelo ou um de teste) e o tira da lista quando o DROP der certo.</summary>
        private static async Task ApagarUmDaExecucaoAsync(string nome)
        {
            if (nome.StartsWith(ConfiguracaoPostgres.PrefixoBancoModelo, StringComparison.Ordinal))
            {
                await DerrubarAsync(nome);
                _bancosDaExecucao.TryRemove(nome, out _);

                return;
            }

            await ApagarBancoDeTesteAsync(nome);
        }

        /// <summary>
        /// GANCHO DE TESTE: quando nao e nulo, roda logo depois de criar o banco modelo (antes da migracao). Serve so para a
        /// prova de falha controlada, que confere que a limpeza do fim alcanca um modelo criado antes da falha.
        /// </summary>
        public static Func<string, Task>? FalhaDepoisDeCriarModelo { get; set; }

        /// <summary>Opcoes do EF para um banco da suite, com o mesmo assembly de migrations da API.</summary>
        public static DbContextOptions<AutoViaDbContext> CriarOpcoes(string conexao)
        {
            return new DbContextOptionsBuilder<AutoViaDbContext>()
                .UseNpgsql(conexao, npgsql => npgsql.MigrationsAssembly(AssemblyDeMigrations))
                .Options;
        }

        /// <summary>Le um valor numerico por SQL puro num banco da suite (modelo ou de teste), com as travas de nome e servidor.</summary>
        public static async Task<long> ContarNoBancoAsync(string nomeBanco, string sql)
        {
            string conexao = ConfiguracaoPostgres.MontarConexaoDoBanco(nomeBanco);

            await using NpgsqlConnection conexaoSql = new NpgsqlConnection(conexao);
            await conexaoSql.OpenAsync();
            await ConfiguracaoPostgres.ConfirmarServidorLocalAsync(conexaoSql);

            await using NpgsqlCommand comando = new NpgsqlCommand(sql, conexaoSql);
            object? valor = await comando.ExecuteScalarAsync();

            return Convert.ToInt64(valor);
        }

        /// <summary>
        /// Orfaos: bancos com prefixo da suite que NAO sao desta execucao. Apaga os com data de inicio mais antiga que
        /// IdadeDeOrfao e sem conexao ativa; avisa na saida os demais (de outra execucao em andamento, ou sem data
        /// reconhecivel). Nunca apaga o que nao comprovou idade e ausencia de conexao.
        /// </summary>
        private static async Task LimparOrfaosDeOutrasExecucoesAsync()
        {
            List<(string Nome, long Conexoes)> bancos = await ListarBancosDaSuiteAsync();

            foreach ((string nome, long conexoes) in bancos)
            {
                if (nome.Contains(RunId, StringComparison.Ordinal))
                {
                    continue;
                }

                if (!ConfiguracaoPostgres.NomeBancoEhPermitido(nome))
                {
                    continue;
                }

                DateTime? inicio = DataDeInicioDoNome(nome);

                if (inicio == null)
                {
                    Console.WriteLine("AVISO SUITE: banco da suite sem data reconhecivel, nao apagado: " + nome);
                    continue;
                }

                bool antigo = DateTime.Now - inicio.Value > IdadeDeOrfao;

                if (antigo && conexoes == 0)
                {
                    Console.WriteLine("ORFAO APAGADO (outra execucao, mais de 2 h, sem conexao): " + nome);
                    await DerrubarAsync(nome);
                }
                else
                {
                    Console.WriteLine("AVISO SUITE: banco de outra execucao em andamento ou recente, nao apagado: " + nome + " (conexoes ativas: " + conexoes + ")");
                }
            }
        }

        /// <summary>Lista os bancos com prefixo da suite e o numero de conexoes ativas (conexao de manutencao, loopback).</summary>
        public static async Task<List<(string Nome, long Conexoes)>> ListarBancosDaSuiteAsync()
        {
            List<(string Nome, long Conexoes)> bancos = new List<(string Nome, long Conexoes)>();

            await using NpgsqlConnection conexao = new NpgsqlConnection(ConfiguracaoPostgres.MontarConexaoDeManutencao());
            await conexao.OpenAsync();
            await ConfiguracaoPostgres.ConfirmarServidorLocalAsync(conexao);

            await using NpgsqlCommand comando = new NpgsqlCommand(ConsultaBancosDaSuite, conexao);
            await using NpgsqlDataReader leitor = await comando.ExecuteReaderAsync();

            while (await leitor.ReadAsync())
            {
                bancos.Add((leitor.GetString(0), leitor.GetInt64(1)));
            }

            return bancos;
        }

        /// <summary>Data de inicio embutida no nome (RunId), ou nula quando o nome nao traz uma.</summary>
        public static DateTime? DataDeInicioDoNome(string nome)
        {
            string? depoisDoPrefixo = null;

            if (nome.StartsWith(ConfiguracaoPostgres.PrefixoBancoModelo, StringComparison.Ordinal))
            {
                depoisDoPrefixo = nome.Substring(ConfiguracaoPostgres.PrefixoBancoModelo.Length);
            }
            else if (nome.StartsWith(ConfiguracaoPostgres.PrefixoBancoTeste, StringComparison.Ordinal))
            {
                depoisDoPrefixo = nome.Substring(ConfiguracaoPostgres.PrefixoBancoTeste.Length);
            }

            if (depoisDoPrefixo == null || depoisDoPrefixo.Length < FormatoDataDaExecucao.Length)
            {
                return null;
            }

            bool reconhecido = DateTime.TryParseExact(
                depoisDoPrefixo.Substring(0, FormatoDataDaExecucao.Length),
                FormatoDataDaExecucao,
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out DateTime data);

            return reconhecido ? data : null;
        }

        /// <summary>Apaga um banco pelo nome exato, com FORCE. Lanca se falhar.</summary>
        private static async Task DerrubarAsync(string nome)
        {
            ConfiguracaoPostgres.ExigirNomeBancoPermitido(nome);

            await using NpgsqlConnection conexao = new NpgsqlConnection(ConfiguracaoPostgres.MontarConexaoDeManutencao());
            await conexao.OpenAsync();
            await ConfiguracaoPostgres.ConfirmarServidorLocalAsync(conexao);

            await using NpgsqlCommand comando = new NpgsqlCommand("DROP DATABASE IF EXISTS \"" + nome + "\" WITH (FORCE)", conexao);
            await comando.ExecuteNonQueryAsync();
        }

        private static async Task CriarBancoAsync(string nome, string? nomeModelo)
        {
            ConfiguracaoPostgres.ExigirNomeBancoPermitido(nome);

            if (nomeModelo != null)
            {
                ConfiguracaoPostgres.ExigirNomeBancoPermitido(nomeModelo);
            }

            await using NpgsqlConnection conexao = new NpgsqlConnection(ConfiguracaoPostgres.MontarConexaoDeManutencao());
            await conexao.OpenAsync();
            await ConfiguracaoPostgres.ConfirmarServidorLocalAsync(conexao);

            string comandoSql = nomeModelo == null
                ? $"CREATE DATABASE \"{nome}\""
                : $"CREATE DATABASE \"{nome}\" TEMPLATE \"{nomeModelo}\"";

            await using NpgsqlCommand comando = new NpgsqlCommand(comandoSql, conexao);
            await comando.ExecuteNonQueryAsync();
        }

        private static async Task ExecutarScriptAsync(string conexao, string caminhoScript)
        {
            string sql = await File.ReadAllTextAsync(caminhoScript);

            await using NpgsqlConnection conexaoSql = new NpgsqlConnection(conexao);
            await conexaoSql.OpenAsync();
            await ConfiguracaoPostgres.ConfirmarServidorLocalAsync(conexaoSql);

            await using NpgsqlCommand comando = new NpgsqlCommand(sql, conexaoSql);
            await comando.ExecuteNonQueryAsync();
        }

        /// <summary>Procura o script subindo a partir da pasta de execucao ate achar backend/docs/sql.</summary>
        private static string LocalizarScript()
        {
            DirectoryInfo? pasta = new DirectoryInfo(AppContext.BaseDirectory);

            while (pasta != null)
            {
                string candidato = Path.Combine(pasta.FullName, CaminhoScriptPix900.Replace('/', Path.DirectorySeparatorChar));

                if (File.Exists(candidato))
                {
                    return candidato;
                }

                pasta = pasta.Parent;
            }

            throw new FileNotFoundException(CaminhoScriptPix900);
        }
    }
}
