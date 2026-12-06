using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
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
    /// SQL por ToQueryString das consultas nomeadas da visao da plataforma nos repositorios de clientes, locacao e painel (B2).
    /// Desligado, cada consulta sai igual a de hoje (a mesma montagem sem o helper). Ligado sem locadora, tira o filtro da
    /// locadora do contexto e acrescenta a operadora e a desativacao da empresa. Ligado com locadora, alem disso, entra o id
    /// escolhido. Sem banco: so a montagem da consulta. O detalhe da locacao (ConsultaLocacaoParaDetalhe, usada pelo
    /// FindByIdAsync) esta aqui; o FindByIdAsync em si so executa essa consulta.
    /// </summary>
    public class VisaoPlataformaRepositoriosSqlTests
    {
        private const int IdOperadora = 4242;
        private const int IdLocadoraDoContexto = 7;
        private const int IdLocadoraEscolhida = 5;
        private const int IdCliente = 3;
        private const int IdReserva = 12;
        private const int IdLocacao = 21;
        private const int IdFuncionario = 9;
        private const string FiltroDeLocadora = "ef_filter__IdEmpresaContexto";
        private const string TextoDaOperadora = "operadora";
        private const string TextoDaDesativacao = "disabled_at IS NULL";
        private const string ConexaoDeTeste = "Host=localhost;Database=autovia_modelo_teste";
        private const string ComentarioDeParametro = "-- @";

        private static readonly DateTime InicioDia = new DateTime(2026, 12, 4, 0, 0, 0);
        private static readonly DateTime FimDia = new DateTime(2026, 12, 5, 0, 0, 0);
        private static readonly DateTime Agora = new DateTime(2026, 12, 4, 10, 0, 0);
        // Alias da tabela de empresas no SQL do EF (e, e0, e1...): so a condicao da empresa casa, nunca a da propria entidade.
        private static readonly Regex OperadoraNegada = new Regex(@"NOT \(e\d*\.operadora\)");
        private static readonly Regex EmpresaDesativada = new Regex(@"\be\d*\.disabled_at IS NULL");
        private static readonly Regex NomeDeParametro = new Regex(@"@[A-Za-z_]\w*");

        // ---------- ClienteLocadoraRepository ----------

        [Fact]
        public void ConsultaFila_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            ClienteLocadoraRepository repositorio = new ClienteLocadoraRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaFila(null, null, null).ToQueryString();

            AfirmarMesmoSql(EsperadoFila(db).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaFila_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            ClienteLocadoraRepository repositorio = new ClienteLocadoraRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaFila(null, null, null).ToQueryString());
        }

        [Fact]
        public void ConsultaFila_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            ClienteLocadoraRepository repositorio = new ClienteLocadoraRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaFila(null, null, null).ToQueryString());
        }

        [Fact]
        public void ConsultaVinculosAtivosDoPar_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            ClienteLocadoraRepository repositorio = new ClienteLocadoraRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaVinculosAtivosDoPar(IdCliente, IdLocadoraDoContexto).ToQueryString();

            AfirmarMesmoSql(EsperadoVinculosDoPar(db, IdCliente, IdLocadoraDoContexto).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaVinculosAtivosDoPar_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            ClienteLocadoraRepository repositorio = new ClienteLocadoraRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaVinculosAtivosDoPar(IdCliente, IdLocadoraDoContexto).ToQueryString());
        }

        [Fact]
        public void ConsultaVinculosAtivosDoPar_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            ClienteLocadoraRepository repositorio = new ClienteLocadoraRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaVinculosAtivosDoPar(IdCliente, IdLocadoraDoContexto).ToQueryString());
        }

        // ---------- LocacaoRepository ----------

        [Fact]
        public void ConsultaReservaParaRetirada_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaReservaParaRetirada(IdReserva).ToQueryString();

            AfirmarMesmoSql(EsperadoReservaParaRetirada(db, repositorio, IdReserva).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaReservaParaRetirada_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaReservaParaRetirada(IdReserva).ToQueryString());
        }

        [Fact]
        public void ConsultaReservaParaRetirada_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaReservaParaRetirada(IdReserva).ToQueryString());
        }

        [Fact]
        public void ConsultaDevolucoesPendentes_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaDevolucoesPendentes(false, Agora).ToQueryString();

            AfirmarMesmoSql(EsperadoDevolucoesPendentes(db).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaDevolucoesPendentes_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaDevolucoesPendentes(false, Agora).ToQueryString());
        }

        [Fact]
        public void ConsultaDevolucoesPendentes_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaDevolucoesPendentes(false, Agora).ToQueryString());
        }

        [Fact]
        public void ConsultaLocacaoParaDetalhe_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaLocacaoParaDetalhe(IdLocacao).ToQueryString();

            AfirmarMesmoSql(EsperadoDetalheLocacao(db, IdLocacao).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaLocacaoParaDetalhe_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaLocacaoParaDetalhe(IdLocacao).ToQueryString());
        }

        [Fact]
        public void ConsultaLocacaoParaDetalhe_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            LocacaoRepository repositorio = new LocacaoRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaLocacaoParaDetalhe(IdLocacao).ToQueryString());
        }

        // ---------- PainelOperacionalRepository ----------

        [Fact]
        public void ConsultaReservasDoDia_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaReservasDoDia(InicioDia, FimDia).ToQueryString();

            AfirmarMesmoSql(EsperadoReservasDoDia(db, InicioDia, FimDia).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaReservasDoDia_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaReservasDoDia(InicioDia, FimDia).ToQueryString());
        }

        [Fact]
        public void ConsultaReservasDoDia_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaReservasDoDia(InicioDia, FimDia).ToQueryString());
        }

        [Fact]
        public void ConsultaLocacoesDoDia_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaLocacoesDoDia(InicioDia, FimDia).ToQueryString();

            AfirmarMesmoSql(EsperadoLocacoesDoDia(db, InicioDia, FimDia).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaLocacoesDoDia_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaLocacoesDoDia(InicioDia, FimDia).ToQueryString());
        }

        [Fact]
        public void ConsultaLocacoesDoDia_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaLocacoesDoDia(InicioDia, FimDia).ToQueryString());
        }

        [Fact]
        public void ConsultaDevolucoesConcluidas_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());

            string sql = repositorio.ConsultaDevolucoesConcluidas(InicioDia, FimDia).ToQueryString();

            AfirmarMesmoSql(EsperadoDevolucoesConcluidas(db, InicioDia, FimDia).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaDevolucoesConcluidas_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());

            AfirmarVisaoSemLocadora(repositorio.ConsultaDevolucoesConcluidas(InicioDia, FimDia).ToQueryString());
        }

        [Fact]
        public void ConsultaDevolucoesConcluidas_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());

            AfirmarVisaoComLocadora(repositorio.ConsultaDevolucoesConcluidas(InicioDia, FimDia).ToQueryString());
        }

        [Fact]
        public void ConsultaLocacoesSemVistoriaEntrada_Desligado_SqlIgualAoDeHoje()
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());
            List<int> idsLocacoes = new List<int> { 1, 2 };

            string sql = repositorio.ConsultaLocacoesSemVistoriaEntrada(idsLocacoes).ToQueryString();

            AfirmarMesmoSql(EsperadoSemVistoriaEntrada(db, idsLocacoes).ToQueryString(), sql);
        }

        [Fact]
        public void ConsultaLocacoesSemVistoriaEntrada_LigadoSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacao()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, null));
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());
            List<int> idsLocacoes = new List<int> { 1, 2 };

            AfirmarVisaoSemLocadora(repositorio.ConsultaLocacoesSemVistoriaEntrada(idsLocacoes).ToQueryString());
        }

        [Fact]
        public void ConsultaLocacoesSemVistoriaEntrada_LigadoComLocadora_EntraOIdEscolhido()
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, IdLocadoraEscolhida));
            PainelOperacionalRepository repositorio = new PainelOperacionalRepository(db, new FakeLogService());
            List<int> idsLocacoes = new List<int> { 1, 2 };

            AfirmarVisaoComLocadora(repositorio.ConsultaLocacoesSemVistoriaEntrada(idsLocacoes).ToQueryString());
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
        /// @p. O EF nomeia a variavel capturada pelo proprio closure, entao o nome muda entre o metodo do repositorio e a
        /// montagem de teste; a estrutura da consulta (tabelas, colunas, filtros, joins e ordem) e o que conta.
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

        // Consultas de hoje, sem o helper, com os mesmos nomes de parametro dos repositorios (o SQL depende deles).

        private static IQueryable<AutoVia.Core.Entities.PgSql.ClienteLocadora> EsperadoFila(AutoViaDbContext db)
        {
            return db.ClientesLocadoras.AsNoTracking()
                .Where(x => x.DisabledAt == null
                    && x.Cliente.DisabledAt == null
                    && x.IdClienteLocadora == db.ClientesLocadoras
                        .Where(y => y.DisabledAt == null && y.IdCliente == x.IdCliente && y.IdEmpresa == x.IdEmpresa)
                        .Min(y => y.IdClienteLocadora));
        }

        private static IQueryable<AutoVia.Core.Entities.PgSql.ClienteLocadora> EsperadoVinculosDoPar(AutoViaDbContext db, int idCliente, int idEmpresa)
        {
            return db.ClientesLocadoras
                .Where(x => x.DisabledAt == null && x.IdCliente == idCliente && x.IdEmpresa == idEmpresa);
        }

        private static IQueryable<Reserva> EsperadoReservaParaRetirada(AutoViaDbContext db, LocacaoRepository repositorio, int idReserva)
        {
            return repositorio.ConsultaReservaAtiva(idReserva)
                .AsNoTracking()
                .Where(x => x.Cliente.DisabledAt == null && x.Veiculo.DisabledAt == null)
                .Include(x => x.Veiculo)
                .Include(x => x.Veiculo)
                    .ThenInclude(x => x.Categoria)
                .Include(x => x.Veiculo)
                    .ThenInclude(x => x.Empresa)
                .Include(x => x.Veiculo)
                    .ThenInclude(x => x.Fotos.Where(foto => foto.DisabledAt == null).OrderBy(foto => foto.Ordem).ThenBy(foto => foto.IdVeiculoFoto).Take(ConstantsValues.QuantidadeFotoCapaPorVeiculo))
                .Include(x => x.Cliente)
                    .ThenInclude(x => x.Locadoras.Where(v => v.DisabledAt == null))
                .Include(x => x.Locacoes.Where(l => l.DisabledAt == null));
        }

        /// <summary>Detalhe de hoje (FindByIdAsync antes da visao): a locacao ativa pelo id, sem nenhum include.</summary>
        private static IQueryable<Locacao> EsperadoDetalheLocacao(AutoViaDbContext db, int idLocacao)
        {
            return db.Locacoes.AsNoTracking()
                .Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null);
        }

        private static IQueryable<Locacao> EsperadoDevolucoesPendentes(AutoViaDbContext db)
        {
            StatusLocacao[] statusAbertos = RegrasStatusVeiculo.StatusLocacoesEmAberto();

            return db.Locacoes.AsNoTracking()
                .Where(locacao => locacao.DisabledAt == null && statusAbertos.Contains(locacao.Status));
        }

        private static IQueryable<Reserva> EsperadoReservasDoDia(AutoViaDbContext db, DateTime inicioDoDia, DateTime inicioDoProximoDia)
        {
            return db.Reservas.AsNoTracking()
                .Where(reserva => reserva.DisabledAt == null
                    && (reserva.Status == StatusReserva.ATIVA || reserva.Status == StatusReserva.CONFIRMADA)
                    && ((reserva.DataRetiradaPrevista >= inicioDoDia && reserva.DataRetiradaPrevista < inicioDoProximoDia)
                        || (reserva.DataDevolucaoPrevista >= inicioDoDia && reserva.DataDevolucaoPrevista < inicioDoProximoDia)));
        }

        private static IQueryable<Locacao> EsperadoLocacoesDoDia(AutoViaDbContext db, DateTime inicioDoDia, DateTime inicioDoProximoDia)
        {
            StatusLocacao[] statusAbertos = RegrasStatusVeiculo.StatusLocacoesEmAberto();

            return db.Locacoes.AsNoTracking()
                .Where(locacao => locacao.DisabledAt == null
                    && statusAbertos.Contains(locacao.Status)
                    && ((locacao.DataRetirada >= inicioDoDia && locacao.DataRetirada < inicioDoProximoDia)
                        || (locacao.DataDevolucaoPrevista >= inicioDoDia && locacao.DataDevolucaoPrevista < inicioDoProximoDia)));
        }

        private static IQueryable<Locacao> EsperadoDevolucoesConcluidas(AutoViaDbContext db, DateTime inicioDoDia, DateTime inicioDoProximoDia)
        {
            return db.Locacoes.AsNoTracking()
                .Where(locacao => locacao.DisabledAt == null
                    && locacao.Status == StatusLocacao.FINALIZADA
                    && locacao.DataDevolucaoEfetiva != null
                    && locacao.DataDevolucaoEfetiva >= inicioDoDia
                    && locacao.DataDevolucaoEfetiva < inicioDoProximoDia);
        }

        private static IQueryable<int> EsperadoSemVistoriaEntrada(AutoViaDbContext db, IReadOnlyCollection<int> idsLocacoes)
        {
            return db.Locacoes.AsNoTracking()
                .Where(locacao => idsLocacoes.Contains(locacao.IdLocacao)
                    && locacao.DisabledAt == null
                    && !db.Vistorias.Any(vistoria => vistoria.IdLocacao == locacao.IdLocacao
                        && vistoria.DisabledAt == null
                        && vistoria.Tipo == TipoVistoria.ENTRADA))
                .Select(locacao => locacao.IdLocacao);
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
