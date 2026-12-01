using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using System;

namespace AutoVia.Core.Regras
{
    /// <summary>
    /// Regra de ocupacao da frota, compartilhada pela visao geral (PainelService) e pelo painel operacional da tela 15
    /// (lote 4 de 30/11/2026). Em operacao = todos os status menos VENDIDO e BAIXADO. Taxa = locados * 100 / em operacao,
    /// com as casas de ConstantsValues.CasasDecimaisPercentualVisaoGeral e arredondamento AwayFromZero; zero sem denominador.
    /// Sem acesso a dados.
    /// </summary>
    public static class RegrasOcupacaoFrota
    {
        /// <summary>Veiculos em operacao: todos os status, menos VENDIDO e BAIXADO.</summary>
        public static bool EmOperacao(StatusVeiculo situacao)
        {
            return situacao != StatusVeiculo.VENDIDO && situacao != StatusVeiculo.BAIXADO;
        }

        /// <summary>Locados sobre os em operacao, em percentual com uma casa decimal. Zero quando o denominador e zero.</summary>
        public static decimal CalcularTaxaOcupacao(int veiculosLocados, int totalVeiculos)
        {
            if (totalVeiculos <= 0)
            {
                return 0m;
            }

            decimal taxa = (decimal)veiculosLocados * 100m / totalVeiculos;

            return Math.Round(taxa, ConstantsValues.CasasDecimaisPercentualVisaoGeral, MidpointRounding.AwayFromZero);
        }
    }
}
