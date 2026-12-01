using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Npgsql;
using System;
using System.Net;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Provas da foto da categoria em PostgreSQL real: a coluna categoria.chave_foto existe com 200 caracteres e a chave gravada pelo
    /// EF volta do banco, e zera com null. A prova do envio por HTTP (armazenamento e lista publica com a foto) fica para o roteiro de
    /// ambiente, porque depende do provedor de armazenamento configurado.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class FotoCategoriaPgTests
    {
        private const string ConsultaTamanhoColuna = "SELECT character_maximum_length FROM information_schema.columns WHERE table_name = 'categoria' AND column_name = 'chave_foto'";
        private const string ConsultaChaveFoto = "SELECT chave_foto FROM categoria WHERE id_categoria = @id";
        private const string NomeParametroId = "id";
        private const string NomeCategoria = "Categoria Com Foto";
        private const string ChaveDeTeste = "categorias/1/foto/0123456789abcdef0123456789abcdef.jpg";
        private const int TamanhoEsperadoChaveFoto = 200;

        /// <summary>A coluna nova existe na tabela categoria com o tamanho do desvio aprovado (VARCHAR(200)).</summary>
        [FatoPostgres]
        public async Task ColunaChaveFoto_ExisteComTamanhoDuzentos()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(new DateTime(2026, 12, 1, 10, 0, 0));

            int? tamanho = await cenario.ConsultarEscalarAsync<int>(ConsultaTamanhoColuna);

            Assert.Equal(TamanhoEsperadoChaveFoto, tamanho);
        }

        /// <summary>Gravar a chave pelo EF volta do banco igual; zerar com null grava NULL (a categoria continua ativa).</summary>
        [FatoPostgres]
        public async Task ChaveFoto_GravaEZeraNoBanco()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(new DateTime(2026, 12, 1, 10, 0, 0));
            int idCategoria;
            await using (AutoViaDbContext criacao = cenario.CriarContextoSemEscopo())
            {
                idCategoria = await Semente.CategoriaAsync(criacao, NomeCategoria, 200m, cenario.Relogio.Agora);
            }

            await using (AutoViaDbContext gravacao = cenario.CriarContextoSemEscopo())
            {
                Categoria categoria = await gravacao.Categorias.FindAsync(idCategoria) ?? throw new InvalidOperationException("categoria da prova nao encontrada");
                categoria.ChaveFoto = ChaveDeTeste;
                await gravacao.SaveChangesAsync();
            }

            string? chaveGravada = await cenario.ConsultarEscalarAsync<string>(ConsultaChaveFoto, new NpgsqlParameter(NomeParametroId, idCategoria));
            Assert.Equal(ChaveDeTeste, chaveGravada);

            await using (AutoViaDbContext remocao = cenario.CriarContextoSemEscopo())
            {
                Categoria categoria = await remocao.Categorias.FindAsync(idCategoria) ?? throw new InvalidOperationException("categoria da prova nao encontrada");
                categoria.ChaveFoto = null;
                await remocao.SaveChangesAsync();
            }

            string? chaveZerada = await cenario.ConsultarEscalarAsync<string>(ConsultaChaveFoto, new NpgsqlParameter(NomeParametroId, idCategoria));
            Assert.Null(chaveZerada);
        }

        /// <summary>A gravacao condicionada do repositorio: categoria ativa com a chave esperada grava; chave antiga diferente e categoria desativada devolvem falso e nada muda.</summary>
        [FatoPostgres]
        public async Task GravacaoCondicionada_RespeitaChaveEsperadaECategoriaAtiva()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(new DateTime(2026, 12, 1, 10, 0, 0));
            int idAtiva;
            int idDesativada;
            await using (AutoViaDbContext criacao = cenario.CriarContextoSemEscopo())
            {
                idAtiva = await Semente.CategoriaAsync(criacao, NomeCategoria, 200m, cenario.Relogio.Agora);
                idDesativada = await Semente.CategoriaAsync(criacao, NomeCategoria + " Desativada", 200m, cenario.Relogio.Agora);
                Categoria desativada = await criacao.Categorias.FindAsync(idDesativada) ?? throw new InvalidOperationException("categoria da prova nao encontrada");
                desativada.Disable();
                await criacao.SaveChangesAsync();
            }

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                CategoriaRepository repositorio = new CategoriaRepository(db, new RegistroSemSaidaLog());

                DateTime updatedAntes = await cenario.ConsultarEscalarAsync<DateTime>(ConsultaUpdatedAt, new NpgsqlParameter(NomeParametroId, idAtiva));
                Assert.True(await repositorio.AtualizarChaveFotoSeIgualAsync(idAtiva, null, ChaveDeTeste));
                DateTime updatedDepois = await cenario.ConsultarEscalarAsync<DateTime>(ConsultaUpdatedAt, new NpgsqlParameter(NomeParametroId, idAtiva));
                Assert.NotEqual(updatedAntes, updatedDepois);
                Assert.False(await repositorio.AtualizarChaveFotoSeIgualAsync(idAtiva, null, "categorias/outra/foto/y.jpg"));
                Assert.Equal(ChaveDeTeste, await cenario.ConsultarEscalarAsync<string>(ConsultaChaveFoto, new NpgsqlParameter(NomeParametroId, idAtiva)));
                Assert.False(await repositorio.AtualizarChaveFotoSeIgualAsync(idAtiva, "categorias/outra/foto/x.jpg", null));
                Assert.False(await repositorio.AtualizarChaveFotoSeIgualAsync(idDesativada, null, ChaveDeTeste));
                Assert.True(await repositorio.AtualizarChaveFotoSeIgualAsync(idAtiva, ChaveDeTeste, null));
            }

            string? chaveFinal = await cenario.ConsultarEscalarAsync<string>(ConsultaChaveFoto, new NpgsqlParameter(NomeParametroId, idAtiva));
            Assert.Null(chaveFinal);
        }

        /// <summary>Editar o nome e o valor pela rota de edicao mantem a chave da foto (a edicao nao regrava a coluna).</summary>
        [FatoPostgres]
        public async Task EditarPelaRotaDeEdicao_MantemChaveFoto()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(new DateTime(2026, 12, 1, 10, 0, 0));
            int idCategoria;
            await using (AutoViaDbContext criacao = cenario.CriarContextoSemEscopo())
            {
                idCategoria = await Semente.CategoriaAsync(criacao, NomeCategoria, 200m, cenario.Relogio.Agora);
                Categoria categoria = await criacao.Categorias.FindAsync(idCategoria) ?? throw new InvalidOperationException("categoria da prova nao encontrada");
                categoria.ChaveFoto = ChaveDeTeste;
                await criacao.SaveChangesAsync();
            }

            int idOperadora = await cenario.ConsultarEscalarAsync<int>(ConsultaOperadora);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, PlataformaCategoriaPgTests.CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);

            using HttpResponseMessage edicao = await ClienteHttp.EnviarAsync(http, HttpMethod.Put, "/api/categorias/" + idCategoria, token, new { nome = NomeEditado, descricao = "Descricao nova", valorDiariaBase = 180m });

            Assert.Equal(HttpStatusCode.NoContent, edicao.StatusCode);
            string? chaveDepois = await cenario.ConsultarEscalarAsync<string>(ConsultaChaveFoto, new NpgsqlParameter(NomeParametroId, idCategoria));
            Assert.Equal(ChaveDeTeste, chaveDepois);
        }

        private const string ConsultaDesativada = "SELECT disabled_at IS NOT NULL FROM categoria WHERE id_categoria = @id";
        private const string NomeOutraCategoria = "Categoria Outra Foto";
        private const string ChaveOutra = "categorias/2/foto/fedcba9876543210fedcba9876543210.jpg";
        private const string ChaveDiferente = "categorias/1/foto/00000000000000000000000000000000.jpg";

        /// <summary>Categoria ativa com a chave certa: zera a chave, move updated_at e nao toca na outra categoria.</summary>
        [FatoPostgres]
        public async Task ZerarChaveFotoWithDisableds_CategoriaAtivaComChaveCerta_ZeraEAtualizaUpdatedAt()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(new DateTime(2026, 12, 1, 10, 0, 0));
            int idAlvo = await CriarCategoriaComChaveAsync(cenario, NomeCategoria, ChaveDeTeste, desativar: false);
            int idOutra = await CriarCategoriaComChaveAsync(cenario, NomeOutraCategoria, ChaveOutra, desativar: false);
            DateTime updatedAntes = await cenario.ConsultarEscalarAsync<DateTime>(ConsultaUpdatedAt, new NpgsqlParameter(NomeParametroId, idAlvo));

            bool zerou = await ZerarAsync(cenario, idAlvo, ChaveDeTeste);

            Assert.True(zerou);
            Assert.Null(await cenario.ConsultarEscalarAsync<string>(ConsultaChaveFoto, new NpgsqlParameter(NomeParametroId, idAlvo)));
            DateTime updatedDepois = await cenario.ConsultarEscalarAsync<DateTime>(ConsultaUpdatedAt, new NpgsqlParameter(NomeParametroId, idAlvo));
            Assert.NotEqual(updatedAntes, updatedDepois);
            Assert.Equal(ChaveOutra, await cenario.ConsultarEscalarAsync<string>(ConsultaChaveFoto, new NpgsqlParameter(NomeParametroId, idOutra)));
        }

        /// <summary>Chave diferente da gravada: devolve falso e a chave e o updated_at ficam como estavam.</summary>
        [FatoPostgres]
        public async Task ZerarChaveFotoWithDisableds_ChaveDiferente_NaoAlteraNada()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(new DateTime(2026, 12, 1, 10, 0, 0));
            int idAlvo = await CriarCategoriaComChaveAsync(cenario, NomeCategoria, ChaveDeTeste, desativar: false);
            DateTime updatedAntes = await cenario.ConsultarEscalarAsync<DateTime>(ConsultaUpdatedAt, new NpgsqlParameter(NomeParametroId, idAlvo));

            bool zerou = await ZerarAsync(cenario, idAlvo, ChaveDiferente);

            Assert.False(zerou);
            Assert.Equal(ChaveDeTeste, await cenario.ConsultarEscalarAsync<string>(ConsultaChaveFoto, new NpgsqlParameter(NomeParametroId, idAlvo)));
            Assert.Equal(updatedAntes, await cenario.ConsultarEscalarAsync<DateTime>(ConsultaUpdatedAt, new NpgsqlParameter(NomeParametroId, idAlvo)));
        }

        /// <summary>Categoria desativada com a chave certa (o caso que motivou o metodo): zera a chave e mantem disabled_at.</summary>
        [FatoPostgres]
        public async Task ZerarChaveFotoWithDisableds_CategoriaDesativadaComChaveCerta_ZeraEMantemDesativada()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(new DateTime(2026, 12, 1, 10, 0, 0));
            int idDesativada = await CriarCategoriaComChaveAsync(cenario, NomeCategoria, ChaveDeTeste, desativar: true);

            bool zerou = await ZerarAsync(cenario, idDesativada, ChaveDeTeste);

            Assert.True(zerou);
            Assert.Null(await cenario.ConsultarEscalarAsync<string>(ConsultaChaveFoto, new NpgsqlParameter(NomeParametroId, idDesativada)));
            Assert.True(await cenario.ConsultarEscalarAsync<bool>(ConsultaDesativada, new NpgsqlParameter(NomeParametroId, idDesativada)));
        }

        private static async Task<int> CriarCategoriaComChaveAsync(CenarioPostgres cenario, string nome, string chave, bool desativar)
        {
            int id;
            await using (AutoViaDbContext criacao = cenario.CriarContextoSemEscopo())
            {
                id = await Semente.CategoriaAsync(criacao, nome, 200m, cenario.Relogio.Agora);
                Categoria categoria = await criacao.Categorias.FindAsync(id) ?? throw new InvalidOperationException("categoria da prova nao encontrada");
                categoria.ChaveFoto = chave;
                if (desativar)
                {
                    categoria.Disable();
                }

                await criacao.SaveChangesAsync();
            }

            return id;
        }

        private static async Task<bool> ZerarAsync(CenarioPostgres cenario, int idCategoria, string chaveRemovida)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            CategoriaRepository repositorio = new CategoriaRepository(db, new RegistroSemSaidaLog());

            return await repositorio.ZerarChaveFotoSeIgualWithDisabledsAsync(idCategoria, chaveRemovida);
        }

        private const string ConsultaOperadora = "SELECT id_empresa FROM empresa WHERE operadora = TRUE ORDER BY id_empresa LIMIT 1";
        private const string NomeEditado = "Categoria Com Foto Editada";
        private const string ConsultaUpdatedAt = "SELECT updated_at FROM categoria WHERE id_categoria = @id";

        /// <summary>Registrador vazio: o repositorio exige um ILogService, e as provas deste arquivo nao conferem o log.</summary>
        private sealed class RegistroSemSaidaLog : ILogService
        {
            public void Write(string message, string friendlyMessage, string source)
            {
            }

            public void Write(Exception exception, string friendlyMessage, string source)
            {
            }

            public void WriteInfo(string message, string source)
            {
            }
        }
    }
}
