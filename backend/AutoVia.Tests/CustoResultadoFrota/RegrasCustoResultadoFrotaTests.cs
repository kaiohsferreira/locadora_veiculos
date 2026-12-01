using AutoVia.Communication.Enums;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.Regras;
using System;
using System.Collections.Generic;
using System.Linq;
using Xunit;

namespace AutoVia.Tests.CustoResultadoFrota
{
    /// <summary>
    /// Regras puras da tela 10 (lote 4 de 30/11/2026): periodo padrao e anterior, variacao, percentuais, composicao que fecha
    /// em cem, tempo medio na oficina e a regra de ocupacao compartilhada com o painel. Sem banco e sem relogio.
    /// </summary>
    public class RegrasCustoResultadoFrotaTests
    {
        [Fact]
        public void PeriodoPadrao_NoDiaUm_TemUmDiaSo()
        {
            (DateOnly De, DateOnly Ate) periodo = RegrasCustoResultadoFrota.PeriodoPadrao(new DateOnly(2026, 11, 1));

            Assert.Equal(new DateOnly(2026, 11, 1), periodo.De);
            Assert.Equal(new DateOnly(2026, 11, 1), periodo.Ate);
        }

        [Fact]
        public void PeriodoPadrao_NoMeio_VaiDoDiaUmAteHoje()
        {
            (DateOnly De, DateOnly Ate) periodo = RegrasCustoResultadoFrota.PeriodoPadrao(new DateOnly(2026, 11, 21));

            Assert.Equal(new DateOnly(2026, 11, 1), periodo.De);
            Assert.Equal(new DateOnly(2026, 11, 21), periodo.Ate);
        }

        [Fact]
        public void ResolverPeriodo_ComAsDuasDatas_UsaAsDatasInformadas()
        {
            (DateOnly De, DateOnly Ate) periodo = RegrasCustoResultadoFrota.ResolverPeriodo(new DateOnly(2026, 10, 5), new DateOnly(2026, 10, 9), new DateOnly(2026, 11, 21));

            Assert.Equal(new DateOnly(2026, 10, 5), periodo.De);
            Assert.Equal(new DateOnly(2026, 10, 9), periodo.Ate);
        }

        [Fact]
        public void ResolverPeriodo_SemDatas_UsaOPadraoDeHoje()
        {
            (DateOnly De, DateOnly Ate) periodo = RegrasCustoResultadoFrota.ResolverPeriodo(null, null, new DateOnly(2026, 11, 21));

            Assert.Equal(new DateOnly(2026, 11, 1), periodo.De);
            Assert.Equal(new DateOnly(2026, 11, 21), periodo.Ate);
        }

        [Fact]
        public void PeriodoAnterior_Virada_TemMesmaDuracaoImediatamenteAntes()
        {
            (DateOnly De, DateOnly Ate) anterior = RegrasCustoResultadoFrota.PeriodoAnterior(new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30));

            Assert.Equal(new DateOnly(2026, 10, 2), anterior.De);
            Assert.Equal(new DateOnly(2026, 10, 31), anterior.Ate);
            Assert.Equal(30, RegrasCustoResultadoFrota.DiasDoPeriodo(anterior.De, anterior.Ate));
        }

        [Fact]
        public void PeriodoAnterior_Virada_VoltaParaDezembro()
        {
            (DateOnly De, DateOnly Ate) anterior = RegrasCustoResultadoFrota.PeriodoAnterior(new DateOnly(2027, 1, 1), new DateOnly(2027, 1, 31));

            Assert.Equal(new DateOnly(2026, 12, 1), anterior.De);
            Assert.Equal(new DateOnly(2026, 12, 31), anterior.Ate);
        }

        [Fact]
        public void PeriodoAnterior_FevereiroBissexto_ContaOs29Dias()
        {
            (DateOnly De, DateOnly Ate) anterior = RegrasCustoResultadoFrota.PeriodoAnterior(new DateOnly(2028, 2, 1), new DateOnly(2028, 2, 29));

            Assert.Equal(new DateOnly(2028, 1, 3), anterior.De);
            Assert.Equal(new DateOnly(2028, 1, 31), anterior.Ate);
        }

