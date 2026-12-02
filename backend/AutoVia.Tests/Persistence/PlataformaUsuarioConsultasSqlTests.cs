using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System.Reflection;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL das consultas da area da plataforma para usuarios (ToQueryString, sem banco). A base de funcionarios sai SEM o filtro de
    /// locadora do contexto, com disabled_at nulo, sem a operadora (Empresa.Operadora falso) e sem locadora desativada por exclusao
    /// logica. A projecao da lista NAO seleciona senha_hash, google_sub, colunas de CNH, telefone, endereco, nascimento nem data de
    /// admissao. A base de vinculos sai sem filtro de locadora e com disabled_at nulo. As bases e as projecoes sao privadas, por
    /// isso o teste as chama por reflexao; o SQL gerado e o mesmo que o metodo publico executa.
    /// </summary>
    public class PlataformaUsuarioConsultasSqlTests
    {
        private const string NomeBaseFuncionarios = "ConsultaFuncionariosDaGestao";
        private const string NomeBaseVinculos = "ConsultaVinculosDosClientes";
        private const string NomeProjecaoFuncionario = "ProjetarFuncionario";
        private const string ParametroEmpresa = "ef_filter__IdEmpresaContexto";
        private const string DisabledAtNulo = "disabled_at is null";
        private const string TrechoOperadoraFalsa = "NOT (e.operadora)";
        private const string TrechoLocadoraSemExclusao = "e.disabled_at is null";
        private const string ColunaSenhaHash = "senha_hash";
        private const string ColunaGoogleSub = "google_sub";
        private const string PrefixoColunasCnh = "cnh_";
        private const string ColunaTelefone = "telefone";
        private const string ColunaLogradouro = "logradouro";
        private const string ColunaNascimento = "data_nascimento";
        private const string ColunaAdmissao = "data_admissao";
        private const string ColunaCliente = "id_cliente";
        private const string ColunaNome = "nome";
        private const string NomeConsultaClientesDaBusca = "ConsultaClientesDaBusca";
        private const string NomeProjecaoVinculos = "ProjetarVinculosPorClienteEStatus";
        private const string PalavraWhere = " where ";
        private const string PalavraOrderBy = " order by ";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        [Fact]
        public void BaseDeFuncionarios_SemFiltroDeLocadoraComDisabledAtNuloESemOperadora()
        {
            string sql = SqlDaBaseFuncionarios().ToLowerInvariant();

            Assert.DoesNotContain(ParametroEmpresa, sql);
            Assert.Contains(DisabledAtNulo, sql);
            Assert.Contains(TrechoOperadoraFalsa.ToLowerInvariant(), sql);
            Assert.Contains(TrechoLocadoraSemExclusao, sql);
        }

        [Fact]
        public void ProjecaoDaListaDeFuncionarios_NaoSelecionaColunaSensivel()
        {
            string sql = SqlDaProjecaoFuncionario().ToLowerInvariant();

            Assert.DoesNotContain(ColunaSenhaHash, sql);
            Assert.DoesNotContain(ColunaGoogleSub, sql);
            Assert.DoesNotContain(PrefixoColunasCnh, sql);
            Assert.DoesNotContain(ColunaTelefone, sql);
            Assert.DoesNotContain(ColunaLogradouro, sql);
            Assert.DoesNotContain(ColunaNascimento, sql);
            Assert.DoesNotContain(ColunaAdmissao, sql);
        }

        [Fact]
        public void BaseDeVinculos_SemFiltroDeLocadoraComDisabledAtNulo()
        {
            string sql = SqlDaBaseVinculos().ToLowerInvariant();

            Assert.DoesNotContain(ParametroEmpresa, sql);
            Assert.Contains(DisabledAtNulo, sql);
            Assert.DoesNotContain(ColunaCliente + " = ", sql);
        }

        [Fact]
        public void ConsultaDeClientesPorCpf_SemColunaSensivelEComDisabledAtNulo()
        {
            string sql = SqlDaConsultaDeClientes(AutoVia.Communication.Enums.TipoBuscaPessoa.CPF).ToLowerInvariant();

            Assert.Contains(DisabledAtNulo, sql);
            Assert.DoesNotContain(ColunaSenhaHash, sql);
            Assert.DoesNotContain(ColunaGoogleSub, sql);
            Assert.DoesNotContain(PrefixoColunasCnh, sql);
            Assert.DoesNotContain(ColunaTelefone, sql);
            Assert.DoesNotContain(ColunaLogradouro, sql);
            Assert.DoesNotContain(ColunaNascimento, sql);
        }

        [Fact]
        public void ConsultaDeClientesPorCpfOuEmail_NaoComparaAColunaNome()
        {
            string porCpf = ClausulaWhere(SqlDaConsultaDeClientes(AutoVia.Communication.Enums.TipoBuscaPessoa.CPF).ToLowerInvariant());
            string porEmail = ClausulaWhere(SqlDaConsultaDeClientes(AutoVia.Communication.Enums.TipoBuscaPessoa.EMAIL).ToLowerInvariant());

            Assert.Contains("cpf", porCpf);
            Assert.Contains("email", porEmail);
            Assert.DoesNotContain(ColunaNome, porCpf);
            Assert.DoesNotContain(ColunaNome, porEmail);
        }

        [Fact]
        public void ConsultaDeClientesPorNome_NaoConsultaNada()
        {
            string where = ClausulaWhere(SqlDaConsultaDeClientes(AutoVia.Communication.Enums.TipoBuscaPessoa.NOME).ToLowerInvariant());

            Assert.DoesNotContain(ColunaNome, where);
            Assert.Contains("false", where);
        }

        /// <summary>A projecao da busca de clientes leva a coluna ativo no SELECT (a tela mostra Ativo ou Bloqueado; sem ela a linha perde o estado).</summary>
        [Fact]
        public void ConsultaDeClientes_ProjetaAColunaAtivo()
        {
            string sql = SqlDaConsultaDeClientes(AutoVia.Communication.Enums.TipoBuscaPessoa.CPF).ToLowerInvariant();
            int fimDaSelecao = sql.IndexOf(" from ", StringComparison.Ordinal);
            string selecao = fimDaSelecao > 0 ? sql.Substring(0, fimDaSelecao) : sql;

            Assert.Contains("ativo", selecao);
        }

        private static string SqlDaConsultaDeClientes(AutoVia.Communication.Enums.TipoBuscaPessoa tipo)
        {
            using AutoViaDbContext db = CriarDb();
            MethodInfo metodo = typeof(PlataformaUsuarioRepository).GetMethod(NomeConsultaClientesDaBusca, BindingFlags.NonPublic | BindingFlags.Static)!;
            IQueryable<ClienteGestaoLinha> consulta = (IQueryable<ClienteGestaoLinha>)metodo.Invoke(null, new object[] { db, tipo, "valor" })!;

            return consulta.ToQueryString().Replace('\r', ' ').Replace('\n', ' ');
        }

        /// <summary>Trecho do WHERE: do fim de " where " ate o ORDER BY (o ORDER BY pode citar o nome e nao conta como filtro).</summary>
        private static string ClausulaWhere(string sql)
        {
            int inicio = sql.IndexOf(PalavraWhere, StringComparison.Ordinal);
            int fim = sql.IndexOf(PalavraOrderBy, StringComparison.Ordinal);

            if (inicio < 0)
            {
                return string.Empty;
            }

            return fim > inicio ? sql.Substring(inicio, fim - inicio) : sql.Substring(inicio);
        }

        /// <summary>A projecao dos vinculos e so contagem agrupada por cliente e situacao: nenhuma coluna de pessoa ou de cadastro.</summary>
        [Fact]
        public void ProjecaoDeVinculos_SoContagemEGroupBy_SemColunaDePessoa()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaUsuarioRepository repositorio = new PlataformaUsuarioRepository(db, new FakeLogService());
            MethodInfo baseMetodo = typeof(PlataformaUsuarioRepository).GetMethod(NomeBaseVinculos, BindingFlags.NonPublic | BindingFlags.Instance)!;
            object consultaBase = baseMetodo.Invoke(repositorio, new object[0])!;
            MethodInfo projecao = typeof(PlataformaUsuarioRepository).GetMethod(NomeProjecaoVinculos, BindingFlags.NonPublic | BindingFlags.Static)!;
            IQueryable consulta = (IQueryable)projecao.Invoke(null, new object[] { consultaBase, new List<int> { 1, 2 } })!;

            string sql = consulta.ToQueryString().ToLowerInvariant();

            Assert.Contains("count(", sql);
            Assert.Contains("group by", sql);
            Assert.DoesNotContain(ColunaSenhaHash, sql);
            Assert.DoesNotContain(ColunaGoogleSub, sql);
            Assert.DoesNotContain(PrefixoColunasCnh, sql);
            Assert.DoesNotContain(ColunaTelefone, sql);
            Assert.DoesNotContain(ColunaLogradouro, sql);
            Assert.DoesNotContain(ColunaNascimento, sql);
        }

        private static string SqlDaBaseFuncionarios()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaUsuarioRepository repositorio = new PlataformaUsuarioRepository(db, new FakeLogService());
            MethodInfo metodo = typeof(PlataformaUsuarioRepository).GetMethod(NomeBaseFuncionarios, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<Funcionario> consulta = (IQueryable<Funcionario>)metodo.Invoke(repositorio, new object[] { false })!;

            return consulta.ToQueryString();
        }

        private static string SqlDaProjecaoFuncionario()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaUsuarioRepository repositorio = new PlataformaUsuarioRepository(db, new FakeLogService());
            MethodInfo baseMetodo = typeof(PlataformaUsuarioRepository).GetMethod(NomeBaseFuncionarios, BindingFlags.NonPublic | BindingFlags.Instance)!;
            object consultaBase = baseMetodo.Invoke(repositorio, new object[] { false })!;
            MethodInfo projecao = typeof(PlataformaUsuarioRepository).GetMethod(NomeProjecaoFuncionario, BindingFlags.NonPublic | BindingFlags.Static)!;
            IQueryable<FuncionarioGestaoLinha> consulta = (IQueryable<FuncionarioGestaoLinha>)projecao.Invoke(null, new object[] { consultaBase })!;

            return consulta.ToQueryString();
        }

        private static string SqlDaBaseVinculos()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaUsuarioRepository repositorio = new PlataformaUsuarioRepository(db, new FakeLogService());
            MethodInfo metodo = typeof(PlataformaUsuarioRepository).GetMethod(NomeBaseVinculos, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<AutoVia.Core.Entities.PgSql.ClienteLocadora> consulta = (IQueryable<AutoVia.Core.Entities.PgSql.ClienteLocadora>)metodo.Invoke(repositorio, new object[0])!;

            return consulta.ToQueryString();
        }

        private static AutoViaDbContext CriarDb()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            return new AutoViaDbContext(Opcoes, contexto);
        }
    }
}
