using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using Xunit;

namespace AutoVia.Tests.Contratos;

/// <summary>Ordem da referencia do contrato com tabela (cobrancas-extras, contrato_antigo_versao_1): funcao pura, sem banco.</summary>
public sealed class EscolherReferenciaContratoTests
{
    private static readonly DateTime Desativada = new DateTime(2026, 11, 20, 8, 0, 0);

    [Fact]
    public void VersaoUmaCorrespondenciaUnicaDesativadaVenceAAtivaDiferente()
    {
        ConfiguracaoCobrancaExtra assinada = Config(0, 2m, 1, null);
        List<ConfiguracaoCobrancaExtra> linhas = new List<ConfiguracaoCobrancaExtra> { Config(1, 2m, 1, Desativada), Config(2, 3m, 1, null) };

        ConfiguracaoCobrancaExtra? escolhida = RegrasTabelaCobrancasContrato.EscolherReferencia(assinada, linhas);

        Assert.NotNull(escolhida);
        Assert.Equal(1, escolhida!.IdConfiguracao);
    }

    [Fact]
    public void VersaoUmaDuasCorrespondenciasEscolheAAtiva()
    {
        ConfiguracaoCobrancaExtra assinada = Config(0, 2m, 1, null);
        List<ConfiguracaoCobrancaExtra> linhas = new List<ConfiguracaoCobrancaExtra> { Config(1, 2m, 1, Desativada), Config(2, 2m, 1, null) };

        ConfiguracaoCobrancaExtra? escolhida = RegrasTabelaCobrancasContrato.EscolherReferencia(assinada, linhas);

        Assert.Equal(2, escolhida!.IdConfiguracao);
    }

    [Fact]
    public void VersaoUmaSemCorrespondenciaEscolheAAtivaMaisRecente()
    {
        ConfiguracaoCobrancaExtra assinada = Config(0, 2m, 1, null);
        List<ConfiguracaoCobrancaExtra> linhas = new List<ConfiguracaoCobrancaExtra>
        {
            Config(1, 9m, 2, null), Config(2, 8m, 1, null), Config(3, 7m, 1, Desativada)
        };

        ConfiguracaoCobrancaExtra? escolhida = RegrasTabelaCobrancasContrato.EscolherReferencia(assinada, linhas);

        Assert.Equal(2, escolhida!.IdConfiguracao);
    }

    [Fact]
    public void VersaoUmaSoDesativadasSemCorrespondenciaEscolheAMaisRecente()
    {
        ConfiguracaoCobrancaExtra assinada = Config(0, 2m, 1, null);
        List<ConfiguracaoCobrancaExtra> linhas = new List<ConfiguracaoCobrancaExtra> { Config(1, 9m, 2, Desativada), Config(3, 7m, 1, Desativada) };

        ConfiguracaoCobrancaExtra? escolhida = RegrasTabelaCobrancasContrato.EscolherReferencia(assinada, linhas);

        Assert.Equal(3, escolhida!.IdConfiguracao);
    }

    [Fact]
    public void VersaoUmaSemNenhumaLinhaDaNula()
    {
        ConfiguracaoCobrancaExtra assinada = Config(0, 2m, 1, null);

        Assert.Null(RegrasTabelaCobrancasContrato.EscolherReferencia(assinada, new List<ConfiguracaoCobrancaExtra>()));
    }

    [Fact]
    public void VersaoDoisEscolheAPelaIdentificadorMesmoDesativada()
    {
        ConfiguracaoCobrancaExtra assinada = Config(5, 2m, 2, null);
        List<ConfiguracaoCobrancaExtra> linhas = new List<ConfiguracaoCobrancaExtra> { Config(5, 9m, 2, Desativada), Config(6, 2m, 2, null) };

        Assert.Equal(5, RegrasTabelaCobrancasContrato.EscolherReferencia(assinada, linhas)!.IdConfiguracao);
    }

    [Fact]
    public void VersaoDoisComIdentificadorInexistenteDaNula()
    {
        ConfiguracaoCobrancaExtra assinada = Config(9, 2m, 2, null);
        List<ConfiguracaoCobrancaExtra> linhas = new List<ConfiguracaoCobrancaExtra> { Config(5, 2m, 2, null) };

        Assert.Null(RegrasTabelaCobrancasContrato.EscolherReferencia(assinada, linhas));
    }

    private static ConfiguracaoCobrancaExtra Config(int id, decimal valorKmExcedente, int versao, DateTime? desativadaEm)
    {
        ConfiguracaoCobrancaExtra configuracao = new ConfiguracaoCobrancaExtra
        {
            IdConfiguracao = id, IdEmpresa = 1, IdCategoria = 1, Versao = versao, BaseFranquia = ConstantsMessage.CobrancasExtrasTotal,
            FranquiaKm = 50, ValorKmExcedente = valorKmExcedente, ValorTanqueCompleto = 200m, ToleranciaAtrasoMinutos = 30,
            UnidadeAtraso = ConstantsMessage.CobrancasExtrasHora, FracionamentoAtraso = ConstantsMessage.CobrancasExtrasProporcional,
            ValorUnidadeAtraso = 20m, BaseAvarias = ConstantsMessage.CobrancasExtrasEstimativaVistoria, DisabledAt = desativadaEm
        };

        return configuracao;
    }
}