        [Fact]
        public void PeriodoAnterior_UmDia_TemUmDiaAnterior()
        {
            (DateOnly De, DateOnly Ate) anterior = RegrasCustoResultadoFrota.PeriodoAnterior(new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 10));

            Assert.Equal(new DateOnly(2026, 11, 9), anterior.De);
            Assert.Equal(new DateOnly(2026, 11, 9), anterior.Ate);
        }

        [Fact]
        public void PeriodoAnterior_Com367Dias_TemOMesmoTamanhoDoAtual()
        {
            (DateOnly De, DateOnly Ate) anterior = RegrasCustoResultadoFrota.PeriodoAnterior(new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 2));

            Assert.Equal(new DateOnly(2024, 12, 30), anterior.De);
            Assert.Equal(new DateOnly(2025, 12, 31), anterior.Ate);
            Assert.Equal(367, RegrasCustoResultadoFrota.DiasDoPeriodo(anterior.De, anterior.Ate));
        }

        [Fact]
        public void PeriodoAnterior_NoPrimeiroDiaDoCalendario_FicaNoProprioDia()
        {
            DateOnly primeiroDia = DateOnly.MinValue;
            (DateOnly De, DateOnly Ate) anterior = RegrasCustoResultadoFrota.PeriodoAnterior(primeiroDia, primeiroDia.AddDays(1));

            Assert.Equal(primeiroDia, anterior.De);
            Assert.Equal(primeiroDia, anterior.Ate);
        }

        [Fact]
        public void PeriodoAnterior_PoucosDiasDepoisDoPrimeiroDia_EncurtaAteOPrimeiroDia()
        {
            DateOnly terceiroDia = DateOnly.MinValue.AddDays(2);
            (DateOnly De, DateOnly Ate) anterior = RegrasCustoResultadoFrota.PeriodoAnterior(terceiroDia, terceiroDia.AddDays(7));

            Assert.Equal(DateOnly.MinValue, anterior.De);
            Assert.Equal(DateOnly.MinValue.AddDays(1), anterior.Ate);
        }

        [Fact]
        public void DiasDoPeriodo_ContaOsDoisExtremos()
        {
            Assert.Equal(30, RegrasCustoResultadoFrota.DiasDoPeriodo(new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30)));
            Assert.Equal(1, RegrasCustoResultadoFrota.DiasDoPeriodo(new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 1)));
        }

        [Fact]
        public void SomarCustoDoTipo_IgnoraCustoNulo_E_SomaSoODoTipo()
        {
            List<CustoManutencaoTipoRegistro> custos = new List<CustoManutencaoTipoRegistro>
            {
                new CustoManutencaoTipoRegistro { Tipo = TipoManutencao.PREVENTIVA, Custo = 100m },
                new CustoManutencaoTipoRegistro { Tipo = TipoManutencao.CORRETIVA, Custo = 250.50m },
                new CustoManutencaoTipoRegistro { Tipo = TipoManutencao.PREVENTIVA, Custo = null }
            };

            Assert.Equal(100m, RegrasCustoResultadoFrota.SomarCustoDoTipo(custos, TipoManutencao.PREVENTIVA));
            Assert.Equal(250.50m, RegrasCustoResultadoFrota.SomarCustoDoTipo(custos, TipoManutencao.CORRETIVA));
            Assert.Equal(0m, RegrasCustoResultadoFrota.SomarCustoDoTipo(new List<CustoManutencaoTipoRegistro>(), TipoManutencao.PREVENTIVA));
        }

        [Fact]
        public void ContarAbertasDoTipo_ContaSoODoTipo_E_SemOrdemVaiParaZero()
        {
            List<OrdensAbertasTipoRegistro> abertas = new List<OrdensAbertasTipoRegistro>
            {
                new OrdensAbertasTipoRegistro { Tipo = TipoManutencao.PREVENTIVA, Quantidade = 2 },
                new OrdensAbertasTipoRegistro { Tipo = TipoManutencao.CORRETIVA, Quantidade = 1 }
            };

            Assert.Equal(2, RegrasCustoResultadoFrota.ContarAbertasDoTipo(abertas, TipoManutencao.PREVENTIVA));
            Assert.Equal(1, RegrasCustoResultadoFrota.ContarAbertasDoTipo(abertas, TipoManutencao.CORRETIVA));
            Assert.Equal(0, RegrasCustoResultadoFrota.ContarAbertasDoTipo(new List<OrdensAbertasTipoRegistro>(), TipoManutencao.CORRETIVA));
        }

        [Fact]
        public void FormatarTempoMedio_UmaCasaComVirgula_E_VazioQuandoNulo()
        {
            Assert.Equal(string.Empty, RegrasCustoResultadoFrota.FormatarTempoMedio(null));
            Assert.Equal("2,7", RegrasCustoResultadoFrota.FormatarTempoMedio(2.7m));
            Assert.Equal("3,0", RegrasCustoResultadoFrota.FormatarTempoMedio(3.0m));
        }

        [Fact]
        public void Variacao_ComAnteriorZero_E_Nula()
        {
            Assert.Null(RegrasCustoResultadoFrota.CalcularVariacaoPercentual(1500m, 0m));
        }

        [Fact]
        public void Variacao_Negativa_CaiNoPercentualComUmaCasa()
        {
            decimal? variacao = RegrasCustoResultadoFrota.CalcularVariacaoPercentual(50m, 200m);

            Assert.Equal(-75.0m, variacao);
        }

        [Fact]
        public void Variacao_Positiva_SobeNoPercentualComUmaCasa()
        {
            decimal? variacao = RegrasCustoResultadoFrota.CalcularVariacaoPercentual(1500m, 400m);

            Assert.Equal(275.0m, variacao);
        }

        [Fact]
        public void PercentualSobre_ComTotalZero_E_Nulo()
        {
            Assert.Null(RegrasCustoResultadoFrota.PercentualSobre(350.50m, 0m));
        }

        [Fact]
        public void PercentualSobre_ArredondaComUmaCasa()
        {
            Assert.Equal(25.0m, RegrasCustoResultadoFrota.PercentualSobre(50m, 200m));
            Assert.Equal(33.3m, RegrasCustoResultadoFrota.PercentualSobre(1m, 3m));
        }

        [Fact]
        public void PercentualSobre_MeioExato_ArredondaParaCimaLongeDeZero()
        {
            Assert.Equal(0.3m, RegrasCustoResultadoFrota.PercentualSobre(1m, 400m));
        }

        [Fact]
        public void Composicao_LocacoesMaisSeminovos_FechaEmCem()
        {
            decimal? locacoes = RegrasCustoResultadoFrota.PercentualSobre(500m, 1500m);
            decimal? seminovos = RegrasCustoResultadoFrota.PercentualComplementar(locacoes);

            Assert.Equal(33.3m, locacoes);
            Assert.Equal(66.7m, seminovos);
            Assert.Equal(100.0m, locacoes!.Value + seminovos!.Value);
        }

        [Fact]
        public void Composicao_SemFaturamento_NaoTemPercentual()
        {
            decimal? locacoes = RegrasCustoResultadoFrota.PercentualSobre(0m, 0m);

            Assert.Null(locacoes);
            Assert.Null(RegrasCustoResultadoFrota.PercentualComplementar(locacoes));
        }

        [Fact]
        public void TempoMedio_SemOrdem_E_Nulo()
        {
            List<(DateOnly Entrada, DateOnly Saida)> ordens = new List<(DateOnly Entrada, DateOnly Saida)>();

            Assert.Null(RegrasCustoResultadoFrota.TempoMedioEmDias(ordens));
        }

        [Fact]
        public void TempoMedio_MesmoDia_E_Zero()
        {
            List<(DateOnly Entrada, DateOnly Saida)> ordens = new List<(DateOnly Entrada, DateOnly Saida)>
            {
                (new DateOnly(2026, 11, 5), new DateOnly(2026, 11, 5))
            };

            Assert.Equal(0.0m, RegrasCustoResultadoFrota.TempoMedioEmDias(ordens));
        }

        [Fact]
        public void TempoMedio_DaTresOrdens_E_MediaComUmaCasa()
        {
            List<(DateOnly Entrada, DateOnly Saida)> ordens = new List<(DateOnly Entrada, DateOnly Saida)>
            {
                (new DateOnly(2026, 11, 2), new DateOnly(2026, 11, 5)),
                (new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 14)),
                (new DateOnly(2026, 11, 15), new DateOnly(2026, 11, 16))
            };

            Assert.Equal(2.7m, RegrasCustoResultadoFrota.TempoMedioEmDias(ordens));
        }

        [Fact]
        public void TempoMedio_MeioExato_ArredondaParaCimaLongeDeZero()
        {
            List<(DateOnly Entrada, DateOnly Saida)> ordens = new List<(DateOnly Entrada, DateOnly Saida)>();
            DateOnly entrada = new DateOnly(2026, 11, 1);

            for (int i = 0; i < 19; i++)
            {
                ordens.Add((entrada, entrada.AddDays(2)));
            }

            ordens.Add((entrada, entrada.AddDays(3)));

            Assert.Equal(2.1m, RegrasCustoResultadoFrota.TempoMedioEmDias(ordens));
        }

        [Fact]
        public void DuracaoMedia_ListaVazia_E_Nula()
        {
            Assert.Null(RegrasCustoResultadoFrota.DuracaoMediaEmDiarias(new List<int>()));
        }

        [Fact]
        public void DuracaoMedia_SoComZeroDiaria_DaZeroENaoNula()
        {
            Assert.Equal(0.0m, RegrasCustoResultadoFrota.DuracaoMediaEmDiarias(new List<int> { 0 }));
        }

        [Fact]
        public void DuracaoMedia_UmDeQuatro_ArredondaParaCimaLongeDeZero()
        {
            Assert.Equal(0.3m, RegrasCustoResultadoFrota.DuracaoMediaEmDiarias(new List<int> { 1, 0, 0, 0 }));
        }

        [Fact]
        public void DuracaoMedia_DuasLocacoes_E_MediaExata()
        {
            Assert.Equal(2.5m, RegrasCustoResultadoFrota.DuracaoMediaEmDiarias(new List<int> { 2, 3 }));
        }

        [Fact]
        public void DuracaoMedia_DiariaNegativa_ContaZero()
        {
            Assert.Equal(1.0m, RegrasCustoResultadoFrota.DuracaoMediaEmDiarias(new List<int> { -4, 2 }));
        }

        [Fact]
        public void FormatarDuracaoMedia_UmaCasaComVirgula_SemPalavraDiarias_E_VazioQuandoNula()
        {
            Assert.Equal(string.Empty, RegrasCustoResultadoFrota.FormatarDuracaoMedia(null));
            Assert.Equal("4,2", RegrasCustoResultadoFrota.FormatarDuracaoMedia(4.2m));
            Assert.Equal("12,0", RegrasCustoResultadoFrota.FormatarDuracaoMedia(12m));
        }

        [Theory]
        [InlineData(StatusVeiculo.VENDIDO)]
        [InlineData(StatusVeiculo.BAIXADO)]
        public void RegraDeOcupacao_VendidoEBaixadoFicamDeFora(StatusVeiculo situacao)
        {
            Assert.False(RegrasOcupacaoFrota.EmOperacao(situacao));
        }

        [Theory]
        [InlineData(StatusVeiculo.DISPONIVEL)]
        [InlineData(StatusVeiculo.LOCADO)]
        [InlineData(StatusVeiculo.MANUTENCAO)]
        public void RegraDeOcupacao_OsOutrosEstaoEmOperacao(StatusVeiculo situacao)
        {
            Assert.True(RegrasOcupacaoFrota.EmOperacao(situacao));
        }

        [Fact]
        public void RegraDeOcupacao_TotalZero_DaTaxaZero()
        {
            Assert.Equal(0m, RegrasOcupacaoFrota.CalcularTaxaOcupacao(0, 0));
            Assert.Equal(75.0m, RegrasOcupacaoFrota.CalcularTaxaOcupacao(3, 4));
        }
    }
}
