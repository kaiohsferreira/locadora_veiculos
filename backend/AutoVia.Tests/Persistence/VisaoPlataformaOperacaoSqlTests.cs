using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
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
    /// SQL por ToQueryString das consultas da visao da plataforma das rotas de operacao: vistoria de entrada e de saida, avarias
    /// (lista, detalhe e pagina) e multas. Desligado, cada consulta sai igual a de hoje (a mesma montagem sem o helper). Ligado
    /// sem locadora, tira o filtro da locadora do contexto e acrescenta a operadora e a desativacao da empresa. Ligado com
    /// locadora, alem disso, entra o id escolhido. Sem banco: so a montagem da consulta.
    /// </summary>
    public class VisaoPlataformaOperacaoSqlTests
    {
        private const int IdOperadora = 4242;
        private const int IdLocadoraDoContexto = 7;
        private const int IdLocadoraEscolhida = 5;
        private const int IdFuncionario = 9;
        private const int IdLocacao = 21;
        private const int IdVistoria = 30;
        private const int IdAvaria = 40;
        private const string FiltroDeLocadora = "ef_filter__IdEmpresaContexto";
        private const string TextoDaOperadora = "operadora";
        private const string ConexaoDeTeste = "Host=localhost;Database=autovia_modelo_teste";
        private const string ComentarioDeParametro = "-- @";

        // Alias da tabela de empresas no SQL do EF (e, e0, e1...): so a condicao da empresa casa, nunca a da propria entidade.
        private static readonly Regex OperadoraNegada = new Regex(@"NOT \(e\d*\.operadora\)");
        private static readonly Regex EmpresaDesativada = new Regex(@"\be\d*\.disabled_at IS NULL");
        private static readonly Regex NomeDeParametro = new Regex(@"@[A-Za-z_]\w*");

        // ---------- VistoriaRepository ----------

        [Fact]
        public void ConsultaEntradaAtiva_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VistoriaRepository repositorio = new VistoriaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaEntradaAtiva(IdLocacao).ToQueryString();

            int idLocacao = IdLocacao;
            IQueryable<Vistoria> esperado = db.Vistorias.AsNoTracking().Include(x => x.Funcionario).Where(x => x.IdLocacao == idLocacao &&
                x.Tipo == TipoVistoria.ENTRADA && x.DisabledAt == null && x.Locacao.DisabledAt == null);
            AfirmarMesmoSql(esperado.ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaEntradaAtiva_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VistoriaRepository repositorio = new VistoriaRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaEntradaAtiva(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaEntradaAtiva_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VistoriaRepository repositorio = new VistoriaRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaEntradaAtiva(IdLocacao).ToQueryString());
        }

        // ---------- VistoriaSaidaRepository (metodos internal, visiveis ao projeto de testes) ----------

        [Fact]
        public void ConsultaSaidaAtiva_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VistoriaSaidaRepository repositorio = new VistoriaSaidaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaSaidaAtiva(IdLocacao).ToQueryString();

            int idLocacao = IdLocacao;
            IQueryable<Vistoria> esperado = db.Vistorias.AsNoTracking().Include(x => x.Funcionario).Where(x => x.IdLocacao == idLocacao &&
                x.Tipo == TipoVistoria.SAIDA && x.DisabledAt == null && x.Locacao.DisabledAt == null);
            AfirmarMesmoSql(esperado.ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaSaidaAtiva_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VistoriaSaidaRepository repositorio = new VistoriaSaidaRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaSaidaAtiva(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaSaidaAtiva_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VistoriaSaidaRepository repositorio = new VistoriaSaidaRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaSaidaAtiva(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaAvariasAtivasDaSaida_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VistoriaSaidaRepository repositorio = new VistoriaSaidaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaAvariasAtivas(IdVistoria).ToQueryString();

            int idVistoria = IdVistoria;
            IQueryable<Avaria> esperado = db.Avarias.Where(x => x.IdVistoria == idVistoria &&
                x.DisabledAt == null && x.Vistoria.DisabledAt == null && x.Vistoria.Locacao.DisabledAt == null)
                .OrderBy(x => x.IdAvaria);
            AfirmarMesmoSql(esperado.ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaAvariasAtivasDaSaida_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VistoriaSaidaRepository repositorio = new VistoriaSaidaRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaAvariasAtivas(IdVistoria).ToQueryString());
        }

        [Fact]
        public void ConsultaAvariasAtivasDaSaida_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VistoriaSaidaRepository repositorio = new VistoriaSaidaRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaAvariasAtivas(IdVistoria).ToQueryString());
        }

        // ---------- AvariaRepository ----------

        [Fact]
        public void ConsultaVistoriaAtiva_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            AvariaRepository repositorio = new AvariaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaVistoriaAtiva(IdVistoria).ToQueryString();

            int idVistoria = IdVistoria;
            IQueryable<Vistoria> esperado = db.Vistorias.Where(x => x.IdVistoria == idVistoria && x.DisabledAt == null);
            AfirmarMesmoSql(esperado.ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaVistoriaAtiva_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            AvariaRepository repositorio = new AvariaRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaVistoriaAtiva(IdVistoria).ToQueryString());
        }

        [Fact]
        public void ConsultaVistoriaAtiva_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            AvariaRepository repositorio = new AvariaRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaVistoriaAtiva(IdVistoria).ToQueryString());
        }

        [Fact]
        public void ConsultaAvariaAtiva_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            AvariaRepository repositorio = new AvariaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaAvariaAtiva(IdVistoria, IdAvaria).ToQueryString();

            int idVistoria = IdVistoria;
            int idAvaria = IdAvaria;
            IQueryable<Avaria> esperado = db.Avarias.Where(x => x.IdVistoria == idVistoria && x.IdAvaria == idAvaria && x.DisabledAt == null);
            AfirmarMesmoSql(esperado.ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaAvariaAtiva_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            AvariaRepository repositorio = new AvariaRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaAvariaAtiva(IdVistoria, IdAvaria).ToQueryString());
        }

        [Fact]
        public void ConsultaAvariaAtiva_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            AvariaRepository repositorio = new AvariaRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaAvariaAtiva(IdVistoria, IdAvaria).ToQueryString());
        }

        [Fact]
        public void ConsultaAvariasAtivasDaVistoria_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            AvariaRepository repositorio = new AvariaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaAvariasAtivasDaVistoria(IdVistoria).ToQueryString();

            int idVistoria = IdVistoria;
            IQueryable<Avaria> esperado = db.Avarias.Where(x => x.IdVistoria == idVistoria && x.DisabledAt == null)
                .OrderBy(x => x.IdAvaria);
            AfirmarMesmoSql(esperado.ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaAvariasAtivasDaVistoria_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            AvariaRepository repositorio = new AvariaRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaAvariasAtivasDaVistoria(IdVistoria).ToQueryString());
        }

        [Fact]
        public void ConsultaAvariasAtivasDaVistoria_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            AvariaRepository repositorio = new AvariaRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaAvariasAtivasDaVistoria(IdVistoria).ToQueryString());
        }

        [Fact]
        public void ConsultaPaginaAvariasAtivasDaVistoria_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            AvariaRepository repositorio = new AvariaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaPaginaAvariasAtivasDaVistoria(IdVistoria, 0, 20).ToQueryString();

            AfirmarVisaoSemLocadora(sql);
            Assert.Contains("LIMIT", sql);
        }

        [Fact]
        public void ConsultaPaginaAvariasAtivasDaVistoria_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            AvariaRepository repositorio = new AvariaRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaPaginaAvariasAtivasDaVistoria(IdVistoria, 0, 20).ToQueryString();

            AfirmarVisaoComLocadora(sql);
            Assert.Contains("LIMIT", sql);
        }

        // ---------- MultasLocacaoRepository (a visao usa estas consultas; fora dela, o SQL de hoje e o da consulta explicita) ----------

        [Fact]
        public void ConsultaLocacaoDaPlataforma_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            MultasLocacaoRepository repositorio = new MultasLocacaoRepository(db, CriarEquipe(true, null), new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaLocacaoDaPlataforma(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaLocacaoDaPlataforma_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            MultasLocacaoRepository repositorio = new MultasLocacaoRepository(db, CriarEquipe(true, IdLocadoraEscolhida), new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaLocacaoDaPlataforma(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaMultasDaPlataforma_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            MultasLocacaoRepository repositorio = new MultasLocacaoRepository(db, CriarEquipe(true, null), new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaMultasDaPlataforma(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaMultasDaPlataforma_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            MultasLocacaoRepository repositorio = new MultasLocacaoRepository(db, CriarEquipe(true, IdLocadoraEscolhida), new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaMultasDaPlataforma(IdLocacao).ToQueryString());
        }

        // ---------- LocacaoRepository (encerramento: devolucao e vistorias/saida) ----------

        [Fact]
        public void ConsultaLocacaoParaEncerramento_Desligado_SqlIgualAoDeHoje()
        {
            ContextoEmpresa contexto = CriarLocadora();
            using AutoViaDbContext db = CriarDb(contexto);
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaLocacaoParaEncerramento(IdLocacao).ToQueryString();

            int idLocacao = IdLocacao;
            IQueryable<Locacao> esperado = db.Locacoes.Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null)
                .Where(x => x.Veiculo.DisabledAt == null).AsNoTracking().Include(x => x.Veiculo).Include(x => x.Cliente);
            AfirmarMesmoSql(esperado.ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaLocacaoParaEncerramento_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            ContextoEmpresa contexto = CriarEquipe(true, null);
            using AutoViaDbContext db = CriarDb(contexto);
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaLocacaoParaEncerramento(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaLocacaoParaEncerramento_LigadoComLocadora_EntraOIdEscolhido()
        {
            ContextoEmpresa contexto = CriarEquipe(true, IdLocadoraEscolhida);
            using AutoViaDbContext db = CriarDb(contexto);
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaLocacaoParaEncerramento(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaPagamentosAtivosDaLocacao_Desligado_SqlIgualAoDeHoje()
        {
            ContextoEmpresa contexto = CriarLocadora();
            using AutoViaDbContext db = CriarDb(contexto);
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaPagamentosAtivosDaLocacao(IdLocacao).ToQueryString();

            int idLocacao = IdLocacao;
            IQueryable<Pagamento> esperado = db.Pagamentos.AsNoTracking()
                .Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null && x.Locacao != null && x.Locacao.DisabledAt == null)
                .OrderBy(x => x.IdPagamento);
            AfirmarMesmoSql(esperado.ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaPagamentosAtivosDaLocacao_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            ContextoEmpresa contexto = CriarEquipe(true, null);
            using AutoViaDbContext db = CriarDb(contexto);
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaPagamentosAtivosDaLocacao(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaPagamentosAtivosDaLocacao_LigadoComLocadora_EntraOIdEscolhido()
        {
            ContextoEmpresa contexto = CriarEquipe(true, IdLocadoraEscolhida);
            using AutoViaDbContext db = CriarDb(contexto);
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaPagamentosAtivosDaLocacao(IdLocacao).ToQueryString());
        }

        // ---------- CobrancasExtrasRepository (tela 06: locacao e apuracao; tela 08: configuracao da locadora do veiculo) ----------

        [Fact]
        public void ConsultaApuracaoDaLocacao_Desligado_SqlIgualAoDeHoje()
        {
            ContextoEmpresa contexto = CriarLocadora();
            using AutoViaDbContext db = CriarDb(contexto);
            CobrancasExtrasRepository repositorio = new CobrancasExtrasRepository(db, contexto, new FakeLogService());

            string sql = repositorio.ConsultaApuracaoDaLocacao(IdLocacao).ToQueryString();

            int idLocacao = IdLocacao;
            IQueryable<ApuracaoCobrancaExtra> esperado = db.ApuracoesCobrancasExtras.AsNoTracking()
                .Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null && x.Locacao.DisabledAt == null);
            AfirmarMesmoSql(esperado.ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaApuracaoDaLocacao_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            ContextoEmpresa contexto = CriarEquipe(true, null);
            using AutoViaDbContext db = CriarDb(contexto);
            CobrancasExtrasRepository repositorio = new CobrancasExtrasRepository(db, contexto, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaApuracaoDaLocacao(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaApuracaoDaLocacao_LigadoComLocadora_EntraOIdEscolhido()
        {
            ContextoEmpresa contexto = CriarEquipe(true, IdLocadoraEscolhida);
            using AutoViaDbContext db = CriarDb(contexto);
            CobrancasExtrasRepository repositorio = new CobrancasExtrasRepository(db, contexto, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaApuracaoDaLocacao(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaLocacaoDaPlataforma_CobrancasExtras_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            ContextoEmpresa contexto = CriarEquipe(true, null);
            using AutoViaDbContext db = CriarDb(contexto);
            CobrancasExtrasRepository repositorio = new CobrancasExtrasRepository(db, contexto, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaLocacaoDaPlataforma(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaLocacaoDaPlataforma_CobrancasExtras_LigadoComLocadora_EntraOIdEscolhido()
        {
            ContextoEmpresa contexto = CriarEquipe(true, IdLocadoraEscolhida);
            using AutoViaDbContext db = CriarDb(contexto);
            CobrancasExtrasRepository repositorio = new CobrancasExtrasRepository(db, contexto, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaLocacaoDaPlataforma(IdLocacao).ToQueryString());
        }

        // ---------- Include de vistorias e avarias (prova do SQL: so pela chave da locacao, com exclusao logica) ----------

        [Fact]
        public void ConsultaLocacaoDaPlataforma_CobrancasExtras_IncludeDeVistoriasEAvarias_SoPelaChave_LigadoSemLocadora()
        {
            ContextoEmpresa contexto = CriarEquipe(true, null);
            using AutoViaDbContext db = CriarDb(contexto);
            CobrancasExtrasRepository repositorio = new CobrancasExtrasRepository(db, contexto, new FakeLogService());

            AfirmarIncludeDePelaChave(repositorio.ConsultaLocacaoDaPlataforma(IdLocacao).ToQueryString(), 2);
        }

        [Fact]
        public void ConsultaLocacaoDaPlataforma_CobrancasExtras_IncludeDeVistoriasEAvarias_SoPelaChave_LigadoComLocadora()
        {
            ContextoEmpresa contexto = CriarEquipe(true, IdLocadoraEscolhida);
            using AutoViaDbContext db = CriarDb(contexto);
            CobrancasExtrasRepository repositorio = new CobrancasExtrasRepository(db, contexto, new FakeLogService());

            string sql = repositorio.ConsultaLocacaoDaPlataforma(IdLocacao).ToQueryString();

            AfirmarIncludeDePelaChave(sql, 2);
            Assert.Contains("AND e.id_empresa = @locadoraEscolhida", sql);
        }

        [Fact]
        public void ConsultaLocacaoDaPlataforma_Multas_IncludeDeVistorias_SoPelaChave_LigadoSemLocadora()
        {
            ContextoEmpresa contexto = CriarEquipe(true, null);
            using AutoViaDbContext db = CriarDb(contexto);
            MultasLocacaoRepository repositorio = new MultasLocacaoRepository(db, contexto, new FakeLogService());

            AfirmarIncludeDePelaChave(repositorio.ConsultaLocacaoDaPlataforma(IdLocacao).ToQueryString(), 1);
        }

        [Fact]
        public void ConsultaLocacaoDaPlataforma_Multas_IncludeDeVistorias_SoPelaChave_LigadoComLocadora()
        {
            ContextoEmpresa contexto = CriarEquipe(true, IdLocadoraEscolhida);
            using AutoViaDbContext db = CriarDb(contexto);
            MultasLocacaoRepository repositorio = new MultasLocacaoRepository(db, contexto, new FakeLogService());

            string sql = repositorio.ConsultaLocacaoDaPlataforma(IdLocacao).ToQueryString();

            AfirmarIncludeDePelaChave(sql, 1);
            Assert.Contains("AND e.id_empresa = @locadoraEscolhida", sql);
        }

        /// <summary>
        /// Multas desligadas: a escolha da consulta cai nos metodos originais (ConsultaLocacao e ConsultaMultas, publicos), com o
        /// filtro de locadora do contexto no SQL e sem a operadora negada. O despacho e o ternario de ConsultaLocacaoDaVisao e
        /// ConsultaMultasDaVisao (privados), que so escolhem entre estes dois.
        /// </summary>
        [Fact]
        public void ConsultaLocacaoEMultas_Desligado_UsamOsMetodosOriginaisComOFiltroDoContexto()
        {
            ContextoEmpresa contexto = CriarLocadora();
            using AutoViaDbContext db = CriarDb(contexto);
            MultasLocacaoRepository repositorio = new MultasLocacaoRepository(db, contexto, new FakeLogService());

            string sqlLocacao = repositorio.ConsultaLocacao(IdLocacao).ToQueryString();
            string sqlMultas = repositorio.ConsultaMultas(IdLocacao).ToQueryString();

            Assert.Contains(FiltroDeLocadora, sqlLocacao);
            Assert.Contains(FiltroDeLocadora, sqlMultas);
            Assert.DoesNotContain("NOT (e.operadora)", sqlLocacao);
            Assert.DoesNotContain("NOT (e.operadora)", sqlMultas);
        }

        // ---------- Configuracao da locadora do veiculo (decisao B, tela 08) ----------

        [Fact]
        public void ConsultaConfiguracaoDaLocadora_Desligado_TemOFiltroDoContexto()
        {
            ContextoEmpresa contexto = CriarLocadora();
            using AutoViaDbContext db = CriarDb(contexto);
            CobrancasExtrasRepository repositorio = new CobrancasExtrasRepository(db, contexto, new FakeLogService());

            string sql = repositorio.ConsultaConfiguracaoDaLocadora(IdLocadoraEscolhida).ToQueryString();

            Assert.Contains(FiltroDeLocadora, sql);
            Assert.DoesNotContain("NOT (e.operadora)", sql);
        }

        [Fact]
        public void ConsultaConfiguracaoDaLocadora_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            ContextoEmpresa contexto = CriarEquipe(true, null);
            using AutoViaDbContext db = CriarDb(contexto);
            CobrancasExtrasRepository repositorio = new CobrancasExtrasRepository(db, contexto, new FakeLogService());

            string sql = repositorio.ConsultaConfiguracaoDaLocadora(IdLocadoraEscolhida).ToQueryString();

            AfirmarVisaoSemLocadora(sql);
            Assert.Contains("c.id_empresa = @idEmpresa", sql);
        }

        [Fact]
        public void ConsultaConfiguracaoDaLocadora_LigadoComLocadora_EntraOIdEscolhido()
        {
            ContextoEmpresa contexto = CriarEquipe(true, IdLocadoraEscolhida);
            using AutoViaDbContext db = CriarDb(contexto);
            CobrancasExtrasRepository repositorio = new CobrancasExtrasRepository(db, contexto, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaConfiguracaoDaLocadora(IdLocadoraEscolhida).ToQueryString());
        }

        /// <summary>
        /// Fora da visao, outra locadora devolve nulo antes de qualquer consulta: o contexto da locadora nao chega ao banco
        /// (a conexao nao e aberta; o teste nao depende de PostgreSQL).
        /// </summary>
        [Fact]
        public async Task BuscarConfiguracaoCategoriaDaLocadora_ForaDaVisao_OutraLocadora_DevolveNuloSemConsultar()
        {
            ContextoEmpresa contexto = CriarLocadora();
            using AutoViaDbContext db = CriarDb(contexto);
            CobrancasExtrasRepository repositorio = new CobrancasExtrasRepository(db, contexto, new FakeLogService());

            ConfiguracaoCobrancaExtra? configuracao = await repositorio.BuscarConfiguracaoCategoriaDaLocadoraAsync(IdLocadoraEscolhida, 1);

            Assert.Null(configuracao);
        }

        // ---------- ContratoLocacaoRepository (tela 08: locacao e contrato ativo; sem filtro de locadora proprio) ----------

        [Fact]
        public void ConsultaLocacaoParaContrato_Desligado_SqlIgualAoDeHoje()
        {
            ContextoEmpresa contexto = CriarLocadora();
            using AutoViaDbContext db = CriarDb(contexto);
            ContratoLocacaoRepository repositorio = new ContratoLocacaoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaLocacaoParaContrato(IdLocacao).ToQueryString();

            int idLocacao = IdLocacao;
            IQueryable<Locacao> esperado = db.Locacoes.AsNoTracking()
                .Include(x => x.Cliente)
                .Include(x => x.Veiculo).ThenInclude(x => x.Empresa)
                .Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null);
            AfirmarMesmoSql(esperado.ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaLocacaoParaContrato_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            ContextoEmpresa contexto = CriarEquipe(true, null);
            using AutoViaDbContext db = CriarDb(contexto);
            ContratoLocacaoRepository repositorio = new ContratoLocacaoRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaLocacaoParaContrato(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaLocacaoParaContrato_LigadoComLocadora_EntraOIdEscolhido()
        {
            ContextoEmpresa contexto = CriarEquipe(true, IdLocadoraEscolhida);
            using AutoViaDbContext db = CriarDb(contexto);
            ContratoLocacaoRepository repositorio = new ContratoLocacaoRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaLocacaoParaContrato(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaContratoAtivoDaLocacao_Desligado_SqlIgualAoDeHoje()
        {
            ContextoEmpresa contexto = CriarLocadora();
            using AutoViaDbContext db = CriarDb(contexto);
            ContratoLocacaoRepository repositorio = new ContratoLocacaoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaContratoAtivoDaLocacao(IdLocacao).ToQueryString();

            int idLocacao = IdLocacao;
            IQueryable<ContratoLocacao> esperado = db.ContratosLocacao.AsNoTracking()
                .Include(x => x.Funcionario)
                .Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null);
            AfirmarMesmoSql(esperado.ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaContratoAtivoDaLocacao_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            ContextoEmpresa contexto = CriarEquipe(true, null);
            using AutoViaDbContext db = CriarDb(contexto);
            ContratoLocacaoRepository repositorio = new ContratoLocacaoRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaContratoAtivoDaLocacao(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaContratoAtivoDaLocacao_LigadoComLocadora_EntraOIdEscolhido()
        {
            ContextoEmpresa contexto = CriarEquipe(true, IdLocadoraEscolhida);
            using AutoViaDbContext db = CriarDb(contexto);
            ContratoLocacaoRepository repositorio = new ContratoLocacaoRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaContratoAtivoDaLocacao(IdLocacao).ToQueryString());
        }

        // ---------- Asserts e montagem ----------

        /// <summary>
        /// Include de vistorias (e de avarias, quando ha) no SQL da visao. (a) Entram so pela chave: a vistoria pelo id_locacao da
        /// locacao filtrada, e a avaria pelo id_vistoria da vistoria; o SQL tem so os LEFT JOIN esperados, todos presos a locacao.
        /// (b) A subconsulta da vistoria nao cita empresa, veiculo, operadora nem o filtro do contexto: a locadora fica so no WHERE
        /// da locacao. (c) A exclusao logica (disabled_at nulo) da vistoria e da avaria continua no SQL.
        /// </summary>
        private static void AfirmarIncludeDePelaChave(string sql, int quantidadeDeLeftJoins)
        {
            Assert.Equal(quantidadeDeLeftJoins, Regex.Matches(sql, @"\bLEFT JOIN\b").Count);

            Match juncaoDaVistoria = Regex.Match(sql, @"LEFT JOIN \(\s*SELECT[\s\S]*?\)\s*AS \w+ ON l\.id_locacao = \w+\.id_locacao");
            Assert.True(juncaoDaVistoria.Success, "A vistoria precisa entrar pelo id_locacao da locacao filtrada.");

            string trechoDaVistoria = juncaoDaVistoria.Value;
            Assert.Matches(@"WHERE \w+\.disabled_at IS NULL", trechoDaVistoria);
            Assert.DoesNotContain("empresa", trechoDaVistoria);
            Assert.DoesNotContain("veiculo", trechoDaVistoria);
            Assert.DoesNotContain("operadora", trechoDaVistoria);
            Assert.DoesNotContain(FiltroDeLocadora, trechoDaVistoria);

            if (quantidadeDeLeftJoins == 2)
            {
                Assert.Contains("ON v0.id_vistoria = a0.id_vistoria", sql);
                Assert.Contains("WHERE a.disabled_at IS NULL", sql);
            }
        }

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

        /// <summary>Mesmo SQL: sem os comentarios de valor de parametro e com os nomes dos parametros trocados por @p.</summary>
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
