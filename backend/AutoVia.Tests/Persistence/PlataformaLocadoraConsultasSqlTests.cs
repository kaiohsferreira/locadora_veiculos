using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL das consultas da area da plataforma de locadoras (ToQueryString, sem banco). As cinco bases privadas saem SEM o filtro de
    /// locadora do contexto e com disabled_at IS NULL. A contagem de cada base (a projecao que o repositorio executa) sai so com
    /// COUNT e GROUP BY, sem coluna de pessoa nem de cliente. A listagem sai com o filtro de operadora e de exclusao logica. As
    /// bases e as projecoes sao privadas (a guarda por metodo so enxerga public e private), por isso o teste as chama por reflexao:
    /// o SQL gerado e o mesmo que o metodo publico executa.
    /// </summary>
    public class PlataformaLocadoraConsultasSqlTests
    {
        private const string ParametroEmpresa = "ef_filter__IdEmpresaContexto";
        private const string DisabledAtNulo = "disabled_at IS NULL";
        private const string NomeListagem = "ConsultaListagem";
        private const string NomeBaseVeiculos = "ConsultaVeiculosDasLocadoras";
        private const string NomeBaseFuncionarios = "ConsultaFuncionariosDasLocadoras";
        private const string NomeBaseVinculos = "ConsultaVinculosDasLocadoras";
        private const string NomeBaseLocacoes = "ConsultaLocacoesAbertasDasLocadoras";
        private const string NomeBaseReservas = "ConsultaReservasAbertasDasLocadoras";
        private const string NomeProjecaoVeiculos = "ProjetarVeiculosPorLocadora";
        private const string NomeProjecaoFuncionarios = "ProjetarFuncionariosPorSituacao";
        private const string NomeProjecaoVinculos = "ProjetarVinculosPorLocadora";
        private const string NomeProjecaoLocacoes = "ProjetarLocacoesPorLocadora";
        private const string NomeProjecaoReservas = "ProjetarReservasPorLocadora";
        private const string ContagemNoSql = "count(";
        private const string AgrupamentoNoSql = "group by";
        private const string ColunaPessoaCpf = "cpf";
        private const string ColunaPessoaEmail = "email";
        private const string ColunaPessoaNome = "nome";
        private const string ColunaCliente = "id_cliente";
        private const string ColunaTelefone = "telefone";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        private static readonly List<int> IdsDeTeste = new List<int> { 2, 3 };

        [Theory]
        [InlineData(NomeBaseVeiculos)]
        [InlineData(NomeBaseFuncionarios)]
        [InlineData(NomeBaseVinculos)]
        [InlineData(NomeBaseLocacoes)]
        [InlineData(NomeBaseReservas)]
        public void Base_SemFiltroDeLocadoraEComDisabledAtNulo(string nomeBase)
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(db, new FakeLogService());

            string sql = SqlDaBase(nomeBase, repositorio);

            Assert.DoesNotContain(ParametroEmpresa, sql);
            Assert.Contains(DisabledAtNulo, sql);
        }

        [Theory]
        [InlineData(NomeBaseVeiculos, NomeProjecaoVeiculos)]
        [InlineData(NomeBaseFuncionarios, NomeProjecaoFuncionarios)]
        [InlineData(NomeBaseVinculos, NomeProjecaoVinculos)]
        [InlineData(NomeBaseLocacoes, NomeProjecaoLocacoes)]
        [InlineData(NomeBaseReservas, NomeProjecaoReservas)]
        public void Contagem_SoCountEGroupBy_SemColunaDePessoaNemDeCliente_ESemFiltroDeLocadora(string nomeBase, string nomeProjecao)
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(db, new FakeLogService());

            string sql = SqlDaContagem(nomeBase, nomeProjecao, repositorio).ToLowerInvariant();

            Assert.Contains(ContagemNoSql, sql);
            Assert.Contains(AgrupamentoNoSql, sql);
            Assert.DoesNotContain(ParametroEmpresa, sql);
            Assert.DoesNotContain(ColunaPessoaCpf, sql);
            Assert.DoesNotContain(ColunaPessoaEmail, sql);
            Assert.DoesNotContain(ColunaPessoaNome, sql);
            Assert.DoesNotContain(ColunaTelefone, sql);
            Assert.DoesNotContain(ColunaCliente, sql);
        }

        [Fact]
        public void Contagem_DasBasesComDisabledAtNulo_NoSql()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(db, new FakeLogService());

            Assert.Contains(DisabledAtNulo, SqlDaContagem(NomeBaseVeiculos, NomeProjecaoVeiculos, repositorio));
            Assert.Contains(DisabledAtNulo, SqlDaContagem(NomeBaseFuncionarios, NomeProjecaoFuncionarios, repositorio));
            Assert.Contains(DisabledAtNulo, SqlDaContagem(NomeBaseVinculos, NomeProjecaoVinculos, repositorio));
            Assert.Contains(DisabledAtNulo, SqlDaContagem(NomeBaseLocacoes, NomeProjecaoLocacoes, repositorio));
            Assert.Contains(DisabledAtNulo, SqlDaContagem(NomeBaseReservas, NomeProjecaoReservas, repositorio));
        }

        [Fact]
        public void Listagem_TrazAOperadoraFalsaEADisabledAtNulo()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(db, new FakeLogService());

            string sql = SqlDaListagem(repositorio, SituacaoLocadoraFiltro.TODAS);

            Assert.Contains(TrechoOperadoraFalsa, sql);
            Assert.Contains(DisabledAtNulo, sql);
            Assert.DoesNotContain(ParametroEmpresa, sql);
        }

        /// <summary>
        /// ATIVAS exige o predicado Ativo verdadeiro NA CLAUSULA WHERE (o SELECT projeta a entidade inteira e sempre tem e.ativo, por isso
        /// a conferencia e feita so sobre o WHERE).
        /// </summary>
        [Fact]
        public void Listagem_SituacaoAtivas_FiltraAtivoVerdadeiroNaClausulaWhere()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(db, new FakeLogService());

            string where = ClausulaWhere(SqlDaListagem(repositorio, SituacaoLocadoraFiltro.ATIVAS)).ToLowerInvariant();

            Assert.Contains(TrechoOperadoraFalsa.ToLowerInvariant(), where);
            Assert.Contains(TrechoAtivoVerdadeiro, where);
            Assert.DoesNotContain(TrechoAtivoFalso, where);
        }

        /// <summary>DESATIVADAS exige a negacao de Ativo na clausula WHERE.</summary>
        [Fact]
        public void Listagem_SituacaoDesativadas_FiltraAtivoFalsoNaClausulaWhere()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(db, new FakeLogService());

            string where = ClausulaWhere(SqlDaListagem(repositorio, SituacaoLocadoraFiltro.DESATIVADAS)).ToLowerInvariant();

            Assert.Contains(TrechoAtivoFalso, where);
        }

        /// <summary>TODAS nao filtra Ativo nem de um jeito nem do outro na clausula WHERE.</summary>
        [Fact]
        public void Listagem_SituacaoTodas_NaoFiltraAtivoNaClausulaWhere()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(db, new FakeLogService());

            string where = ClausulaWhere(SqlDaListagem(repositorio, SituacaoLocadoraFiltro.TODAS)).ToLowerInvariant();

            Assert.DoesNotContain(TrechoAtivoVerdadeiro, where);
            Assert.DoesNotContain(TrechoAtivoFalso, where);
        }

        /// <summary>Trecho exato que o provedor gera para Ativo == falso na clausula WHERE.</summary>
        private const string TrechoAtivoFalso = "not (e.ativo)";

        private const string PalavraWhere = " where ";
        private const string PalavraOrderBy = " order by ";

        /// <summary>Trecho do WHERE: do " where " ate o " order by " (ou o fim). O SELECT e o ORDER BY nao entram.</summary>
        private static string ClausulaWhere(string sql)
        {
            string limpo = sql.Replace('\r', ' ').Replace('\n', ' ');
            string minusculo = limpo.ToLowerInvariant();
            int inicio = minusculo.IndexOf(PalavraWhere, StringComparison.Ordinal);
            int fim = minusculo.IndexOf(PalavraOrderBy, StringComparison.Ordinal);

            if (inicio < 0)
            {
                return string.Empty;
            }

            return fim > inicio ? limpo.Substring(inicio, fim - inicio) : limpo.Substring(inicio);
        }

        /// <summary>Trecho exato que o provedor gera para Operadora == false (confirmado pelo SQL real do teste).</summary>
        private const string TrechoOperadoraFalsa = "NOT (e.operadora)";

        /// <summary>Trecho exato que o provedor gera para Ativo == verdadeiro (confirmado pelo SQL real do teste).</summary>
        private const string TrechoAtivoVerdadeiro = "e.ativo";

        /// <summary>SQL de uma base privada (sem projecao).</summary>
        private static string SqlDaBase(string nomeBase, PlataformaLocadoraRepository repositorio)
        {
            if (nomeBase == NomeBaseVeiculos)
            {
                return SqlTipado<Veiculo>(nomeBase, repositorio, new object[0]);
            }

            if (nomeBase == NomeBaseFuncionarios)
            {
                return SqlTipado<Funcionario>(nomeBase, repositorio, new object[0]);
            }

            if (nomeBase == NomeBaseVinculos)
            {
                return SqlTipado<AutoVia.Core.Entities.PgSql.ClienteLocadora>(nomeBase, repositorio, new object[0]);
            }

            if (nomeBase == NomeBaseLocacoes)
            {
                return SqlTipado<Locacao>(nomeBase, repositorio, new object[0]);
            }

            return SqlTipado<Reserva>(nomeBase, repositorio, new object[0]);
        }

        /// <summary>SQL da projecao (a contagem que o publico executa) sobre a base, para os ids de teste.</summary>
        private static string SqlDaContagem(string nomeBase, string nomeProjecao, PlataformaLocadoraRepository repositorio)
        {
            if (nomeProjecao == NomeProjecaoFuncionarios)
            {
                return SqlDaProjecao<(int IdEmpresa, bool Ativo, int Total)>(nomeBase, nomeProjecao, repositorio);
            }

            return SqlDaProjecao<KeyValuePair<int, int>>(nomeBase, nomeProjecao, repositorio);
        }

        /// <summary>SQL da listagem (o mesmo IQueryable que CountAsync e FindPaginaAsync usam).</summary>
        private static string SqlDaListagem(PlataformaLocadoraRepository repositorio, SituacaoLocadoraFiltro situacao)
        {
            object[] argumentos = new object[] { null!, null!, situacao };

            return SqlTipado<Empresa>(NomeListagem, repositorio, argumentos);
        }

        /// <summary>Invoca a base privada (IQueryable da entidade) e gera o SQL com o ToQueryString tipado.</summary>
        private static string SqlTipado<TEntidade>(string nomeMetodo, PlataformaLocadoraRepository repositorio, object[] argumentos) where TEntidade : class
        {
            MethodInfo metodo = typeof(PlataformaLocadoraRepository).GetMethod(nomeMetodo, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<TEntidade> consulta = (IQueryable<TEntidade>)metodo.Invoke(repositorio, argumentos)!;

            return consulta.ToQueryString();
        }

        /// <summary>Base privada -> projecao privada (a mesma que o publico usa) -> SQL.</summary>
        private static string SqlDaProjecao<TResultado>(string nomeBase, string nomeProjecao, PlataformaLocadoraRepository repositorio)
        {
            MethodInfo baseMetodo = typeof(PlataformaLocadoraRepository).GetMethod(nomeBase, BindingFlags.NonPublic | BindingFlags.Instance)!;
            object consultaBase = baseMetodo.Invoke(repositorio, new object[0])!;
            MethodInfo projecao = typeof(PlataformaLocadoraRepository).GetMethod(nomeProjecao, BindingFlags.NonPublic | BindingFlags.Static)!;
            IQueryable<TResultado> consulta = (IQueryable<TResultado>)projecao.Invoke(null, new object[] { consultaBase, IdsDeTeste })!;

            return consulta.ToQueryString();
        }

        private static AutoViaDbContext CriarDb()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            return new AutoViaDbContext(Opcoes, contexto);
        }
    }
}
