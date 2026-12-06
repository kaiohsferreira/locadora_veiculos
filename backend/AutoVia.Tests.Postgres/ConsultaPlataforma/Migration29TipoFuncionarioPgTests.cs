using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Postgres.Arcabouco;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using NpgsqlTypes;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Prova 7 da B6c: os dados da migration 29 (tipo do funcionario) num banco de teste proprio, com prefixo autovia_t_, criado
    /// a partir do modelo e apagado pelo proprio teste. A migration 28 e aplicada pelo IMigrator (o Down da 29 roda), os dados
    /// entram por SQL no estado da 28 e a 29 e aplicada de novo. Cada caso tem o seu teste, para que a falha diga qual linha
    /// ou regra quebrou.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(ColecaoPostgres.Nome)]
    public class Migration29TipoFuncionarioPgTests
    {
        /// <summary>Migration anterior a do tipo (a 28ª do projeto).</summary>
        public const string MigrationAnterior = "20261202021859_AdicionarVersaoSessaoCliente";

        /// <summary>Migration do tipo do funcionario (a 29ª do projeto).</summary>
        public const string MigrationTipoFuncionario = "20261204045754_AdicionarTipoFuncionario";

        /// <summary>Valor do tipo da equipe da plataforma.</summary>
        public const string TipoAutovia = "AUTOVIA";

        /// <summary>Valor padrao do tipo (locadora).</summary>
        public const string TipoLocadora = "LOCADORA";

        /// <summary>Cargo de administrador: o unico que a migration promove.</summary>
        public const string CargoAdministrador = "ADMINISTRADOR";

        /// <summary>Cargo de um funcionario que nao e administrador.</summary>
        public const string CargoAtendente = "ATENDENTE";

        /// <summary>SQLSTATE do CHECK violado (check_violation).</summary>
        public const string CodigoCheckViolado = "23514";

        /// <summary>Tipo fora da lista do CHECK, usado para provar a recusa.</summary>
        public const string TipoInvalido = "OUTRO";

        /// <summary>Data e hora dos dados de teste (sem fuso, como as colunas timestamp).</summary>
        private static readonly DateTime MomentoDosDados = new DateTime(2026, 12, 1, 10, 0, 0);

        private const string CnpjOperadora = "88888888000188";
        private const string CnpjLocadora = "11222333000181";
        private const string CnpjOperadoraExcluida = "66666666000155";
        private const string NomeOperadora = "Operadora Teste";
        private const string NomeLocadora = "Locadora Teste";
        private const string NomeOperadoraExcluida = "Operadora Excluida";
        private const string TelefoneDeTeste = "1130000000";
        private const string CepDeTeste = "01001000";
        private const string DominioEmailDeTeste = "@exemplo.com";
        private const string DataAdmissaoDeTeste = "2025-01-01";

        private const string CpfAdminAtivo = "52998224725";
        private const string CpfAdminInativo = "11144477735";
        private const string CpfAdminExcluido = "93541134780";
        private const string CpfAtendente = "12345678909";
        private const string CpfAdminLocadora = "98765432100";
        private const string CpfAdminOperadoraExcluida = "39053344705";
        private const string CpfNovoSemTipo = "46859253770";
        private const string CpfTipoInvalido = "27865757205";
        private const string CpfTipoAutovia = "71428793860";

        private const string MatriculaAdminAtivo = "OPATIVO1";
        private const string MatriculaAdminInativo = "OPINATI1";
        private const string MatriculaAdminExcluido = "OPEXCL01";
        private const string MatriculaAtendente = "OPATEND1";
        private const string MatriculaAdminLocadora = "LOCADM01";
        private const string MatriculaAdminOperadoraExcluida = "OPXADM01";
        private const string MatriculaNovoSemTipo = "NOVOTIPO1";
        private const string MatriculaTipoInvalido = "TIPOINV1";
        private const string MatriculaTipoAutovia = "TIPOAUT1";

        private const string NomeAdminAtivo = "Administrador Operadora Ativo";
        private const string NomeAdminInativo = "Administrador Operadora Inativo";
        private const string NomeAdminExcluido = "Administrador Operadora Excluido";
        private const string NomeAtendente = "Atendente Operadora";
        private const string NomeAdminLocadora = "Administrador Locadora";
        private const string NomeAdminOperadoraExcluida = "Administrador Operadora Excluida";
        private const string NomeNovoSemTipo = "Funcionario Novo Sem Tipo";

        private const string ParametroNome = "nome";
        private const string ParametroCpf = "cpf";
        private const string ParametroMatricula = "matricula";
        private const string ParametroCargo = "cargo";
        private const string ParametroEmail = "email";
        private const string ParametroAtivo = "ativo";
        private const string ParametroIdEmpresa = "idEmpresa";
        private const string ParametroAgora = "agora";
        private const string ParametroDesativado = "desativado";
        private const string ParametroTipo = "tipo";
        private const string ParametroRazao = "razao";
        private const string ParametroFantasia = "fantasia";
        private const string ParametroCnpj = "cnpj";
        private const string ParametroTelefone = "telefone";
        private const string ParametroCep = "cep";
        private const string ParametroOperadora = "operadora";

        private const string SqlInserirEmpresa = "INSERT INTO empresa (razao_social, nome_fantasia, cnpj, telefone, email, cep, logradouro, numero, bairro, cidade, uf, ativo, operadora, created_at, updated_at, disabled_at) VALUES (@razao, @fantasia, @cnpj, @telefone, @email, @cep, 'Rua do Teste', '100', 'Centro', 'Sao Paulo', 'SP', TRUE, @operadora, @agora, @agora, @desativado) RETURNING id_empresa";

        private const string SqlInserirFuncionario = "INSERT INTO funcionario (nome, cpf, matricula, cargo, email, data_admissao, ativo, senha_hash, id_empresa, created_at, updated_at, disabled_at) VALUES (@nome, @cpf, @matricula, @cargo, @email, '2025-01-01', @ativo, NULL, @idEmpresa, @agora, @agora, @desativado) RETURNING id_funcionario";

        private const string SqlInserirFuncionarioComTipo = "INSERT INTO funcionario (nome, cpf, matricula, cargo, email, data_admissao, ativo, senha_hash, id_empresa, created_at, updated_at, disabled_at, tipo) VALUES (@nome, @cpf, @matricula, @cargo, @email, '2025-01-01', @ativo, NULL, @idEmpresa, @agora, @agora, @desativado, @tipo) RETURNING id_funcionario";

        private const string SqlTiposDosFuncionarios = "SELECT id_funcionario, tipo FROM funcionario ORDER BY id_funcionario";

        private const string SqlContarColunaTipo = "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'funcionario' AND column_name = 'tipo'";

        private const string SqlDefaultColunaTipo = "SELECT column_default FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'funcionario' AND column_name = 'tipo'";

        private const string SqlContarCheckTipo = "SELECT COUNT(*) FROM pg_constraint WHERE conname = 'ck_funcionario_tipo' AND contype = 'c'";

        /// <summary>
        /// Banco de teste da prova: criado a partir do modelo migrado, levado ao estado da 28 com dados por SQL e apagado no fim.
        /// Guarda os ids das linhas semeadas para que cada teste afirme pelo id.
        /// </summary>
        private sealed class BancoDaProva : IAsyncDisposable
        {
            private BancoDaProva(string nomeBanco, string conexao)
            {
                NomeBanco = nomeBanco;
                Conexao = conexao;
            }

            /// <summary>Nome do banco de teste (prefixo autovia_t_).</summary>
            public string NomeBanco { get; }

            /// <summary>Conexao do banco de teste (validada como local por quem abre).</summary>
            public string Conexao { get; }

            /// <summary>Operadora principal (ativa, sem exclusao logica).</summary>
            public int IdOperadora { get; private set; }

            /// <summary>Operadora excluida (DisabledAt preenchido), com operadora = TRUE.</summary>
            public int IdOperadoraExcluida { get; private set; }

            /// <summary>Locadora ativa, sem o papel de operadora.</summary>
            public int IdLocadora { get; private set; }

            /// <summary>ADMINISTRADOR ativo e nao excluido da operadora: deve virar AUTOVIA.</summary>
            public int IdAdminAtivoDaOperadora { get; private set; }

            /// <summary>ADMINISTRADOR da operadora com ativo = false: nao vira.</summary>
            public int IdAdminInativoDaOperadora { get; private set; }

            /// <summary>ADMINISTRADOR da operadora com DisabledAt preenchido: nao vira.</summary>
            public int IdAdminExcluidoDaOperadora { get; private set; }

            /// <summary>Funcionario de outro cargo da operadora: nao vira.</summary>
            public int IdAtendenteDaOperadora { get; private set; }

            /// <summary>ADMINISTRADOR de uma locadora: nao vira.</summary>
            public int IdAdminDaLocadora { get; private set; }

            /// <summary>ADMINISTRADOR de uma operadora excluida: nao vira.</summary>
            public int IdAdminDaOperadoraExcluida { get; private set; }

            /// <summary>Cria o banco a partir do modelo, leva a 28 e semeia os dados no estado da 28.</summary>
            public static async Task<BancoDaProva> CriarNa28Async()
            {
                string modelo = await BancosPostgres.GarantirModeloAsync();
                string nome = await BancosPostgres.CriarBancoDeTesteAsync(modelo);
                BancoDaProva banco = new BancoDaProva(nome, ConfiguracaoPostgres.MontarConexaoDoBanco(nome));

                await banco.MigrarAsync(MigrationAnterior);
                await banco.SemearNoEstadoDa28Async();

                return banco;
            }

            /// <summary>Aplica a migration 29 (IMigrator, pendente) sobre o banco.</summary>
            public Task AplicarMigration29Async()
            {
                return MigrarAsync(MigrationTipoFuncionario);
            }

            /// <summary>Volta a migration 28 (IMigrator, roda o Down da 29).</summary>
            public Task VoltarMigration28Async()
            {
                return MigrarAsync(MigrationAnterior);
            }

            /// <summary>Le o tipo de cada funcionario, por id.</summary>
            public async Task<Dictionary<int, string>> LerTiposAsync()
            {
                Dictionary<int, string> tipos = new Dictionary<int, string>();

                await using NpgsqlConnection conexao = await AbrirAsync();
                await using NpgsqlCommand comando = new NpgsqlCommand(SqlTiposDosFuncionarios, conexao);
                await using NpgsqlDataReader leitor = await comando.ExecuteReaderAsync();

                while (await leitor.ReadAsync())
                {
                    tipos[leitor.GetInt32(0)] = leitor.GetString(1);
                }

                return tipos;
            }

            /// <summary>Conta por SQL puro (escalar) no banco da prova.</summary>
            public async Task<long> ContarAsync(string sql)
            {
                await using NpgsqlConnection conexao = await AbrirAsync();
                await using NpgsqlCommand comando = new NpgsqlCommand(sql, conexao);

                object? valor = await comando.ExecuteScalarAsync();

                return Convert.ToInt64(valor);
            }

            /// <summary>Le o DEFAULT da coluna tipo, como o PostgreSQL o guarda.</summary>
            public async Task<string?> LerDefaultDoTipoAsync()
            {
                await using NpgsqlConnection conexao = await AbrirAsync();
                await using NpgsqlCommand comando = new NpgsqlCommand(SqlDefaultColunaTipo, conexao);

                object? valor = await comando.ExecuteScalarAsync();

                return valor == null || valor == DBNull.Value ? null : Convert.ToString(valor);
            }

            /// <summary>Insere um funcionario sem informar o tipo (vale o DEFAULT, depois da 29). Devolve o id.</summary>
            public async Task<int> InserirFuncionarioSemTipoAsync(string nome, string cpf, string matricula, int idEmpresa)
            {
                NpgsqlParameter[] parametros = ParametrosDoFuncionario(nome, cpf, matricula, CargoAtendente, true, false, idEmpresa);

                await using NpgsqlConnection conexao = await AbrirAsync();
                await using NpgsqlCommand comando = new NpgsqlCommand(SqlInserirFuncionario, conexao);
                comando.Parameters.AddRange(parametros);

                object? id = await comando.ExecuteScalarAsync();

                return Convert.ToInt32(id);
            }

            /// <summary>Tenta inserir um funcionario com o tipo informado. Devolve o SQLSTATE da recusa, ou nulo quando entra.</summary>
            public async Task<string?> TentarInserirComTipoAsync(string tipo, string cpf, string matricula)
            {
                try
                {
                    await using NpgsqlConnection conexao = await AbrirAsync();
                    await using NpgsqlCommand comando = new NpgsqlCommand(SqlInserirFuncionarioComTipo, conexao);
                    comando.Parameters.AddRange(ParametrosDoFuncionario(NomeNovoSemTipo, cpf, matricula, CargoAtendente, true, false, IdLocadora));
                    comando.Parameters.Add(new NpgsqlParameter(ParametroTipo, tipo));

                    await comando.ExecuteNonQueryAsync();

                    return null;
                }
                catch (PostgresException excecao)
                {
                    return excecao.SqlState;
                }
            }

            /// <summary>Apaga o banco de teste (FORCE, prefixo de teste).</summary>
            public ValueTask DisposeAsync()
            {
                return new ValueTask(BancosPostgres.ApagarBancoDeTesteAsync(NomeBanco));
            }

            private async Task MigrarAsync(string alvo)
            {
                await using AutoViaDbContext contexto = CriarContexto();
                IMigrator migrador = contexto.Database.GetService<IMigrator>();

                await migrador.MigrateAsync(alvo);
            }

            private AutoViaDbContext CriarContexto()
            {
                return new AutoViaDbContext(
                    BancosPostgres.CriarOpcoes(Conexao),
                    new ContextoEmpresa(new LogService(NullLogger<LogService>.Instance)));
            }

            private async Task SemearNoEstadoDa28Async()
            {
                IdOperadora = await InserirEmpresaAsync(NomeOperadora, CnpjOperadora, true, false);
                IdLocadora = await InserirEmpresaAsync(NomeLocadora, CnpjLocadora, false, false);
                IdOperadoraExcluida = await InserirEmpresaAsync(NomeOperadoraExcluida, CnpjOperadoraExcluida, true, true);

                IdAdminAtivoDaOperadora = await InserirFuncionarioNaSemeaduraAsync(NomeAdminAtivo, CpfAdminAtivo, MatriculaAdminAtivo, CargoAdministrador, true, false, IdOperadora);
                IdAdminInativoDaOperadora = await InserirFuncionarioNaSemeaduraAsync(NomeAdminInativo, CpfAdminInativo, MatriculaAdminInativo, CargoAdministrador, false, false, IdOperadora);
                IdAdminExcluidoDaOperadora = await InserirFuncionarioNaSemeaduraAsync(NomeAdminExcluido, CpfAdminExcluido, MatriculaAdminExcluido, CargoAdministrador, true, true, IdOperadora);
                IdAtendenteDaOperadora = await InserirFuncionarioNaSemeaduraAsync(NomeAtendente, CpfAtendente, MatriculaAtendente, CargoAtendente, true, false, IdOperadora);
                IdAdminDaLocadora = await InserirFuncionarioNaSemeaduraAsync(NomeAdminLocadora, CpfAdminLocadora, MatriculaAdminLocadora, CargoAdministrador, true, false, IdLocadora);
                IdAdminDaOperadoraExcluida = await InserirFuncionarioNaSemeaduraAsync(NomeAdminOperadoraExcluida, CpfAdminOperadoraExcluida, MatriculaAdminOperadoraExcluida, CargoAdministrador, true, false, IdOperadoraExcluida);
            }

            private async Task<int> InserirEmpresaAsync(string nome, string cnpj, bool operadora, bool excluida)
            {
                NpgsqlParameter[] parametros = new NpgsqlParameter[]
                {
                    new NpgsqlParameter(ParametroRazao, nome),
                    new NpgsqlParameter(ParametroFantasia, nome),
                    new NpgsqlParameter(ParametroCnpj, cnpj),
                    new NpgsqlParameter(ParametroTelefone, TelefoneDeTeste),
                    new NpgsqlParameter(ParametroEmail, nome + DominioEmailDeTeste),
                    new NpgsqlParameter(ParametroCep, CepDeTeste),
                    new NpgsqlParameter(ParametroOperadora, operadora),
                    new NpgsqlParameter(ParametroAgora, NpgsqlDbType.Timestamp) { Value = MomentoDosDados },
                    new NpgsqlParameter(ParametroDesativado, NpgsqlDbType.Timestamp) { Value = ValorDataOuNulo(excluida) }
                };

                await using NpgsqlConnection conexao = await AbrirAsync();
                await using NpgsqlCommand comando = new NpgsqlCommand(SqlInserirEmpresa, conexao);
                comando.Parameters.AddRange(parametros);

                object? id = await comando.ExecuteScalarAsync();

                return Convert.ToInt32(id);
            }

            private async Task<int> InserirFuncionarioNaSemeaduraAsync(string nome, string cpf, string matricula, string cargo, bool ativo, bool excluido, int idEmpresa)
            {
                NpgsqlParameter[] parametros = ParametrosDoFuncionario(nome, cpf, matricula, cargo, ativo, excluido, idEmpresa);

                await using NpgsqlConnection conexao = await AbrirAsync();
                await using NpgsqlCommand comando = new NpgsqlCommand(SqlInserirFuncionario, conexao);
                comando.Parameters.AddRange(parametros);

                object? id = await comando.ExecuteScalarAsync();

                return Convert.ToInt32(id);
            }

            private NpgsqlParameter[] ParametrosDoFuncionario(string nome, string cpf, string matricula, string cargo, bool ativo, bool excluido, int idEmpresa)
            {
                return new NpgsqlParameter[]
                {
                    new NpgsqlParameter(ParametroNome, nome),
                    new NpgsqlParameter(ParametroCpf, cpf),
                    new NpgsqlParameter(ParametroMatricula, matricula),
                    new NpgsqlParameter(ParametroCargo, cargo),
                    new NpgsqlParameter(ParametroEmail, matricula + DominioEmailDeTeste),
                    new NpgsqlParameter(ParametroAtivo, ativo),
                    new NpgsqlParameter(ParametroIdEmpresa, idEmpresa),
                    new NpgsqlParameter(ParametroAgora, NpgsqlDbType.Timestamp) { Value = MomentoDosDados },
                    new NpgsqlParameter(ParametroDesativado, NpgsqlDbType.Timestamp) { Value = ValorDataOuNulo(excluido) }
                };
            }

            private static object ValorDataOuNulo(bool preencher)
            {
                if (preencher)
                {
                    return MomentoDosDados;
                }

                return DBNull.Value;
            }

            private async Task<NpgsqlConnection> AbrirAsync()
            {
                NpgsqlConnection conexao = new NpgsqlConnection(Conexao);
                await conexao.OpenAsync();
                await ConfiguracaoPostgres.ConfirmarServidorLocalAsync(conexao);

                return conexao;
            }
        }

        /// <summary>Um ADMINISTRADOR ativo e nao excluido da operadora vira AUTOVIA pela 29.</summary>
        [FatoPostgres]
        public async Task AdministradorAtivoDaOperadoraViraAutovia()
        {
            await using BancoDaProva banco = await BancoDaProva.CriarNa28Async();

            await banco.AplicarMigration29Async();
            Dictionary<int, string> tipos = await banco.LerTiposAsync();

            Assert.Equal(TipoAutovia, tipos[banco.IdAdminAtivoDaOperadora]);
        }

        /// <summary>Um ADMINISTRADOR da operadora com ativo = false NAO vira AUTOVIA (cai no DEFAULT LOCADORA).</summary>
        [FatoPostgres]
        public async Task AdministradorInativoDaOperadoraNaoViraAutovia()
        {
            await using BancoDaProva banco = await BancoDaProva.CriarNa28Async();

            await banco.AplicarMigration29Async();
            Dictionary<int, string> tipos = await banco.LerTiposAsync();

            Assert.Equal(TipoLocadora, tipos[banco.IdAdminInativoDaOperadora]);
        }

        /// <summary>Um ADMINISTRADOR da operadora com DisabledAt preenchido NAO vira AUTOVIA.</summary>
        [FatoPostgres]
        public async Task AdministradorExcluidoDaOperadoraNaoViraAutovia()
        {
            await using BancoDaProva banco = await BancoDaProva.CriarNa28Async();

            await banco.AplicarMigration29Async();
            Dictionary<int, string> tipos = await banco.LerTiposAsync();

            Assert.Equal(TipoLocadora, tipos[banco.IdAdminExcluidoDaOperadora]);
        }

        /// <summary>Um funcionario de outro cargo da operadora NAO vira AUTOVIA.</summary>
        [FatoPostgres]
        public async Task FuncionarioDeOutroCargoDaOperadoraNaoViraAutovia()
        {
            await using BancoDaProva banco = await BancoDaProva.CriarNa28Async();

            await banco.AplicarMigration29Async();
            Dictionary<int, string> tipos = await banco.LerTiposAsync();

            Assert.Equal(TipoLocadora, tipos[banco.IdAtendenteDaOperadora]);
        }

        /// <summary>O ADMINISTRADOR de uma locadora NAO vira AUTOVIA (a operadora = TRUE do UPDATE recusa a locadora).</summary>
        [FatoPostgres]
        public async Task AdministradorDeLocadoraNaoViraAutovia()
        {
            await using BancoDaProva banco = await BancoDaProva.CriarNa28Async();

            await banco.AplicarMigration29Async();
            Dictionary<int, string> tipos = await banco.LerTiposAsync();

            Assert.Equal(TipoLocadora, tipos[banco.IdAdminDaLocadora]);
        }

        /// <summary>O ADMINISTRADOR de uma operadora excluida (empresa.DisabledAt) NAO vira AUTOVIA. O esquema aceita uma segunda operadora.</summary>
        [FatoPostgres]
        public async Task AdministradorDeOperadoraExcluidaNaoViraAutovia()
        {
            await using BancoDaProva banco = await BancoDaProva.CriarNa28Async();

            await banco.AplicarMigration29Async();
            Dictionary<int, string> tipos = await banco.LerTiposAsync();

            Assert.Equal(TipoLocadora, tipos[banco.IdAdminDaOperadoraExcluida]);
        }

        /// <summary>Depois da 29, funcionario novo sem tipo fica LOCADORA pelo DEFAULT, e a coluna tem o DEFAULT LOCADORA.</summary>
        [FatoPostgres]
        public async Task DefaultDaColunaTipoEhLocadora()
        {
            await using BancoDaProva banco = await BancoDaProva.CriarNa28Async();

            await banco.AplicarMigration29Async();

            string? defaultDaColuna = await banco.LerDefaultDoTipoAsync();
            Assert.NotNull(defaultDaColuna);
            Assert.Contains(TipoLocadora, defaultDaColuna);

            int idNovo = await banco.InserirFuncionarioSemTipoAsync(NomeNovoSemTipo, CpfNovoSemTipo, MatriculaNovoSemTipo, banco.IdLocadora);
            Dictionary<int, string> tipos = await banco.LerTiposAsync();

            Assert.Equal(TipoLocadora, tipos[idNovo]);
        }

        /// <summary>O CHECK aceita LOCADORA e AUTOVIA e recusa um tipo fora da lista com SQLSTATE 23514.</summary>
        [FatoPostgres]
        public async Task CheckRecusaTipoForaDaListaEAceitaAutovia()
        {
            await using BancoDaProva banco = await BancoDaProva.CriarNa28Async();

            await banco.AplicarMigration29Async();

            string? aceito = await banco.TentarInserirComTipoAsync(TipoAutovia, CpfTipoAutovia, MatriculaTipoAutovia);
            string? recusado = await banco.TentarInserirComTipoAsync(TipoInvalido, CpfTipoInvalido, MatriculaTipoInvalido);

            Assert.Null(aceito);
            Assert.Equal(CodigoCheckViolado, recusado);
        }

        /// <summary>Voltando a 28, a coluna tipo e o CHECK somem (information_schema.columns e pg_constraint). Antes, na 29, existiam.</summary>
        [FatoPostgres]
        public async Task VoltarA28RemoveColunaETodoCheckDoTipo()
        {
            await using BancoDaProva banco = await BancoDaProva.CriarNa28Async();

            await banco.AplicarMigration29Async();
            long colunaNa29 = await banco.ContarAsync(SqlContarColunaTipo);
            long checkNa29 = await banco.ContarAsync(SqlContarCheckTipo);

            await banco.VoltarMigration28Async();
            long colunaNa28 = await banco.ContarAsync(SqlContarColunaTipo);
            long checkNa28 = await banco.ContarAsync(SqlContarCheckTipo);

            Assert.Equal(1L, colunaNa29);
            Assert.Equal(1L, checkNa29);
            Assert.Equal(0L, colunaNa28);
            Assert.Equal(0L, checkNa28);
        }
    }
}
