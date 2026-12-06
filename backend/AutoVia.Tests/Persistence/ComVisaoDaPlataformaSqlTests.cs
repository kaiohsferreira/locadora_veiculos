using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq.Expressions;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Prova do helper ComVisaoDaPlataforma (visao da equipe AutoVia) e da barreira de gravacao do AutoViaDbContext. O SQL
    /// sai por ToQueryString, sem banco. A barreira lanca antes de qualquer conexao; o caminho desligado so e provado sem
    /// alteracao rastreada, porque nao ha provedor em memoria no projeto de testes (a gravacao real fica com o PostgreSQL).
    /// O try do helper: uma falha ao montar a consulta com a visao ligada gera um erro no log e segue como excecao.
    /// </summary>
    public class ComVisaoDaPlataformaSqlTests
    {
        private const int IdOperadora = 4242;
        private const int IdLocadoraEscolhida = 5;
        private const string FiltroDeLocadora = "ef_filter__IdEmpresaContexto";
        private const string ConexaoDeTeste = "Host=localhost;Database=autovia_modelo_teste";
        private static readonly Regex OperadoraNegada = new Regex(@"NOT \(e\d*\.operadora\)");
        private static readonly Regex DesativacaoDaEmpresa = new Regex(@"\be\d*\.disabled_at IS NULL");

        [Fact]
        public void Desligado_SqlIgualAConsultaSemOHelper()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(false, null));
            FakeLogService log = new FakeLogService();

            string semHelper = db.Veiculos.ToQueryString();
            string comHelper = db.Veiculos.ComVisaoDaPlataforma(db, veiculo => veiculo.Empresa, log).ToQueryString();

            Assert.Contains(FiltroDeLocadora, semHelper);
            Assert.Equal(semHelper, comHelper);
        }

        [Fact]
        public void Ligado_SemLocadora_TiraOFiltroDeLocadoraEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            FakeLogService log = new FakeLogService();

            string sql = db.Veiculos.ComVisaoDaPlataforma(db, veiculo => veiculo.Empresa, log).ToQueryString();

            Assert.DoesNotContain(FiltroDeLocadora, sql);
            Assert.Contains("operadora", sql);
            Assert.Contains("disabled_at IS NULL", sql);
        }

        [Fact]
        public void Ligado_ComIdLocadora_EntraOParametroDaLocadora()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            FakeLogService log = new FakeLogService();

            string sql = db.Veiculos.ComVisaoDaPlataforma(db, veiculo => veiculo.Empresa, log).ToQueryString();

            Assert.DoesNotContain(FiltroDeLocadora, sql);
            Assert.Contains("'" + IdLocadoraEscolhida.ToString(System.Globalization.CultureInfo.InvariantCulture) + "'", sql);
            Assert.True(OperadoraNegada.IsMatch(sql), "Com locadora escolhida, a operadora precisa continuar negada no SQL.");
            Assert.True(DesativacaoDaEmpresa.IsMatch(sql), "Com locadora escolhida, a empresa desativada precisa continuar fora no SQL.");
        }

        [Fact]
        public void SeletorCondicional_Ligado_GeraSqlNosDoisRamosSemExcecao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            FakeLogService log = new FakeLogService();

            string sql = db.Pagamentos.ComVisaoDaPlataforma(db, pagamento => pagamento.Locacao != null ? pagamento.Locacao.Veiculo.Empresa : pagamento.Venda!.Veiculo.Empresa, log).ToQueryString();

            Assert.DoesNotContain(FiltroDeLocadora, sql);
            Assert.Contains("operadora", sql);
            Assert.Equal(2, Ocorrencias(sql, "disabled_at IS NULL"));
            Assert.Equal(2, Ocorrencias(sql, "NOT (e.operadora)") + Ocorrencias(sql, "NOT (e0.operadora)"));
        }

        [Fact]
        public void SeletorCondicional_LigadoComLocadora_EntraOIdNosDoisRamos()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            FakeLogService log = new FakeLogService();

            string sql = db.Pagamentos.ComVisaoDaPlataforma(db, pagamento => pagamento.Locacao != null ? pagamento.Locacao.Veiculo.Empresa : pagamento.Venda!.Veiculo.Empresa, log).ToQueryString();

            Assert.DoesNotContain(FiltroDeLocadora, sql);
            Assert.Contains("-- @locadoraEscolhida='" + IdLocadoraEscolhida.ToString(System.Globalization.CultureInfo.InvariantCulture) + "'", sql);
            Assert.Equal(2, Ocorrencias(sql, "= @locadoraEscolhida"));
        }

        [Fact]
        public void SeletorCondicional_Desligado_SqlIgualAConsultaSemOHelper()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(false, null));
            FakeLogService log = new FakeLogService();

            string semHelper = db.Pagamentos.ToQueryString();
            string comHelper = db.Pagamentos.ComVisaoDaPlataforma(db, pagamento => pagamento.Locacao != null ? pagamento.Locacao.Veiculo.Empresa : pagamento.Venda!.Veiculo.Empresa, log).ToQueryString();

            Assert.Contains(FiltroDeLocadora, semHelper);
            Assert.Equal(semHelper, comHelper);
        }

        [Fact]
        public void SeletorSimples_Ligado_NaoGeraOr()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            FakeLogService log = new FakeLogService();

            string sql = db.Veiculos.ComVisaoDaPlataforma(db, veiculo => veiculo.Empresa, log).ToQueryString();

            Assert.DoesNotContain(" OR ", sql);
            Assert.Contains("operadora", sql);
        }

        [Fact]
        public void Ligado_FalhaAoMontar_RegistraUmErroERelancaAExcecao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            FakeLogService log = new FakeLogService();
            Expression<Func<Veiculo, Empresa?>>? semExpressao = null;

            Exception excecao = Assert.ThrowsAny<Exception>(() => { db.Veiculos.ComVisaoDaPlataforma(db, semExpressao!, log); });

            Assert.NotNull(excecao);
            Assert.Single(log.Erros);
            Assert.Contains(ConstantsMessage.ErroMontarConsultaVisaoPlataforma, log.Erros[0]);
        }

        [Fact]
        public void Ligado_CaminhoNormal_NaoRegistraErro()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            FakeLogService log = new FakeLogService();

            string sql = db.Veiculos.ComVisaoDaPlataforma(db, veiculo => veiculo.Empresa, log).ToQueryString();

            Assert.False(string.IsNullOrEmpty(sql));
            Assert.Empty(log.Erros);
            Assert.Empty(log.Entries);
        }

        /// <summary>Quantas vezes o trecho aparece no SQL (comentarios de parametro incluidos).</summary>
        private static int Ocorrencias(string texto, string trecho)
        {
            return texto.Split(trecho).Length - 1;
        }

        [Fact]
        public void SaveChanges_ModoLigado_LancaAntesDeGravar()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            db.Veiculos.Add(new Veiculo());

            InvalidOperationException excecao = Assert.Throws<InvalidOperationException>(() => { db.SaveChanges(); });

            Assert.Equal(ConstantsMessage.ErroGravacaoVisaoPlataforma, excecao.Message);
        }

        [Fact]
        public async Task SaveChangesAsync_ModoLigado_LancaAntesDeGravar()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            db.Veiculos.Add(new Veiculo());

            InvalidOperationException excecao = await Assert.ThrowsAsync<InvalidOperationException>(async () => { await db.SaveChangesAsync(); });

            Assert.Equal(ConstantsMessage.ErroGravacaoVisaoPlataforma, excecao.Message);
        }

        [Fact]
        public void SaveChanges_ModoDesligado_NaoBarra()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(false, null));

            int gravadas = db.SaveChanges();

            Assert.Equal(0, gravadas);
        }

        [Fact]
        public async Task SaveChangesAsync_ModoDesligado_NaoBarra()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(false, null));

            int gravadas = await db.SaveChangesAsync();

            Assert.Equal(0, gravadas);
        }

        /// <summary>Contexto da equipe AutoVia na operadora; a visao so liga quando pedida.</summary>
        private static ContextoEmpresa CriarEquipe(bool visaoLigada, int? idLocadora)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(IdOperadora, 9, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);

            if (visaoLigada)
            {
                contexto.DefinirVisaoPlataforma(idLocadora);
            }

            return contexto;
        }

        private static AutoViaDbContext CriarDb(ContextoEmpresa contexto)
        {
            DbContextOptions<AutoViaDbContext> options = new DbContextOptionsBuilder<AutoViaDbContext>().UseNpgsql(ConexaoDeTeste).Options;

            return new AutoViaDbContext(options, contexto);
        }
    }
}
