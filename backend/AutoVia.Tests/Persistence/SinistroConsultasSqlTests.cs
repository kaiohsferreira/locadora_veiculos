using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Consultas reais do SinistroRepository traduzidas pelo EF sem banco (ToQueryString), no molde do
    /// ReservaConsultasSqlTests. Nenhuma desliga o filtro "Empresa": com contexto de funcionário, o SQL traz o parâmetro da
    /// locadora (pelo veículo do sinistro); sem contexto, o filtro continua no SQL e o valor zero não casa com nenhuma
    /// locadora. NÃO prova o resultado no PostgreSQL.
    /// </summary>
    public class SinistroConsultasSqlTests
    {
        private const int EmpresaDoTeste = 4242;
        private const int IdFuncionarioDoTeste = 9;
        private const string ParametroEmpresa = "ef_filter__IdEmpresaContexto";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        private static AutoViaDbContext CriarDbComContextoDeFuncionario(int idEmpresa)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(idEmpresa, IdFuncionarioDoTeste, CargoFuncionario.ATENDENTE, false);

            return new AutoViaDbContext(Opcoes, contexto);
        }

        private static AutoViaDbContext CriarDbSemContexto()
        {
            return new AutoViaDbContext(Opcoes, new ContextoEmpresa(new FakeLogService()));
        }

        /// <summary>Confere o trecho no SQL e, se faltar, mostra o SQL inteiro na falha.</summary>
        private static void ContemNoSql(string sql, string trecho)
        {
            Assert.True(sql.Contains(trecho), $"Trecho \"{trecho}\" não encontrado no SQL: {sql}");
        }

        [Fact]
        public void Listagem_ComFuncionario_TemOFiltroDaLocadoraPeloVeiculo()
        {
            using AutoViaDbContext db = CriarDbComContextoDeFuncionario(EmpresaDoTeste);
            SinistroRepository repositorio = new SinistroRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaSinistros(7, StatusSinistro.ABERTO).ToQueryString();

            ContemNoSql(sql, ParametroEmpresa);
            ContemNoSql(sql, $"{ParametroEmpresa}='{EmpresaDoTeste}'");
            ContemNoSql(sql, "FROM veiculo");
            ContemNoSql(sql, "id_empresa");
            ContemNoSql(sql, "disabled_at IS NULL");
            ContemNoSql(sql, "'ABERTO'");
        }

        [Fact]
        public void Detalhe_ComFuncionario_TemOFiltroDaLocadora()
        {
            using AutoViaDbContext db = CriarDbComContextoDeFuncionario(EmpresaDoTeste);
            SinistroRepository repositorio = new SinistroRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaSinistroPorId(3).ToQueryString();

            ContemNoSql(sql, $"{ParametroEmpresa}='{EmpresaDoTeste}'");
        }

        /// <summary>
        /// O detalhe traz a locacao e o cliente da locacao (nome na tela 07). A locacao entra pelo veiculo, com o filtro da
        /// locadora ligado no proprio SELECT dela; o cliente entra pelo id da locacao, sem filtro proprio.
        /// </summary>
        [Fact]
        public void Detalhe_TemAJuncaoDaLocacaoEDoCliente()
        {
            using AutoViaDbContext db = CriarDbComContextoDeFuncionario(EmpresaDoTeste);
            SinistroRepository repositorio = new SinistroRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaSinistroPorId(3).ToQueryString();

            Assert.Matches(@"FROM locacao AS \w+", sql);
            Assert.Matches(@"ON \w+\.id_veiculo = \w+\.id_veiculo", sql);
            Assert.Matches(@"WHERE @\w+ AND \w+\.id_empresa = @ef_filter__IdEmpresaContexto", sql);
            Assert.Matches(@"LEFT JOIN cliente AS \w+ ON \w+\.id_cliente = \w+\.id_cliente", sql);
            Match juncaoCliente = Regex.Match(sql, @"LEFT JOIN cliente AS (\w+) ON");
            Assert.True(juncaoCliente.Success, $"Junção com a tabela cliente não encontrada no SQL: {sql}");
            string aliasCliente = juncaoCliente.Groups[1].Value;
            int inicioDaSelecao = sql.IndexOf("SELECT", StringComparison.Ordinal);
            int fimDaSelecao = sql.IndexOf(" FROM ", StringComparison.Ordinal);
            Assert.True(inicioDaSelecao >= 0 && fimDaSelecao > inicioDaSelecao, $"Seleção não encontrada no SQL: {sql}");
            string selecao = sql.Substring(inicioDaSelecao, fimDaSelecao - inicioDaSelecao);
            Assert.Matches(@"\b" + aliasCliente + @"\.nome\b", selecao);
            ContemNoSql(sql, $"{ParametroEmpresa}='{EmpresaDoTeste}'");
        }

        [Fact]
        public void LinhaDoTempo_ComFuncionario_FiltraPeloVeiculoDoSinistro()
        {
            using AutoViaDbContext db = CriarDbComContextoDeFuncionario(EmpresaDoTeste);
            SinistroRepository repositorio = new SinistroRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaHistorico(3).ToQueryString();

            ContemNoSql(sql, $"{ParametroEmpresa}='{EmpresaDoTeste}'");
            ContemNoSql(sql, "id_empresa");
            ContemNoSql(sql, "FROM sinistro");
            ContemNoSql(sql, "ORDER BY");
        }

        [Fact]
        public void SemContexto_OFiltroContinuaNoSqlComZero()
        {
            using AutoViaDbContext db = CriarDbSemContexto();
            SinistroRepository repositorio = new SinistroRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaSinistros(null, null).ToQueryString();

            ContemNoSql(sql, $"{ParametroEmpresa}='0'");
        }
    }
}
