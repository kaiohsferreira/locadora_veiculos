using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Conferencia, pelo SQL gerado (ToQueryString, sem banco), da consulta dos periodos das locacoes recebidas (duracao media da
    /// tela 10): DISTINCT sobre a projecao em id, retirada e devolucao prevista; filtro "Empresa" do contexto; PAGO; sem caucao;
    /// so cobrancas de locacao (id_locacao nao nulo); locacao e cobranca nao desativadas. Duas locadoras: cada SQL sai com o seu id.
    /// </summary>
    public class PeriodosLocacoesRecebidasSqlTests
    {
        private const string ParametroDoContexto = "@ef_filter__IdEmpresaContexto";
        private const string GuardaFalsa = "='False'";
        private const string Distinct = "DISTINCT";
        private const string StatusPago = "status = 'PAGO'";
        private const string TipoSemCaucao = "tipo <> 'CAUCAO'";
        private const string DataDoPagamentoNoWhere = "data_pagamento";
        private const string OrigemLocacao = "p.id_locacao IS NOT NULL";
        /// <summary>Cobranca nao desativada (alias p, a tabela pagamento).</summary>
        private const string CobrancaNaoDesativada = "p.disabled_at IS NULL";

        /// <summary>
        /// Locacao de origem nao desativada (alias s, a subconsulta da locacao com a locadora): o filtro da base e o da locacao, com
        /// o id_locacao nao nulo na mesma condicao. Se ele sumir, esta asserção reprova.
        /// </summary>
        private const string LocacaoNaoDesativada = "s.id_locacao IS NOT NULL AND s.disabled_at IS NULL";
        private const string ColunaIdLocacao = "id_locacao";
        private const string ColunaDataRetirada = "data_retirada";
        private const string ColunaDataDevolucaoPrevista = "data_devolucao_prevista";
        private const string InicioDoFrom = "FROM";
        private const int EmpresaA = 4242;
        private const int EmpresaB = 7373;
        private const int IdOperadora = 4343;
        private const int IdLocadoraEscolhida = 5;
        private const string TextoDaOperadora = "operadora";
        private const string TextoDaDesativacao = "disabled_at IS NULL";

        private static readonly DateOnly De = new DateOnly(2026, 11, 1);
        private static readonly DateOnly Ate = new DateOnly(2026, 11, 30);

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        /// <summary>Repositorio do painel financeiro sobre um contexto de empresa real (id 0 = sem contexto).</summary>
        private static PainelFinanceiroRepository CriarRepositorio(int idEmpresa)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            if (idEmpresa > 0)
            {
                contexto.Definir(idEmpresa, 1, CargoFuncionario.ADMINISTRADOR, false);
            }

            AutoViaDbContext db = new AutoViaDbContext(Opcoes, contexto);

            return new PainelFinanceiroRepository(db, new FakeLogService());
        }

        /// <summary>Clausula SELECT (a projecao): do inicio ate o FROM.</summary>
        private static string ClausulaSelect(string sql)
        {
            int posicao = sql.IndexOf(InicioDoFrom, StringComparison.Ordinal);

            return posicao >= 0 ? sql.Substring(0, posicao) : sql;
        }

        [Fact]
        public void Consulta_TemDistinctSobreAProjecaoComOIdDaLocacao()
        {
            string sql = CriarRepositorio(EmpresaA).ConsultaPeriodosLocacoesRecebidas(De, Ate).ToQueryString();
            string select = ClausulaSelect(sql);

            Assert.Contains(Distinct, select);
            Assert.Contains(ColunaIdLocacao, select);
            Assert.Contains(ColunaDataRetirada, select);
            Assert.Contains(ColunaDataDevolucaoPrevista, select);
        }

        [Fact]
        public void Consulta_TemOFiltroDaLocadoraEAsRegrasDoRecebidoDeLocacao()
        {
            string sql = CriarRepositorio(EmpresaA).ConsultaPeriodosLocacoesRecebidas(De, Ate).ToQueryString();
            Assert.Contains($"{ParametroDoContexto}='{EmpresaA}'", sql);
            Assert.Contains(StatusPago, sql);
            Assert.Contains(TipoSemCaucao, sql);
            Assert.Contains(DataDoPagamentoNoWhere, sql);
            Assert.Contains(OrigemLocacao, sql);
            Assert.Contains(CobrancaNaoDesativada, sql);
            Assert.Contains(LocacaoNaoDesativada, sql);
        }

        [Fact]
        public void Consulta_DuasLocadoras_CadaSqlSaiSoComOIdDaSuaEmpresa()
        {
            string sqlA = CriarRepositorio(EmpresaA).ConsultaPeriodosLocacoesRecebidas(De, Ate).ToQueryString();
            string sqlB = CriarRepositorio(EmpresaB).ConsultaPeriodosLocacoesRecebidas(De, Ate).ToQueryString();

            Assert.Contains($"{ParametroDoContexto}='{EmpresaA}'", sqlA);
            Assert.Contains($"{ParametroDoContexto}='{EmpresaB}'", sqlB);
            Assert.DoesNotContain($"'{EmpresaB}'", sqlA);
            Assert.DoesNotContain($"'{EmpresaA}'", sqlB);
        }

        [Fact]
        public void SemContexto_OFiltroFechaTudo()
        {
            string sql = CriarRepositorio(0).ConsultaPeriodosLocacoesRecebidas(De, Ate).ToQueryString();

            Assert.Contains(GuardaFalsa, sql);
        }

        [Fact]
        public void VisaoLigadaSemLocadora_TiraOFiltroEAcrescentaOperadoraEDesativacaoDaEmpresa()
        {
            string desligado = CriarRepositorio(EmpresaA).ConsultaPeriodosLocacoesRecebidas(De, Ate).ToQueryString();
            string ligado = CriarRepositorioDaEquipe(null).ConsultaPeriodosLocacoesRecebidas(De, Ate).ToQueryString();

            Assert.DoesNotContain(ParametroDoContexto, ligado);
            Assert.Contains(TextoDaOperadora, ligado);
            Assert.True(ContarOcorrencias(ligado, TextoDaDesativacao) > ContarOcorrencias(desligado, TextoDaDesativacao));
        }

        [Fact]
        public void VisaoLigadaComLocadora_EntraOIdEscolhidoENaoTemAOperadora()
        {
            string ligado = CriarRepositorioDaEquipe(IdLocadoraEscolhida).ConsultaPeriodosLocacoesRecebidas(De, Ate).ToQueryString();

            Assert.DoesNotContain(ParametroDoContexto, ligado);
            Assert.Contains($"'{IdLocadoraEscolhida}'", ligado);
            Assert.Contains(TextoDaOperadora, ligado);
            Assert.Contains(TextoDaDesativacao, ligado);
        }

        /// <summary>Repositorio do painel financeiro com a visao da plataforma ligada (equipe AUTOVIA na operadora).</summary>
        private static PainelFinanceiroRepository CriarRepositorioDaEquipe(int? idLocadora)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(IdOperadora, 1, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);
            contexto.DefinirVisaoPlataforma(idLocadora);
            AutoViaDbContext db = new AutoViaDbContext(Opcoes, contexto);

            return new PainelFinanceiroRepository(db, new FakeLogService());
        }

        /// <summary>Quantas vezes o trecho aparece no texto.</summary>
        private static int ContarOcorrencias(string texto, string trecho)
        {
            return texto.Split(trecho, StringSplitOptions.None).Length - 1;
        }
    }
}
