using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL por ToQueryString das consultas da visao da plataforma na venda (B3: negociacoes, resumo, veiculos a venda, capa e
    /// detalhe) e no painel financeiro (base da origem ativa e lista de titulos). Desligado, cada consulta sai igual a de hoje
    /// (a mesma montagem sem o helper). Ligado sem locadora, tira o filtro da locadora do contexto e acrescenta a operadora e a
    /// desativacao da empresa. Ligado com locadora, alem disso, entra o id escolhido. Sem banco: so a montagem da consulta.
    /// </summary>
    public class VisaoPlataformaVendasFinanceiroSqlTests
    {
        private const int IdOperadora = 4242;
        private const int IdLocadoraDoContexto = 7;
        private const int IdLocadoraEscolhida = 5;
        private const int IdVenda = 15;
        private const int IdFuncionario = 9;
        private const string FiltroDeLocadora = "ef_filter__IdEmpresaContexto";
        private const string TextoDaOperadora = "operadora";
        private const string ConexaoDeTeste = "Host=localhost;Database=autovia_modelo_teste";
        private const string ComentarioDeParametro = "-- @";
        private const string ColunaDaLocadora = "nome_fantasia";

        private static readonly DateOnly De = new DateOnly(2026, 12, 1);
        private static readonly DateOnly Ate = new DateOnly(2026, 12, 31);
        private static readonly DateOnly Hoje = new DateOnly(2026, 12, 4);

        // Alias da tabela de empresas no SQL do EF (e, e0, e1...): so a condicao da empresa casa, nunca a da propria entidade.
        private static readonly Regex OperadoraNegada = new Regex(@"NOT \(e\d*\.operadora\)");
        private static readonly Regex EmpresaDesativada = new Regex(@"\be\d*\.disabled_at IS NULL");
        private static readonly Regex NomeDeParametro = new Regex(@"@[A-Za-z_]\w*");

        // ---------- VendaRepository: negociacoes ----------

        [Fact]
        public void ConsultaNegociacoes_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaNegociacoes(null).ToQueryString();

            AfirmarMesmoSql(EsperadoNegociacoes(db).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaNegociacoes_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaNegociacoes(null).ToQueryString());
        }

        [Fact]
        public void ConsultaNegociacoes_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaNegociacoes(null).ToQueryString());
        }

        // ---------- VendaRepository: resumo ----------

        [Fact]
        public void ConsultaPropostasEmAberto_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaPropostasEmAberto().ToQueryString();

            AfirmarMesmoSql(EsperadoPropostasEmAberto(db).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaPropostasEmAberto_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaPropostasEmAberto().ToQueryString());
        }

        [Fact]
        public void ConsultaPropostasEmAberto_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaPropostasEmAberto().ToQueryString());
        }

        [Fact]
        public void ConsultaVendasParaResumo_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaVendasParaResumo().ToQueryString();

            AfirmarMesmoSql(EsperadoVendasParaResumo(db).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaVendasParaResumo_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaVendasParaResumo().ToQueryString());
        }

        [Fact]
        public void ConsultaVendasParaResumo_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaVendasParaResumo().ToQueryString());
        }

        [Fact]
        public void ConsultaVeiculosAVenda_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaVeiculosAVenda().ToQueryString();

            AfirmarMesmoSql(EsperadoVeiculosAVenda(db).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaVeiculosAVenda_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaVeiculosAVenda().ToQueryString());
        }

        [Fact]
        public void ConsultaVeiculosAVenda_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaVeiculosAVenda().ToQueryString());
        }

        // ---------- VendaRepository: capa da listagem ----------

        [Fact]
        public void ConsultaVeiculosComCapa_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());
            List<int> ids = new List<int> { 1, 2 };

            string sql = repositorio.ConsultaVeiculosComCapa(ids).ToQueryString();

            AfirmarMesmoSql(EsperadoVeiculosComCapa(db, ids).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaVeiculosComCapa_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());
            List<int> ids = new List<int> { 1, 2 };

            AfirmarVisaoSemLocadora(repositorio.ConsultaVeiculosComCapa(ids).ToQueryString());
        }

        [Fact]
        public void ConsultaVeiculosComCapa_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());
            List<int> ids = new List<int> { 1, 2 };

            AfirmarVisaoComLocadora(repositorio.ConsultaVeiculosComCapa(ids).ToQueryString());
        }

        // ---------- VendaRepository: detalhe ----------

        [Fact]
        public void ConsultaVendaParaDetalhe_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaVendaParaDetalhe(IdVenda).ToQueryString();

            AfirmarMesmoSql(EsperadoDetalheVenda(db, IdVenda).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaVendaParaDetalhe_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaVendaParaDetalhe(IdVenda).ToQueryString());
        }

        [Fact]
        public void ConsultaVendaParaDetalhe_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VendaRepository repositorio = new VendaRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaVendaParaDetalhe(IdVenda).ToQueryString());
        }

        // ---------- PainelFinanceiroRepository: base da origem ativa e lista de titulos ----------

        [Fact]
        public void ConsultaIndicadorRecebido_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelFinanceiroRepository repositorio = new PainelFinanceiroRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaIndicadorRecebido(De, Ate).ToQueryString();

            AfirmarMesmoSql(EsperadoIndicadorRecebido(db).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaIndicadorRecebido_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelFinanceiroRepository repositorio = new PainelFinanceiroRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaIndicadorRecebido(De, Ate).ToQueryString());
        }

        [Fact]
        public void ConsultaIndicadorRecebido_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelFinanceiroRepository repositorio = new PainelFinanceiroRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaIndicadorRecebido(De, Ate).ToQueryString());
        }

        [Fact]
        public void ConsultaTitulos_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelFinanceiroRepository repositorio = new PainelFinanceiroRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaTitulos(ConstantsValues.AbaTitulosTodos, De, Ate, Hoje).ToQueryString();

            AfirmarMesmoSql(EsperadoTitulos(db).ToQueryString(), sql);
            Assert.DoesNotContain(ColunaDaLocadora, sql);
        }

        [Fact]
        public void ConsultaTitulos_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelFinanceiroRepository repositorio = new PainelFinanceiroRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaTitulos(ConstantsValues.AbaTitulosTodos, De, Ate, Hoje).ToQueryString();

            AfirmarVisaoSemLocadora(sql);
            Assert.Contains(ColunaDaLocadora, sql);
        }

        [Fact]
        public void ConsultaTitulos_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelFinanceiroRepository repositorio = new PainelFinanceiroRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaTitulos(ConstantsValues.AbaTitulosTodos, De, Ate, Hoje).ToQueryString());
        }

        // ---------- Asserts e montagem ----------

        /// <summary>Visao ligada sem locadora: sem o filtro do contexto, com a operadora negada e a empresa ativa.</summary>
        private static void AfirmarVisaoSemLocadora(string sql)
        {
            AfirmacoesVisaoPlataformaSql.AfirmarVisaoSemLocadora(sql);
        }

        /// <summary>Visao ligada com a locadora escolhida: afirmacao comum (id amarrado a id_empresa, operadora negada e desativacao).</summary>
        private static void AfirmarVisaoComLocadora(string sql)
        {
            AfirmacoesVisaoPlataformaSql.AfirmarVisaoComLocadora(sql, IdLocadoraEscolhida);
        }

        /// <summary>
        /// Mesmo SQL: sem os comentarios de valor de parametro (-- @nome='valor') e com os nomes dos parametros trocados por
        /// @p. A estrutura da consulta (tabelas, colunas, filtros, joins e ordem) e o que conta.
        /// </summary>
        private static void AfirmarMesmoSql(string esperado, string obtido)
        {
            Assert.Equal(SemComentariosDeParametro(esperado), SemComentariosDeParametro(obtido));
        }

        private static string SemComentariosDeParametro(string sql)
        {
            string[] linhas = sql.Split(new string[] { "\r\n", "\n" }, StringSplitOptions.None);
            string semComentarios = string.Join("\n", linhas.Where(linha => !linha.StartsWith(ComentarioDeParametro, StringComparison.Ordinal)));

            return NomeDeParametro.Replace(semComentarios, "@p");
        }

        // Consultas de hoje, sem o helper, com a mesma forma dos repositorios (o SQL depende da forma).

        private static IQueryable<ParNegociacao> EsperadoNegociacoes(AutoViaDbContext db)
        {
            return from proposta in db.PropostasCompra.AsNoTracking()
                where proposta.DisabledAt == null
                    && (proposta.Status == StatusPropostaCompra.ENVIADA || proposta.Status == StatusPropostaCompra.ACEITA)
                from venda in db.Vendas
                    .Where(x => x.IdVeiculo == proposta.IdVeiculo && x.DisabledAt == null && proposta.Status == StatusPropostaCompra.ACEITA)
                    .DefaultIfEmpty()
                select new ParNegociacao { Proposta = proposta, Venda = venda };
        }

        private static IQueryable<PropostaCompra> EsperadoPropostasEmAberto(AutoViaDbContext db)
        {
            return db.PropostasCompra
                .AsNoTracking()
                .Where(x => x.Status == StatusPropostaCompra.ENVIADA && x.DisabledAt == null);
        }

        private static IQueryable<Venda> EsperadoVendasParaResumo(AutoViaDbContext db)
        {
            return db.Vendas.AsNoTracking();
        }

        private static IQueryable<Veiculo> EsperadoVeiculosAVenda(AutoViaDbContext db)
        {
            return db.Veiculos
                .AsNoTracking()
                .Where(x => x.DisabledAt == null && x.Status == StatusVeiculo.DISPONIVEL && x.ValorVenda != null);
        }

        private static IQueryable<Veiculo> EsperadoVeiculosComCapa(AutoViaDbContext db, IReadOnlyCollection<int> ids)
        {
            return db.Veiculos
                .AsNoTracking()
                .Where(x => x.DisabledAt == null && ids.Contains(x.IdVeiculo))
                .Include(x => x.Fotos.Where(foto => foto.DisabledAt == null).OrderBy(foto => foto.Ordem).ThenBy(foto => foto.IdVeiculoFoto).Take(ConstantsValues.QuantidadeFotoCapaPorVeiculo));
        }

        private static IQueryable<Venda> EsperadoDetalheVenda(AutoViaDbContext db, int idVenda)
        {
            return db.Vendas
                .AsNoTracking()
                .Where(x => x.IdVenda == idVenda && x.DisabledAt == null)
                .Include(x => x.Veiculo)
                .Include(x => x.Cliente)
                .Include(x => x.Funcionario);
        }

        private static IQueryable<Pagamento> EsperadoIndicadorRecebido(AutoViaDbContext db)
        {
            return db.Pagamentos
                .AsNoTracking()
                .Where(x => x.DisabledAt == null
                    && ((x.Locacao != null && x.Locacao.DisabledAt == null)
                        || (x.Venda != null && x.Venda.DisabledAt == null)))
                .Where(RegrasPainelFinanceiro.PredicadoRecebido(De, Ate));
        }

        /// <summary>Lista de todos os titulos de hoje: a base da origem, o predicado da aba, a ordem e a projecao sem a locadora.</summary>
        private static IQueryable<TituloFinanceiroRegistro> EsperadoTitulos(AutoViaDbContext db)
        {
            return db.Pagamentos
                .AsNoTracking()
                .Where(x => x.DisabledAt == null
                    && ((x.Locacao != null && x.Locacao.DisabledAt == null)
                        || (x.Venda != null && x.Venda.DisabledAt == null)))
                .Where(RegrasPainelFinanceiro.PredicadoDaAba(ConstantsValues.AbaTitulosTodos, De, Ate, Hoje))
                .OrderBy(x => x.DataVencimento)
                .ThenBy(x => x.IdPagamento)
                .Select(x => new TituloFinanceiroRegistro
                {
                    IdPagamento = x.IdPagamento,
                    IdLocacao = x.IdLocacao,
                    IdVenda = x.IdVenda,
                    Tipo = x.Tipo,
                    Valor = x.Valor,
                    DataVencimento = x.DataVencimento,
                    DataPagamento = x.DataPagamento,
                    Forma = x.Forma,
                    Status = x.Status,
                    ClienteNome = x.Locacao != null ? x.Locacao.Cliente.Nome : (x.Venda != null ? x.Venda.Cliente.Nome : null),
                    ClienteCpf = x.Locacao != null ? x.Locacao.Cliente.Cpf : (x.Venda != null ? x.Venda.Cliente.Cpf : null)
                });
        }

        /// <summary>Contexto de uma locadora comum (LOCADORA, nao operadora): o filtro "Empresa" do contexto vale.</summary>
        private static ContextoEmpresa CriarLocadora()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(IdLocadoraDoContexto, IdFuncionario, CargoFuncionario.ADMINISTRADOR, false, TipoFuncionario.LOCADORA);

            return contexto;
        }

        /// <summary>Contexto da equipe AutoVia na operadora; a visao so liga quando pedida.</summary>
        private static ContextoEmpresa CriarEquipe(bool visaoLigada, int? idLocadora)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(IdOperadora, IdFuncionario, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);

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
