using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using AutoVia.Tests.Plataforma;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Linq.Expressions;
using System.Reflection;
using System.Text.RegularExpressions;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL das consultas de vendas e de propostas da area da plataforma (ToQueryString, sem banco). Os filtros FIXOS da base
    /// (registro sem exclusao logica, locadora que nao e a operadora, locadora sem exclusao logica) sao conferidos pelo alias da
    /// tabela. Cada filtro OPCIONAL (locadora, estagio, forma, situacao, periodo) aparece no WHERE so quando pedido: gera-se o SQL
    /// com e sem o filtro e o trecho so existe no primeiro. Limite superior: <= em DataVenda (venda) e < em CreatedAt (proposta).
    /// As projecoes nao levam placa, nota fiscal, chassi, renavam, cliente, vendedor ou pagamento; so o detalhe leva a placa.
    /// A base e as projecoes sao privadas, por isso o teste as chama por reflexao.
    /// </summary>
    public class PlataformaVendaConsultasSqlTests
    {
        private const string ParametroEmpresa = "ef_filter__IdEmpresaContexto";
        private const string NomeBaseVendas = "ConsultaVendasParaPlataforma";
        private const string NomeBasePropostas = "ConsultaPropostasParaPlataforma";
        private const string NomeFiltroVendas = "AplicarFiltroVendas";
        private const string NomeFiltroPropostas = "AplicarFiltroPropostas";
        private const string NomeProjecaoVendaLinha = "ProjetarVendaLinha";
        private const string NomeProjecaoVendaDetalhe = "ProjetarVendaDetalhe";
        private const string NomeProjecaoPropostaLinha = "ProjetarPropostaLinha";
        private const string NomeProjecaoPropostaDetalhe = "ProjetarPropostaDetalhe";
        private const string ColunaPlaca = "placa";
        private const string ColunaCliente = "id_cliente";
        private const string ColunaVendedor = "id_funcionario";
        private const string ColunaNotaFiscal = "numero_nota_fiscal";
        private const string ColunaChassi = "chassi";
        private const string ColunaRenavam = "renavam";
        private const string ColunaFornecedor = "fornecedor";
        private const string ColunaTransacao = "id_transacao";
        private const string TabelaPagamento = "pagamento";
        private const string TabelaFuncionario = "funcionario";

        /// <summary>Filtros FIXOS da base, pelo alias (= nome da tabela no SQL gerado), em minusculas.</summary>
        private const string RegistroVendaSemExclusao = "v\\.disabled_at is null";
        private const string RegistroPropostaSemExclusao = "p\\.disabled_at is null";
        private const string LocadoraNaoEhOperadora = "not \\(e\\.operadora\\)";
        private const string LocadoraSemExclusao = "e\\.disabled_at is null";

        /// <summary>Filtros OPCIONAIS, pelo alias (v = venda, p = proposta, \w+ = veiculo), em minusculas.</summary>
        private const string FiltroLocadoraVenda = "\\w+\\.id_empresa\\s*=";
        private const string FiltroEstagioVenda = "v\\.status_documentacao";
        private const string FiltroFormaVenda = "v\\.forma_pagamento";
        private const string FiltroDataVendaInicio = "v\\.data_venda\\s*>=";
        private const string FiltroDataVendaFimIncluso = "v\\.data_venda\\s*<=";
        private const string FiltroDataVendaFimAberto = "v\\.data_venda\\s*<(?!=)";
        private const string FiltroLocadoraProposta = "\\w+\\.id_empresa\\s*=";
        private const string FiltroSituacaoProposta = "p\\.status";
        private const string FiltroCriadoEmInicio = "p\\.created_at\\s*>=";
        private const string FiltroCriadoEmFimAberto = "p\\.created_at\\s*<(?!=)";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        /// <summary>Projecoes de lista e de detalhe da venda e da proposta (as quatro do SQL).</summary>
        public static IEnumerable<object[]> ProjecoesDeVendaEProposta()
        {
            yield return new object[] { typeof(PlataformaVendaLinha) };
            yield return new object[] { typeof(PlataformaVendaDetalheLinha) };
            yield return new object[] { typeof(PlataformaPropostaLinha) };
            yield return new object[] { typeof(PlataformaPropostaDetalheLinha) };
        }

        [Fact]
        public void BaseDeVendas_SemFiltroDeLocadoraEComOperadoraEDisabledAtNulo()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVendaRepository repositorio = new PlataformaVendaRepository(db, new FakeLogService());

            string sql = SqlDaBase<Venda>(NomeBaseVendas, repositorio);
            string where = ClausulaWhere(sql.ToLowerInvariant());

            Assert.DoesNotContain(ParametroEmpresa, sql);
            Assert.Matches(RegistroVendaSemExclusao, where);
            Assert.Matches(LocadoraNaoEhOperadora, where);
            Assert.Matches(LocadoraSemExclusao, where);
            Assert.DoesNotMatch(FiltroLocadoraVenda, where);
        }

        [Fact]
        public void BaseDePropostas_SemFiltroDeLocadoraEComOperadoraEDisabledAtNulo()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVendaRepository repositorio = new PlataformaVendaRepository(db, new FakeLogService());

            string sql = SqlDaBase<PropostaCompra>(NomeBasePropostas, repositorio);
            string where = ClausulaWhere(sql.ToLowerInvariant());

            Assert.DoesNotContain(ParametroEmpresa, sql);
            Assert.Matches(RegistroPropostaSemExclusao, where);
            Assert.Matches(LocadoraNaoEhOperadora, where);
            Assert.Matches(LocadoraSemExclusao, where);
            Assert.DoesNotMatch(FiltroLocadoraProposta, where);
        }

        /// <summary>O registro e a locadora sem exclusao logica: os dois trechos aparecem no WHERE das duas bases.</summary>
        [Fact]
        public void Bases_FiltramExclusaoLogicaDoRegistroEDaLocadora()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVendaRepository repositorio = new PlataformaVendaRepository(db, new FakeLogService());

            string whereVendas = ClausulaWhere(SqlDaBase<Venda>(NomeBaseVendas, repositorio).ToLowerInvariant());
            string wherePropostas = ClausulaWhere(SqlDaBase<PropostaCompra>(NomeBasePropostas, repositorio).ToLowerInvariant());

            Assert.Equal(2, Regex.Matches(whereVendas, "disabled_at is null").Count);
            Assert.Equal(2, Regex.Matches(wherePropostas, "disabled_at is null").Count);
        }

        [Fact]
        public void LinhaDaVenda_NaoLevaPlacaNotaFiscalChassiRenavamClienteNemVendedor()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVendaRepository repositorio = new PlataformaVendaRepository(db, new FakeLogService());

            string sql = SqlDaProjecao<Venda, PlataformaVendaLinha>(NomeBaseVendas, NomeProjecaoVendaLinha, repositorio).ToLowerInvariant();

            Assert.DoesNotContain(ColunaPlaca, sql);
            Assert.DoesNotContain(ColunaNotaFiscal, sql);
            Assert.DoesNotContain(ColunaChassi, sql);
            Assert.DoesNotContain(ColunaRenavam, sql);
            Assert.DoesNotContain(ColunaCliente, sql);
            Assert.DoesNotContain(ColunaVendedor, sql);
            Assert.DoesNotContain(ColunaFornecedor, sql);
            Assert.False(ContemTabela(sql, TabelaPagamento));
            Assert.False(ContemTabela(sql, TabelaFuncionario));
        }

        /// <summary>A placa so existe no detalhe: a projecao de detalhe da venda a leva, e continua sem nota fiscal nem cliente.</summary>
        [Fact]
        public void DetalheDaVenda_LevaAPlacaSemNotaFiscalNemCliente()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVendaRepository repositorio = new PlataformaVendaRepository(db, new FakeLogService());

            string sql = SqlDaProjecao<Venda, PlataformaVendaDetalheLinha>(NomeBaseVendas, NomeProjecaoVendaDetalhe, repositorio).ToLowerInvariant();

            Assert.Contains(ColunaPlaca, sql);
            Assert.DoesNotContain(ColunaNotaFiscal, sql);
            Assert.DoesNotContain(ColunaCliente, sql);
            Assert.DoesNotContain(ColunaChassi, sql);
        }

        [Fact]
        public void LinhaDaProposta_NaoLevaPlacaPagamentoNemCliente()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVendaRepository repositorio = new PlataformaVendaRepository(db, new FakeLogService());

            string sql = SqlDaProjecao<PropostaCompra, PlataformaPropostaLinha>(NomeBasePropostas, NomeProjecaoPropostaLinha, repositorio).ToLowerInvariant();

            Assert.DoesNotContain(ColunaPlaca, sql);
            Assert.DoesNotContain(ColunaCliente, sql);
            Assert.DoesNotContain(ColunaTransacao, sql);
            Assert.False(ContemTabela(sql, TabelaPagamento));
            Assert.DoesNotContain(TabelaFuncionario, sql);
        }

        [Fact]
        public void DetalheDaProposta_LevaAPlacaSemCliente()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVendaRepository repositorio = new PlataformaVendaRepository(db, new FakeLogService());

            string sql = SqlDaProjecao<PropostaCompra, PlataformaPropostaDetalheLinha>(NomeBasePropostas, NomeProjecaoPropostaDetalhe, repositorio).ToLowerInvariant();

            Assert.Contains(ColunaPlaca, sql);
            Assert.DoesNotContain(ColunaCliente, sql);
            Assert.False(ContemTabela(sql, TabelaPagamento));
        }

        /// <summary>Cada filtro opcional de venda so aparece no WHERE quando pedido: sem nada, nenhum; com cada um, so o seu.</summary>
        [Fact]
        public void FiltrosOpcionaisDeVenda_SoAparecemQuandoPedidos()
        {
            string semNada = WhereDeVendas(new PlataformaVendaConsulta { Quantidade = 20 });
            string comLocadora = WhereDeVendas(new PlataformaVendaConsulta { IdLocadora = 5, Quantidade = 20 });
            string comEstagio = WhereDeVendas(new PlataformaVendaConsulta { Estagio = StatusDocumentacaoVenda.CONCLUIDA, Quantidade = 20 });
            string comForma = WhereDeVendas(new PlataformaVendaConsulta { Forma = FormaPagamentoVenda.FINANCIAMENTO, Quantidade = 20 });
            string comPeriodo = WhereDeVendas(new PlataformaVendaConsulta { De = new DateOnly(2026, 1, 1), Ate = new DateOnly(2026, 1, 31), Quantidade = 20 });

            Assert.DoesNotMatch(FiltroLocadoraVenda, semNada);
            Assert.DoesNotMatch(FiltroEstagioVenda, semNada);
            Assert.DoesNotMatch(FiltroFormaVenda, semNada);
            Assert.DoesNotMatch(FiltroDataVendaInicio, semNada);

            Assert.Matches(FiltroLocadoraVenda, comLocadora);
            Assert.DoesNotMatch(FiltroEstagioVenda, comLocadora);

            Assert.Matches(FiltroEstagioVenda, comEstagio);
            Assert.DoesNotMatch(FiltroFormaVenda, comEstagio);
            Assert.DoesNotMatch(FiltroLocadoraVenda, comEstagio);

            Assert.Matches(FiltroFormaVenda, comForma);
            Assert.DoesNotMatch(FiltroEstagioVenda, comForma);

            Assert.Matches(FiltroDataVendaInicio, comPeriodo);
            Assert.Matches(FiltroDataVendaFimIncluso, comPeriodo);
            Assert.DoesNotMatch(FiltroEstagioVenda, comPeriodo);
        }

        /// <summary>Venda por data: o fim do periodo e <= (dia inteiro incluso, DateOnly), e nao o intervalo aberto.</summary>
        [Fact]
        public void FiltroDeVendas_PeriodoEhDataPuraComAteIncluso()
        {
            string where = WhereDeVendas(new PlataformaVendaConsulta { De = new DateOnly(2026, 1, 1), Ate = new DateOnly(2026, 1, 31), Quantidade = 20 });

            Assert.Matches(FiltroDataVendaInicio, where);
            Assert.Matches(FiltroDataVendaFimIncluso, where);
            Assert.DoesNotMatch(FiltroDataVendaFimAberto, where);
        }

        /// <summary>Cada filtro opcional de proposta so aparece no WHERE quando pedido.</summary>
        [Fact]
        public void FiltrosOpcionaisDeProposta_SoAparecemQuandoPedidos()
        {
            string semNada = WhereDePropostas(new PlataformaPropostaConsulta { Quantidade = 20 });
            string comLocadora = WhereDePropostas(new PlataformaPropostaConsulta { IdLocadora = 5, Quantidade = 20 });
            string comSituacao = WhereDePropostas(new PlataformaPropostaConsulta { Situacao = StatusPropostaCompra.ENVIADA, Quantidade = 20 });
            string comPeriodo = WhereDePropostas(new PlataformaPropostaConsulta { De = new DateOnly(2026, 1, 1), Ate = new DateOnly(2026, 1, 31), Quantidade = 20 });

            Assert.DoesNotMatch(FiltroLocadoraProposta, semNada);
            Assert.DoesNotMatch(FiltroSituacaoProposta, semNada);
            Assert.DoesNotMatch(FiltroCriadoEmInicio, semNada);

            Assert.Matches(FiltroLocadoraProposta, comLocadora);
            Assert.DoesNotMatch(FiltroSituacaoProposta, comLocadora);

            Assert.Matches(FiltroSituacaoProposta, comSituacao);
            Assert.DoesNotMatch(FiltroCriadoEmInicio, comSituacao);

            Assert.Matches(FiltroCriadoEmInicio, comPeriodo);
            Assert.DoesNotMatch(FiltroSituacaoProposta, comPeriodo);
        }

        /// <summary>Proposta por CreatedAt: o inicio e >= e o fim e < (intervalo aberto, com o dia seguinte).</summary>
        [Fact]
        public void FiltroDePropostas_PeriodoPorCriadoEmComFimAberto()
        {
            string where = WhereDePropostas(new PlataformaPropostaConsulta { De = new DateOnly(2026, 1, 1), Ate = new DateOnly(2026, 1, 31), Quantidade = 20 });

            Assert.Matches(FiltroCriadoEmInicio, where);
            Assert.Matches(FiltroCriadoEmFimAberto, where);
        }

        /// <summary>Nenhuma coluna proibida aparece no SQL da projecao (lista unica, checada por "contem").</summary>
        [Theory]
        [MemberData(nameof(ProjecoesDeVendaEProposta))]
        public void Sql_NaoContemNenhumaColunaProibidaDoContrato(Type tipo)
        {
            string sql = SqlDaProjecaoDoTipo(tipo);

            Assert.Empty(ColunasProibidasPlataforma.Encontradas(sql));
        }

        /// <summary>Nas colunas do SELECT, os nomes ambiguos (ativo, status, forma) vem sempre qualificados pelo alias da tabela.</summary>
        [Theory]
        [MemberData(nameof(ProjecoesDeVendaEProposta))]
        public void Sql_ColunasAmbiguasSoQualificadasPeloAlias(Type tipo)
        {
            string sql = SqlDaProjecaoDoTipo(tipo);
            string select = sql.Substring(0, sql.IndexOf("\nfrom ", StringComparison.Ordinal));

            Assert.DoesNotMatch("(?<![a-z0-9_.])(ativo|status|forma)(?![a-z0-9_])", select);
        }

        /// <summary>Tabela como palavra inteira: "pagamento" nao casa com "forma_pagamento" (coluna da venda).</summary>
        private static bool ContemTabela(string sql, string tabela)
        {
            return Regex.IsMatch(sql, "\\b" + tabela + "\\b");
        }

        /// <summary>Clausula WHERE do SQL (minusculo ou nao: a busca e pela palavra where sem caixa).</summary>
        private static string ClausulaWhere(string sql)
        {
            Match casamento = Regex.Match(sql, "\\bwhere\\b", RegexOptions.IgnoreCase);

            return casamento.Success ? sql.Substring(casamento.Index).ToLowerInvariant() : string.Empty;
        }

        /// <summary>WHERE da venda com o filtro pedido (SQL minusculo).</summary>
        private static string WhereDeVendas(PlataformaVendaConsulta consulta)
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVendaRepository repositorio = new PlataformaVendaRepository(db, new FakeLogService());

            return ClausulaWhere(SqlDoFiltroVendas(repositorio, consulta, true).ToLowerInvariant());
        }

        /// <summary>WHERE da proposta com o filtro pedido (SQL minusculo).</summary>
        private static string WhereDePropostas(PlataformaPropostaConsulta consulta)
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVendaRepository repositorio = new PlataformaVendaRepository(db, new FakeLogService());

            return ClausulaWhere(SqlDoFiltroPropostas(repositorio, consulta, true).ToLowerInvariant());
        }

        /// <summary>SQL minusculo de uma projecao (base privada -> projecao privada -> SQL) das quatro do contrato.</summary>
        private static string SqlDaProjecaoDoTipo(Type tipo)
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaVendaRepository repositorio = new PlataformaVendaRepository(db, new FakeLogService());

            if (tipo == typeof(PlataformaVendaLinha))
            {
                return SqlDaProjecao<Venda, PlataformaVendaLinha>(NomeBaseVendas, NomeProjecaoVendaLinha, repositorio).ToLowerInvariant();
            }

            if (tipo == typeof(PlataformaVendaDetalheLinha))
            {
                return SqlDaProjecao<Venda, PlataformaVendaDetalheLinha>(NomeBaseVendas, NomeProjecaoVendaDetalhe, repositorio).ToLowerInvariant();
            }

            if (tipo == typeof(PlataformaPropostaLinha))
            {
                return SqlDaProjecao<PropostaCompra, PlataformaPropostaLinha>(NomeBasePropostas, NomeProjecaoPropostaLinha, repositorio).ToLowerInvariant();
            }

            return SqlDaProjecao<PropostaCompra, PlataformaPropostaDetalheLinha>(NomeBasePropostas, NomeProjecaoPropostaDetalhe, repositorio).ToLowerInvariant();
        }

        /// <summary>SQL de uma base privada (IQueryable da entidade, sem projecao).</summary>
        private static string SqlDaBase<TEntidade>(string nomeBase, PlataformaVendaRepository repositorio) where TEntidade : class
        {
            MethodInfo metodo = typeof(PlataformaVendaRepository).GetMethod(nomeBase, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<TEntidade> consulta = (IQueryable<TEntidade>)metodo.Invoke(repositorio, new object[0])!;

            return consulta.ToQueryString();
        }

        /// <summary>Base privada -> projecao privada (a mesma que o publico usa no Select) -> SQL.</summary>
        private static string SqlDaProjecao<TEntidade, TResultado>(string nomeBase, string nomeProjecao, PlataformaVendaRepository repositorio) where TEntidade : class
        {
            MethodInfo metodoBase = typeof(PlataformaVendaRepository).GetMethod(nomeBase, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<TEntidade> consultaBase = (IQueryable<TEntidade>)metodoBase.Invoke(repositorio, new object[0])!;
            MethodInfo metodoProjecao = typeof(PlataformaVendaRepository).GetMethod(nomeProjecao, BindingFlags.NonPublic | BindingFlags.Static)!;
            Expression<Func<TEntidade, TResultado>> projecao = (Expression<Func<TEntidade, TResultado>>)metodoProjecao.Invoke(null, new object[0])!;
            IQueryable<TResultado> consulta = consultaBase.Select(projecao);

            return consulta.ToQueryString();
        }

        /// <summary>SQL do filtro de vendas (AplicarFiltroVendas) sobre a base privada.</summary>
        private static string SqlDoFiltroVendas(PlataformaVendaRepository repositorio, PlataformaVendaConsulta consulta, bool incluirEstagio)
        {
            MethodInfo metodoBase = typeof(PlataformaVendaRepository).GetMethod(NomeBaseVendas, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<Venda> consultaBase = (IQueryable<Venda>)metodoBase.Invoke(repositorio, new object[0])!;
            MethodInfo metodoFiltro = typeof(PlataformaVendaRepository).GetMethod(NomeFiltroVendas, BindingFlags.NonPublic | BindingFlags.Static)!;
            IQueryable<Venda> filtrada = (IQueryable<Venda>)metodoFiltro.Invoke(null, new object[] { consultaBase, consulta, incluirEstagio })!;

            return filtrada.ToQueryString();
        }

        /// <summary>SQL do filtro de propostas (AplicarFiltroPropostas) sobre a base privada.</summary>
        private static string SqlDoFiltroPropostas(PlataformaVendaRepository repositorio, PlataformaPropostaConsulta consulta, bool incluirSituacao)
        {
            MethodInfo metodoBase = typeof(PlataformaVendaRepository).GetMethod(NomeBasePropostas, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<PropostaCompra> consultaBase = (IQueryable<PropostaCompra>)metodoBase.Invoke(repositorio, new object[0])!;
            MethodInfo metodoFiltro = typeof(PlataformaVendaRepository).GetMethod(NomeFiltroPropostas, BindingFlags.NonPublic | BindingFlags.Static)!;
            IQueryable<PropostaCompra> filtrada = (IQueryable<PropostaCompra>)metodoFiltro.Invoke(null, new object[] { consultaBase, consulta, incluirSituacao })!;

            return filtrada.ToQueryString();
        }

        private static AutoViaDbContext CriarDb()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            return new AutoViaDbContext(Opcoes, contexto);
        }
    }
}
