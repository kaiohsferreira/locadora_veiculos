using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Linq.Expressions;
using System.Reflection;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL das consultas de alugueis da area da plataforma (ToQueryString, sem banco). Asserções EXATAS do WHERE: a base de reservas
    /// e a de locacoes tem so o filtro de operadora fora e disabled_at nulo no registro e na locadora; o filtro de locadora e de
    /// periodo entra depois; EM_ANDAMENTO e ATRASADA tem clausulas diferentes. Projecoes: placa so no detalhe. A base e a projecao
    /// sao privadas, por isso o teste as chama por reflexao: o SQL e o mesmo que o metodo publico executa.
    /// </summary>
    public class PlataformaAluguelConsultasSqlTests
    {
        private const string ParametroEmpresa = "ef_filter__IdEmpresaContexto";
        private const string NomeBaseReservas = "ConsultaReservasParaPlataforma";
        private const string NomeBaseLocacoes = "ConsultaLocacoesParaPlataforma";
        private const string NomeFiltroReservas = "AplicarFiltroReservas";
        private const string NomeFiltroLocacoes = "AplicarFiltroLocacoes";
        private const string NomeProjecaoReservaLinha = "ProjetarReservaLinha";
        private const string NomeProjecaoReservaDetalhe = "ProjetarReservaDetalhe";
        private const string NomeProjecaoLocacaoLinha = "ProjetarLocacaoLinha";
        private const string NomeProjecaoLocacaoDetalhe = "ProjetarLocacaoDetalhe";
        private const string WhereBaseReservas = "r.disabled_at is null and not (e.operadora) and e.disabled_at is null";
        private const string WhereBaseLocacoes = "l.disabled_at is null and not (e.operadora) and e.disabled_at is null";
        private const string PredicadoAtrasadaLocacao = "l.status = 'atrasada' or (l.status = 'em_andamento' and date_trunc('day', l.data_devolucao_prevista) + l.data_retirada::time < @valor)";
        private const string ColunaCpf = "cpf";
        private const string ColunaEmail = "email";
        private const string ColunaTelefone = "telefone";
        private const string ColunaCliente = "id_cliente";
        private const string ColunaPlacaDoVeiculo = "v.placa";
        private const string ColunaKmSaida = "km_saida";
        private const string ColunaKmChegada = "km_chegada";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        /// <summary>Trecho depois do WHERE do SQL (minusculas), ou vazio quando nao ha WHERE.</summary>
        private static string Onde(string sqlMinusculo)
        {
            string linha = sqlMinusculo.Replace("\r\n", " ").Replace("\n", " ");
            int inicio = linha.IndexOf(" where ", StringComparison.Ordinal);

            return inicio < 0 ? string.Empty : linha.Substring(inicio + " where ".Length);
        }

        [Fact]
        public void BaseDeReservas_WhereExato_OperadoraForaELixeiraForaNoRegistroENaLocadora()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(db, new FakeLogService());

            string sql = SqlDaBase<Reserva>(NomeBaseReservas, repositorio).ToLowerInvariant();

            Assert.DoesNotContain(ParametroEmpresa, sql);
            Assert.Contains("from reserva as r", sql);
            Assert.Contains("inner join veiculo as v on r.id_veiculo = v.id_veiculo", sql);
            Assert.Contains("inner join empresa as e on v.id_empresa = e.id_empresa", sql);
            Assert.Equal(WhereBaseReservas, Onde(sql));
        }

        [Fact]
        public void BaseDeLocacoes_WhereExato_OperadoraForaELixeiraForaNoRegistroENaLocadora()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(db, new FakeLogService());

            string sql = SqlDaBase<Locacao>(NomeBaseLocacoes, repositorio).ToLowerInvariant();

            Assert.DoesNotContain(ParametroEmpresa, sql);
            Assert.Contains("from locacao as l", sql);
            Assert.Contains("inner join veiculo as v on l.id_veiculo = v.id_veiculo", sql);
            Assert.Contains("inner join empresa as e on v.id_empresa = e.id_empresa", sql);
            Assert.Equal(WhereBaseLocacoes, Onde(sql));
        }

        [Fact]
        public void Linha_DaReserva_NaoLevaPlacaNemCliente()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(db, new FakeLogService());

            string sql = SqlDaProjecao<Reserva, PlataformaReservaLinha>(NomeBaseReservas, NomeProjecaoReservaLinha, repositorio).ToLowerInvariant();

            Assert.DoesNotContain(ColunaPlacaDoVeiculo, sql);
            Assert.DoesNotContain(ColunaCliente, sql);
            Assert.DoesNotContain(ColunaCpf, sql);
            Assert.DoesNotContain(ColunaEmail, sql);
            Assert.DoesNotContain(ColunaTelefone, sql);
        }

        /// <summary>A placa so existe no detalhe: a projecao de detalhe da reserva a leva, pela coluna do veiculo.</summary>
        [Fact]
        public void Detalhe_DaReserva_LevaAPlacaDoVeiculo()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(db, new FakeLogService());

            string sql = SqlDaProjecao<Reserva, PlataformaReservaDetalheLinha>(NomeBaseReservas, NomeProjecaoReservaDetalhe, repositorio).ToLowerInvariant();

            Assert.Contains(ColunaPlacaDoVeiculo, sql);
        }

        [Fact]
        public void Linha_DaLocacao_NaoLevaPlacaQuilometragemNemCliente()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(db, new FakeLogService());

            string sql = SqlDaProjecao<Locacao, PlataformaLocacaoLinha>(NomeBaseLocacoes, NomeProjecaoLocacaoLinha, repositorio).ToLowerInvariant();

            Assert.DoesNotContain(ColunaPlacaDoVeiculo, sql);
            Assert.DoesNotContain(ColunaKmSaida, sql);
            Assert.DoesNotContain(ColunaKmChegada, sql);
            Assert.DoesNotContain(ColunaCliente, sql);
            Assert.DoesNotContain(ColunaCpf, sql);
            Assert.DoesNotContain(ColunaEmail, sql);
        }

        /// <summary>O detalhe da locacao leva a placa do veiculo e a quilometragem (so o detalhe).</summary>
        [Fact]
        public void Detalhe_DaLocacao_LevaPlacaEQuilometragem()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(db, new FakeLogService());

            string sql = SqlDaProjecao<Locacao, PlataformaLocacaoDetalheLinha>(NomeBaseLocacoes, NomeProjecaoLocacaoDetalhe, repositorio).ToLowerInvariant();

            Assert.Contains(ColunaPlacaDoVeiculo, sql);
            Assert.Contains("l." + ColunaKmSaida, sql);
            Assert.Contains("l." + ColunaKmChegada, sql);
            Assert.DoesNotContain(ColunaCpf, sql);
            Assert.DoesNotContain(ColunaEmail, sql);
        }

        /// <summary>Locadora e periodo entram DEPOIS do WHERE base: o WHERE comeca com o da base e acrescenta a locadora e o intervalo da data da reserva.</summary>
        [Fact]
        public void FiltroDeReservas_ComLocadoraEPeriodo_EntramDepoisDoWhereDaBase()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(db, new FakeLogService());
            PlataformaReservaConsulta consulta = new PlataformaReservaConsulta
            {
                IdLocadora = 5,
                De = new DateOnly(2026, 1, 1),
                Ate = new DateOnly(2026, 1, 31),
                Quantidade = 20
            };

            string where = Onde(SqlDoFiltroReservas(repositorio, consulta, true).ToLowerInvariant());

            Assert.StartsWith(WhereBaseReservas + " and v.id_empresa = @idlocadora and ", where);
            Assert.Contains("r.data_reserva >= ", where);
            Assert.Contains(" and r.data_reserva < ", where);
            Assert.DoesNotContain(ParametroEmpresa, where);
        }

        /// <summary>Sem incluir a situacao (contagem por situacao), o WHERE e exatamente o da base; com ela, o WHERE comeca com o da base e acrescenta o status.</summary>
        [Fact]
        public void FiltroDeReservas_SemIncluirSituacao_WhereEExatamenteODaBase()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(db, new FakeLogService());
            PlataformaReservaConsulta consulta = new PlataformaReservaConsulta
            {
                Situacao = StatusReserva.CANCELADA,
                Quantidade = 20
            };

            string comSituacao = Onde(SqlDoFiltroReservas(repositorio, consulta, true).ToLowerInvariant());
            string semSituacao = Onde(SqlDoFiltroReservas(repositorio, consulta, false).ToLowerInvariant());

            Assert.Equal(WhereBaseReservas, semSituacao);
            Assert.StartsWith(WhereBaseReservas + " and ", comSituacao);
            Assert.Contains("r.status", comSituacao);
        }

        /// <summary>ATRASADA usa o predicado da regra: o status gravado OU a previsao passada com a hora, com o agora da consulta como parametro.</summary>
        [Fact]
        public void FiltroDeLocacoes_Atrasada_UsaOPredicadoDaRegra()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(db, new FakeLogService());
            PlataformaLocacaoConsulta consulta = new PlataformaLocacaoConsulta
            {
                Situacao = StatusLocacao.ATRASADA,
                Agora = new DateTime(2026, 6, 1, 10, 0, 0),
                Quantidade = 20
            };

            string where = Onde(SqlDoFiltroLocacoes(repositorio, consulta, true).ToLowerInvariant());

            Assert.Contains(PredicadoAtrasadaLocacao, where);
            Assert.DoesNotContain("in (", where);
        }

        /// <summary>EM_ANDAMENTO e uma lista fechada de dois status (inclui as atrasadas gravadas) e NAO usa a data prevista.</summary>
        [Fact]
        public void FiltroDeLocacoes_EmAndamento_ListaDoisStatusESemDataPrevista()
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(db, new FakeLogService());
            PlataformaLocacaoConsulta consulta = new PlataformaLocacaoConsulta
            {
                Situacao = StatusLocacao.EM_ANDAMENTO,
                Agora = new DateTime(2026, 6, 1, 10, 0, 0),
                Quantidade = 20
            };

            string where = Onde(SqlDoFiltroLocacoes(repositorio, consulta, true).ToLowerInvariant());

            Assert.Contains("l.status in ('em_andamento', 'atrasada')", where);
            Assert.DoesNotContain("date_trunc", where);
            Assert.DoesNotContain(PredicadoAtrasadaLocacao, where);
        }

        private static string SqlDaBase<TEntidade>(string nomeBase, PlataformaAluguelRepository repositorio) where TEntidade : class
        {
            MethodInfo metodo = typeof(PlataformaAluguelRepository).GetMethod(nomeBase, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<TEntidade> consulta = (IQueryable<TEntidade>)metodo.Invoke(repositorio, new object[0])!;

            return consulta.ToQueryString();
        }

        /// <summary>Base privada -> projecao privada (a mesma que o publico usa no Select) -> SQL.</summary>
        private static string SqlDaProjecao<TEntidade, TResultado>(string nomeBase, string nomeProjecao, PlataformaAluguelRepository repositorio) where TEntidade : class
        {
            MethodInfo metodoBase = typeof(PlataformaAluguelRepository).GetMethod(nomeBase, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<TEntidade> consultaBase = (IQueryable<TEntidade>)metodoBase.Invoke(repositorio, new object[0])!;
            MethodInfo metodoProjecao = typeof(PlataformaAluguelRepository).GetMethod(nomeProjecao, BindingFlags.NonPublic | BindingFlags.Static)!;
            Expression<Func<TEntidade, TResultado>> projecao = (Expression<Func<TEntidade, TResultado>>)metodoProjecao.Invoke(null, new object[0])!;
            IQueryable<TResultado> consulta = consultaBase.Select(projecao);

            return consulta.ToQueryString();
        }

        /// <summary>SQL do filtro de reservas (AplicarFiltroReservas) sobre a base privada.</summary>
        private static string SqlDoFiltroReservas(PlataformaAluguelRepository repositorio, PlataformaReservaConsulta consulta, bool incluirSituacao)
        {
            MethodInfo metodoBase = typeof(PlataformaAluguelRepository).GetMethod(NomeBaseReservas, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<Reserva> consultaBase = (IQueryable<Reserva>)metodoBase.Invoke(repositorio, new object[0])!;
            MethodInfo metodoFiltro = typeof(PlataformaAluguelRepository).GetMethod(NomeFiltroReservas, BindingFlags.NonPublic | BindingFlags.Static)!;
            IQueryable<Reserva> filtrada = (IQueryable<Reserva>)metodoFiltro.Invoke(null, new object[] { consultaBase, consulta, incluirSituacao })!;

            return filtrada.ToQueryString();
        }

        /// <summary>SQL do filtro de locacoes (AplicarFiltroLocacoes) sobre a base privada.</summary>
        private static string SqlDoFiltroLocacoes(PlataformaAluguelRepository repositorio, PlataformaLocacaoConsulta consulta, bool incluirSituacao)
        {
            MethodInfo metodoBase = typeof(PlataformaAluguelRepository).GetMethod(NomeBaseLocacoes, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<Locacao> consultaBase = (IQueryable<Locacao>)metodoBase.Invoke(repositorio, new object[0])!;
            MethodInfo metodoFiltro = typeof(PlataformaAluguelRepository).GetMethod(NomeFiltroLocacoes, BindingFlags.NonPublic | BindingFlags.Static)!;
            IQueryable<Locacao> filtrada = (IQueryable<Locacao>)metodoFiltro.Invoke(null, new object[] { consultaBase, consulta, incluirSituacao })!;

            return filtrada.ToQueryString();
        }

        private static AutoViaDbContext CriarDb()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            return new AutoViaDbContext(Opcoes, contexto);
        }
    }
}
