using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL da busca de clientes da plataforma (ToQueryString, sem banco). A projecao da lista (PlataformaUsuarioRepository.ProjecaoClienteGestao)
    /// seleciona ativo e NAO seleciona senha_hash, google_sub, colunas de CNH, telefone, endereco nem data de nascimento. A base sai
    /// com disabled_at nulo e sem filtro de locadora, porque cliente nao tem escopo de empresa.
    /// </summary>
    public class ClienteListaSqlTests
    {
        private const string ColunaAtivo = "ativo";
        private const string DisabledAtNulo = "disabled_at is null";
        private const string ColunaSenhaHash = "senha_hash";
        private const string ColunaGoogleSub = "google_sub";
        private const string PrefixoColunasCnh = "cnh_";
        private const string ColunaTelefone = "telefone";
        private const string ColunaLogradouro = "logradouro";
        private const string ColunaNascimento = "data_nascimento";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        private static string SqlDaBuscaDeClientes()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            AutoViaDbContext db = new AutoViaDbContext(Opcoes, contexto);

            string sql = db.Clientes
                .AsNoTracking()
                .Where(x => x.DisabledAt == null)
                .Select(PlataformaUsuarioRepository.ProjecaoClienteGestao)
                .ToQueryString();

            return sql.ToLowerInvariant();
        }

        [Fact]
        public void ProjecaoDaBuscaDeClientes_SelecionaAtivo()
        {
            string sql = SqlDaBuscaDeClientes();

            Assert.Contains(ColunaAtivo, sql);
            Assert.Contains(DisabledAtNulo, sql);
        }

        [Fact]
        public void ProjecaoDaBuscaDeClientes_NaoSelecionaColunaSensivel()
        {
            string sql = SqlDaBuscaDeClientes();

            Assert.DoesNotContain(ColunaSenhaHash, sql);
            Assert.DoesNotContain(ColunaGoogleSub, sql);
            Assert.DoesNotContain(PrefixoColunasCnh, sql);
            Assert.DoesNotContain(ColunaTelefone, sql);
            Assert.DoesNotContain(ColunaLogradouro, sql);
            Assert.DoesNotContain(ColunaNascimento, sql);
        }
    }
}
