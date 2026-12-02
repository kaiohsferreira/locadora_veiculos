using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Consultas de unicidade de CPF e de e-mail do cliente, traduzidas pelo EF sem banco (ToQueryString). O cliente bloqueado
    /// continua ocupando CPF e e-mail: a clausula WHERE nao pode mencionar a coluna "ativo". Prova so a forma do SQL; o resultado
    /// no PostgreSQL fica na suite de PostgreSQL.
    /// </summary>
    public class ClienteUnicidadeSqlTests
    {
        private const string CpfDeTeste = "12345678909";
        private const string EmailDeTeste = "ana@cliente.example";
        private const string ColunaAtivo = "ativo";
        private const string DisabledAtNulo = "disabled_at IS NULL";
        private const string PalavraWhere = "WHERE";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        private static AutoViaDbContext CriarDb()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            return new AutoViaDbContext(Opcoes, contexto);
        }

        /// <summary>Recorte do SQL a partir da palavra WHERE (a lista de colunas do SELECT fica de fora).</summary>
        private static string ClausulaWhere(string sql)
        {
            int indice = sql.IndexOf(PalavraWhere, StringComparison.Ordinal);

            return indice < 0 ? string.Empty : sql.Substring(indice);
        }

        [Fact]
        public void UnicidadeDeCpf_NaoFiltraAtivo_EFiltraDesativados()
        {
            using AutoViaDbContext db = CriarDb();
            ClienteRepository repositorio = new ClienteRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaUnicidadeCpf(CpfDeTeste).ToQueryString();
            string where = ClausulaWhere(sql);

            Assert.True(where.Length > 0, "A consulta de CPF precisa ter clausula WHERE.");
            Assert.Contains(DisabledAtNulo, where);
            Assert.DoesNotContain(ColunaAtivo, where, StringComparison.OrdinalIgnoreCase);
        }

        [Fact]
        public void UnicidadeDeEmail_NaoFiltraAtivo_EFiltraDesativados()
        {
            using AutoViaDbContext db = CriarDb();
            ClienteRepository repositorio = new ClienteRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaUnicidadeEmail(EmailDeTeste).ToQueryString();
            string where = ClausulaWhere(sql);

            Assert.True(where.Length > 0, "A consulta de e-mail precisa ter clausula WHERE.");
            Assert.Contains(DisabledAtNulo, where);
            Assert.DoesNotContain(ColunaAtivo, where, StringComparison.OrdinalIgnoreCase);
        }
    }
}
