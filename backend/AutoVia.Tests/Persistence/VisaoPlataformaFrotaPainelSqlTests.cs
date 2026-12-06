using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System;
using System.Globalization;
using System.Linq;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL por ToQueryString das consultas da visao da plataforma na frota e no painel (B1). Desligado, cada consulta sai
    /// igual a de hoje (filtro "Empresa" da locadora do contexto). Ligado, o filtro sai, a operadora e a locadora excluida
    /// ficam de fora, e o idLocadora escolhido entra. Sem banco: so a montagem da consulta.
    /// </summary>
    public class VisaoPlataformaFrotaPainelSqlTests
    {
        private const int IdOperadora = 4242;
        private const int IdLocadoraDoContexto = 7;
        private const int IdLocadoraEscolhida = 5;
        private const int IdVeiculo = 11;
        private const int IdFuncionario = 9;
        private const string FiltroDeLocadora = "ef_filter__IdEmpresaContexto";
        private const string TextoDaOperadora = "operadora";
        private const string TextoDaDesativacao = "disabled_at IS NULL";
        private const string ConexaoDeTeste = "Host=localhost;Database=autovia_modelo_teste";

        private static readonly DateOnly Inicio = new DateOnly(2026, 11, 1);
        private static readonly DateOnly FimExclusivo = new DateOnly(2026, 12, 1);
        private static readonly DateTime InicioDia = new DateTime(2026, 12, 4, 0, 0, 0);
        private static readonly DateTime FimDia = new DateTime(2026, 12, 5, 0, 0, 0);

        [Fact]
        public void ConsultaVeiculoPorId_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VeiculoRepository repositorio = new VeiculoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaVeiculoPorId(IdVeiculo).ToQueryString();
            string sqlDeHoje = EsperadoVeiculoPorId(db, IdVeiculo).ToQueryString();

            AfirmarMesmoSql(sqlDeHoje, sql);
            Assert.Contains(FiltroDeLocadora, sql);
        }

        [Fact]
        public void ConsultaVeiculoPorId_Ligado_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VeiculoRepository repositorio = new VeiculoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaVeiculoPorId(IdVeiculo).ToQueryString();

            AfirmarVisaoSemLocadora(sql);
        }

        [Fact]
        public void ConsultaVeiculoPorId_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VeiculoRepository repositorio = new VeiculoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaVeiculoPorId(IdVeiculo).ToQueryString();

            AfirmarVisaoComLocadora(sql);
        }

        [Fact]
        public void ConsultaFrotaPaginada_Desligado_MantemOFiltroDaLocadora()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VeiculoRepository repositorio = new VeiculoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaFrotaPaginada(null, null, null, null, 0, 20).ToQueryString();

            Assert.Contains(FiltroDeLocadora, sql);
        }

        [Fact]
        public void ConsultaFrotaPaginada_Ligado_TiraOFiltroNaListaEEmFotosECapa()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VeiculoRepository repositorio = new VeiculoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaFrotaPaginada(null, null, null, null, 0, 20).ToQueryString();

            AfirmarVisaoSemLocadora(sql);
        }

        [Fact]
        public void ConsultaFrotaPaginada_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VeiculoRepository repositorio = new VeiculoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaFrotaPaginada(null, null, null, null, 0, 20).ToQueryString();

            AfirmarVisaoComLocadora(sql);
        }

        [Fact]
        public void ConsultaVeiculoAtivo_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VeiculoFotoRepository repositorio = new VeiculoFotoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaVeiculoAtivo(IdVeiculo).ToQueryString();
            string sqlDeHoje = EsperadoVeiculoAtivo(db, IdVeiculo).ToQueryString();

            AfirmarMesmoSql(sqlDeHoje, sql);
        }

        [Fact]
        public void ConsultaVeiculoAtivo_Ligado_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VeiculoFotoRepository repositorio = new VeiculoFotoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaVeiculoAtivo(IdVeiculo).ToQueryString();

            AfirmarVisaoSemLocadora(sql);
        }

        [Fact]
        public void ConsultaFotosAtivasDoVeiculo_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            VeiculoFotoRepository repositorio = new VeiculoFotoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaFotosAtivasDoVeiculo(IdVeiculo).ToQueryString();
            string sqlDeHoje = EsperadoFotosAtivas(db, IdVeiculo).ToQueryString();

            AfirmarMesmoSql(sqlDeHoje, sql);
            Assert.Contains(FiltroDeLocadora, sql);
        }

        [Fact]
        public void ConsultaFotosAtivasDoVeiculo_Ligado_TiraOFiltroDaFotoEDoVeiculo()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            VeiculoFotoRepository repositorio = new VeiculoFotoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaFotosAtivasDoVeiculo(IdVeiculo).ToQueryString();

            AfirmarVisaoSemLocadora(sql);
        }

        [Fact]
        public void ConsultaFotosAtivasDoVeiculo_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VeiculoFotoRepository repositorio = new VeiculoFotoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaFotosAtivasDoVeiculo(IdVeiculo).ToQueryString();

            AfirmarVisaoComLocadora(sql);
        }

        [Fact]
        public void ConsultaLocacoesEmAndamento_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaLocacoesEmAndamento().ToQueryString();
            string sqlDeHoje = db.Locacoes.AsNoTracking()
                .Where(x => x.DisabledAt == null && x.Status == StatusLocacao.EM_ANDAMENTO)
                .ToQueryString();

            AfirmarMesmoSql(sqlDeHoje, sql);
        }

        [Fact]
        public void ConsultaLocacoesEmAndamento_Ligado_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaLocacoesEmAndamento().ToQueryString());
        }

        [Fact]
        public void ConsultaLocacoesEmAndamento_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaLocacoesEmAndamento().ToQueryString());
        }

        [Fact]
        public void ConsultaDevolucoesPrevistas_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaDevolucoesPrevistas(InicioDia, FimDia).ToQueryString();
            string sqlDeHoje = EsperadoDevolucoesPrevistas(db, InicioDia, FimDia).ToQueryString();

            AfirmarMesmoSql(sqlDeHoje, sql);
        }

        [Fact]
        public void ConsultaDevolucoesPrevistas_Ligado_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaDevolucoesPrevistas(InicioDia, FimDia).ToQueryString());
        }

        [Fact]
        public void ConsultaDevolucoesPrevistas_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaDevolucoesPrevistas(InicioDia, FimDia).ToQueryString());
        }

        [Fact]
        public void ConsultaVeiculosCadastradosNoMes_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaVeiculosCadastradosNoMes(InicioDia, FimDia).ToQueryString();
            string sqlDeHoje = EsperadoCadastradosNoMes(db, InicioDia, FimDia).ToQueryString();

            AfirmarMesmoSql(sqlDeHoje, sql);
        }

        [Fact]
        public void ConsultaVeiculosCadastradosNoMes_Ligado_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaVeiculosCadastradosNoMes(InicioDia, FimDia).ToQueryString());
        }

        [Fact]
        public void ConsultaVeiculosCadastradosNoMes_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaVeiculosCadastradosNoMes(InicioDia, FimDia).ToQueryString());
        }

        [Fact]
        public void ConsultaFrotaPorSituacao_Desligado_MantemOFiltroDaLocadora()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            Assert.Contains(FiltroDeLocadora, repositorio.ConsultaFrotaPorSituacao().ToQueryString());
        }

        [Fact]
        public void ConsultaFrotaPorSituacao_Ligado_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaFrotaPorSituacao().ToQueryString());
        }

        [Fact]
        public void ConsultaFrotaPorSituacao_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaFrotaPorSituacao().ToQueryString());
        }

        [Fact]
        public void ConsultaReceitaDoPeriodo_Desligado_MantemOFiltroDaLocadora()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            Assert.Contains(FiltroDeLocadora, repositorio.ConsultaReceitaDoPeriodo(Inicio, FimExclusivo).ToQueryString());
        }

        [Fact]
        public void ConsultaReceitaDoPeriodo_Ligado_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaReceitaDoPeriodo(Inicio, FimExclusivo).ToQueryString());
        }

        [Fact]
        public void ConsultaReceitaDoPeriodo_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaReceitaDoPeriodo(Inicio, FimExclusivo).ToQueryString());
        }

        [Fact]
        public void ConsultaAReceber_Ligado_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaAReceber(FimExclusivo).ToQueryString());
        }

        [Fact]
        public void ConsultaEmAtraso_Ligado_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaEmAtraso(FimExclusivo).ToQueryString());
        }

        [Fact]
        public void ConsultaAReceber_Desligado_MantemOFiltroDaLocadora()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            Assert.Contains(FiltroDeLocadora, repositorio.ConsultaAReceber(FimExclusivo).ToQueryString());
        }

        [Fact]
        public void ConsultaAReceber_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaAReceber(FimExclusivo).ToQueryString());
        }

        [Fact]
        public void ConsultaEmAtraso_Desligado_MantemOFiltroDaLocadora()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelRepository repositorio = new PainelRepository(db, new FakeLogService());

            Assert.Contains(FiltroDeLocadora, repositorio.ConsultaEmAtraso(FimExclusivo).ToQueryString());
        }

        [Fact]
        public void ConsultaVeiculoAtivo_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            VeiculoFotoRepository repositorio = new VeiculoFotoRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaVeiculoAtivo(IdVeiculo).ToQueryString());
        }

        /// <summary>Visao ligada sem locadora: sem o filtro do contexto, com operadora e locadora desativada fora.</summary>
        private static void AfirmarVisaoSemLocadora(string sql)
        {
            AfirmacoesVisaoPlataformaSql.AfirmarVisaoSemLocadora(sql);
        }

        /// <summary>Visao ligada com a locadora escolhida: afirmacao comum (id amarrado a id_empresa, operadora negada e desativacao).</summary>
        private static void AfirmarVisaoComLocadora(string sql)
        {
            AfirmacoesVisaoPlataformaSql.AfirmarVisaoComLocadora(sql, IdLocadoraEscolhida);
        }

        /// <summary>Consulta de hoje do veiculo por id (sem o helper), com os mesmos nomes de parametro do repositorio.</summary>
        private static IQueryable<Veiculo> EsperadoVeiculoPorId(AutoViaDbContext db, int idVeiculo)
        {
            return db.Veiculos.AsNoTracking()
                .Include(x => x.Categoria)
                .Include(x => x.Empresa)
                .Where(x => x.IdVeiculo == idVeiculo && x.DisabledAt == null);
        }

        /// <summary>Consulta de hoje do veiculo ativo (sem o helper), com o mesmo nome de parametro do repositorio.</summary>
        private static IQueryable<Veiculo> EsperadoVeiculoAtivo(AutoViaDbContext db, int idVeiculo)
        {
            return db.Veiculos.Where(x => x.IdVeiculo == idVeiculo && x.DisabledAt == null);
        }

        /// <summary>Consulta de hoje das fotos ativas do veiculo (sem o helper), com o mesmo nome de parametro do repositorio.</summary>
        private static IQueryable<VeiculoFoto> EsperadoFotosAtivas(AutoViaDbContext db, int idVeiculo)
        {
            return db.VeiculoFotos.Where(x => x.IdVeiculo == idVeiculo && x.DisabledAt == null);
        }

        /// <summary>Consulta de hoje das devolucoes previstas (sem o helper), com os mesmos nomes de parametro do repositorio.</summary>
        private static IQueryable<Locacao> EsperadoDevolucoesPrevistas(AutoViaDbContext db, DateTime inicioDia, DateTime fimDia)
        {
            return db.Locacoes.AsNoTracking()
                .Where(x => x.DisabledAt == null
                    && x.Status == StatusLocacao.EM_ANDAMENTO
                    && x.DataDevolucaoPrevista >= inicioDia
                    && x.DataDevolucaoPrevista < fimDia);
        }

        /// <summary>Consulta de hoje dos veiculos cadastrados no mes (sem o helper), com os mesmos nomes de parametro do repositorio.</summary>
        private static IQueryable<Veiculo> EsperadoCadastradosNoMes(AutoViaDbContext db, DateTime inicioMes, DateTime fimExclusivoMes)
        {
            return db.Veiculos.AsNoTracking()
                .Where(x => x.DisabledAt == null && x.CreatedAt >= inicioMes && x.CreatedAt < fimExclusivoMes);
        }

        /// <summary>
        /// Mesmo SQL, desconsiderando os comentarios de valor de parametro (-- @nome='valor') que o ToQueryString
        /// acrescenta quando o valor vem de parametro do metodo. O texto da consulta e o que conta.
        /// </summary>
        private static void AfirmarMesmoSql(string esperado, string obtido)
        {
            Assert.Equal(SemComentariosDeParametro(esperado), SemComentariosDeParametro(obtido));
        }

        private static string SemComentariosDeParametro(string sql)
        {
            string[] linhas = sql.Split(new string[] { "\r\n", "\n" }, StringSplitOptions.None);

            return string.Join("\n", linhas.Where(linha => !linha.StartsWith("-- @", StringComparison.Ordinal)));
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
