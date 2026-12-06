using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Globalization;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// SQL por ToQueryString das consultas da visao da plataforma na manutencao, no custo e resultado da frota, nos seguros e
    /// nos sinistros (B4). Em cada consulta: desligado, o filtro "Empresa" da locadora do contexto continua; ligado sem locadora,
    /// o filtro sai, a operadora e a locadora desativada ficam de fora; ligado com locadora, o id escolhido entra no SQL.
    /// Sem banco: so a montagem da consulta.
    /// </summary>
    public class VisaoPlataformaB4SqlTests
    {
        private const int IdOperadora = 4242;
        private const int IdLocadoraDoContexto = 7;
        private const int IdLocadoraEscolhida = 5;
        private const int IdVeiculo = 11;
        private const int IdSeguro = 31;
        private const int IdSinistro = 41;
        private const int IdFuncionario = 9;
        private const string FiltroDeLocadora = "ef_filter__IdEmpresaContexto";
        private const string TextoDaOperadora = "operadora";
        private const string TextoDaDesativacao = "disabled_at IS NULL";
        private const string ColunaIdEmpresa = "id_empresa";
        private const string ColunaNomeFantasia = "nome_fantasia";
        private const string TextoDoLimite = "LIMIT";
        private const string NumeroApoliceDeTeste = "APO-123";
        private const string ConexaoDeTeste = "Host=localhost;Database=autovia_modelo_teste";

        private static readonly DateOnly Inicio = new DateOnly(2026, 11, 1);
        private static readonly DateOnly Fim = new DateOnly(2026, 12, 1);

        [Fact]
        public void ConsultaOrdensAbertas_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new ManutencaoRepository(db, new FakeLogService()).ConsultaOrdensAbertas().ToQueryString());
            string ligado = SqlNaVisao(null, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaOrdensAbertas().ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaOrdensAbertas().ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaCustoEncerradasNoPeriodo_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new ManutencaoRepository(db, new FakeLogService()).ConsultaCustoEncerradasNoPeriodo(Inicio, Fim).ToQueryString());
            string ligado = SqlNaVisao(null, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaCustoEncerradasNoPeriodo(Inicio, Fim).ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaCustoEncerradasNoPeriodo(Inicio, Fim).ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaAlertasRevisao_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new ManutencaoRepository(db, new FakeLogService()).ConsultaAlertasRevisao().ToQueryString());
            string ligado = SqlNaVisao(null, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaAlertasRevisao().ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaAlertasRevisao().ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaVeiculosDosAlertas_TresCasos()
        {
            List<int> ids = new List<int> { IdVeiculo };
            string desligado = SqlNaLocadora(db => new ManutencaoRepository(db, new FakeLogService()).ConsultaVeiculosDosAlertas(ids).ToQueryString());
            string ligado = SqlNaVisao(null, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaVeiculosDosAlertas(ids).ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaVeiculosDosAlertas(ids).ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaManutencoesFiltradasSemPaginar_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new ManutencaoRepository(db, new FakeLogService()).ConsultaManutencoesFiltradasSemPaginar(null, null, null, null, null, null).ToQueryString());
            string ligado = SqlNaVisao(null, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaManutencoesFiltradasSemPaginar(null, null, null, null, null, null).ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaManutencoesFiltradasSemPaginar(null, null, null, null, null, null).ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaAlertasRevisaoOrdenada_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new ManutencaoRepository(db, new FakeLogService()).ConsultaAlertasRevisaoOrdenada().ToQueryString());
            string ligado = SqlNaVisao(null, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaAlertasRevisaoOrdenada().ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaAlertasRevisaoOrdenada().ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
            Assert.Contains(ColunaIdEmpresa, ligado);
            Assert.Contains(ColunaNomeFantasia, ligado);
            Assert.Contains(TextoDoLimite, ligado);
        }

        [Fact]
        public void ConsultaManutencoesFiltradas_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new ManutencaoRepository(db, new FakeLogService()).ConsultaManutencoesFiltradas(null, null, null, null, null, null, 0, 20).ToQueryString());
            string ligado = SqlNaVisao(null, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaManutencoesFiltradas(null, null, null, null, null, null, 0, 20).ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new ManutencaoRepository(db, new FakeLogService()).ConsultaManutencoesFiltradas(null, null, null, null, null, null, 0, 20).ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
            Assert.Contains(TextoDoLimite, ligado);
        }

        [Fact]
        public void ConsultaOrdensEncerradasNoPeriodo_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new ResultadoFrotaRepository(db, new FakeLogService()).ConsultaOrdensEncerradasNoPeriodo(Inicio, Fim).ToQueryString());
            string ligado = SqlNaVisao(null, db => new ResultadoFrotaRepository(db, new FakeLogService()).ConsultaOrdensEncerradasNoPeriodo(Inicio, Fim).ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new ResultadoFrotaRepository(db, new FakeLogService()).ConsultaOrdensEncerradasNoPeriodo(Inicio, Fim).ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaOrdensAbertasDaLocadora_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new ResultadoFrotaRepository(db, new FakeLogService()).ConsultaOrdensAbertasDaLocadora().ToQueryString());
            string ligado = SqlNaVisao(null, db => new ResultadoFrotaRepository(db, new FakeLogService()).ConsultaOrdensAbertasDaLocadora().ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new ResultadoFrotaRepository(db, new FakeLogService()).ConsultaOrdensAbertasDaLocadora().ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaSeguros_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new SeguroRepository(db, new FakeLogService()).ConsultaSeguros(null, null, null).ToQueryString());
            string ligado = SqlNaVisao(null, db => new SeguroRepository(db, new FakeLogService()).ConsultaSeguros(null, null, null).ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new SeguroRepository(db, new FakeLogService()).ConsultaSeguros(null, null, null).ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaSeguroPorId_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new SeguroRepository(db, new FakeLogService()).ConsultaSeguroPorId(IdSeguro).ToQueryString());
            string ligado = SqlNaVisao(null, db => new SeguroRepository(db, new FakeLogService()).ConsultaSeguroPorId(IdSeguro).ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new SeguroRepository(db, new FakeLogService()).ConsultaSeguroPorId(IdSeguro).ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaSegurosComNumero_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new SeguroRepository(db, new FakeLogService()).ConsultaSegurosComNumero(NumeroApoliceDeTeste, null).ToQueryString());
            string ligado = SqlNaVisao(null, db => new SeguroRepository(db, new FakeLogService()).ConsultaSegurosComNumero(NumeroApoliceDeTeste, null).ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new SeguroRepository(db, new FakeLogService()).ConsultaSegurosComNumero(NumeroApoliceDeTeste, null).ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaSinistros_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new SinistroRepository(db, new FakeLogService()).ConsultaSinistros(null, null).ToQueryString());
            string ligado = SqlNaVisao(null, db => new SinistroRepository(db, new FakeLogService()).ConsultaSinistros(null, null).ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new SinistroRepository(db, new FakeLogService()).ConsultaSinistros(null, null).ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaSinistroPorId_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new SinistroRepository(db, new FakeLogService()).ConsultaSinistroPorId(IdSinistro).ToQueryString());
            string ligado = SqlNaVisao(null, db => new SinistroRepository(db, new FakeLogService()).ConsultaSinistroPorId(IdSinistro).ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new SinistroRepository(db, new FakeLogService()).ConsultaSinistroPorId(IdSinistro).ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void ConsultaHistorico_TresCasos()
        {
            string desligado = SqlNaLocadora(db => new SinistroRepository(db, new FakeLogService()).ConsultaHistorico(IdSinistro).ToQueryString());
            string ligado = SqlNaVisao(null, db => new SinistroRepository(db, new FakeLogService()).ConsultaHistorico(IdSinistro).ToQueryString());
            string comLocadora = SqlNaVisao(IdLocadoraEscolhida, db => new SinistroRepository(db, new FakeLogService()).ConsultaHistorico(IdSinistro).ToQueryString());

            Assert.Contains(FiltroDeLocadora, desligado);
            AfirmarVisaoSemLocadora(ligado);
            AfirmarVisaoComLocadora(comLocadora);
        }

        [Fact]
        public void VisaoSemLocadora_AcrescentaADesativacaoDaEmpresa_ConsultaSinistros()
        {
            AfirmarQueAVisaoAcrescentaADesativacaoDaEmpresa(db => new SinistroRepository(db, new FakeLogService()).ConsultaSinistros(null, null).ToQueryString());
        }

        [Fact]
        public void VisaoSemLocadora_AcrescentaADesativacaoDaEmpresa_ConsultaSeguros()
        {
            AfirmarQueAVisaoAcrescentaADesativacaoDaEmpresa(db => new SeguroRepository(db, new FakeLogService()).ConsultaSeguros(null, null, null).ToQueryString());
        }

        [Fact]
        public void VisaoSemLocadora_AcrescentaADesativacaoDaEmpresa_ConsultaOrdensAbertas()
        {
            AfirmarQueAVisaoAcrescentaADesativacaoDaEmpresa(db => new ManutencaoRepository(db, new FakeLogService()).ConsultaOrdensAbertas().ToQueryString());
        }

        /// <summary>
        /// A condicao da empresa (DisabledAt) so entra no SQL da visao: o SQL ligado tem mais uma ocorrencia de "disabled_at IS NULL"
        /// que o desligado (a da propria entidade continua nos dois). Se a condicao sair do helper, a contagem nao muda.
        /// </summary>
        private static void AfirmarQueAVisaoAcrescentaADesativacaoDaEmpresa(Func<AutoViaDbContext, string> gerar)
        {
            string desligado = SqlNaLocadora(gerar);
            string ligado = SqlNaVisao(null, gerar);

            Assert.True(ContarOcorrencias(ligado, TextoDaDesativacao) > ContarOcorrencias(desligado, TextoDaDesativacao));
        }

        private static int ContarOcorrencias(string texto, string trecho)
        {
            return texto.Split(trecho, StringSplitOptions.None).Length - 1;
        }

        /// <summary>SQL gerado com o contexto de uma locadora comum (o filtro "Empresa" vale).</summary>
        private static string SqlNaLocadora(Func<AutoViaDbContext, string> gerar)
        {
            using AutoViaDbContext db = CriarDb(CriarLocadora());

            return gerar(db);
        }

        /// <summary>SQL gerado com a visao da equipe ligada, sem locadora (null) ou com a locadora escolhida.</summary>
        private static string SqlNaVisao(int? idLocadora, Func<AutoViaDbContext, string> gerar)
        {
            using AutoViaDbContext db = CriarDb(CriarEquipe(true, idLocadora));

            return gerar(db);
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
