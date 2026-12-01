namespace AutoVia.Helpers
{
    /// <summary>
    /// Valores da tela 10 (custo e resultado da frota, lote 4 de 30/11/2026): casas do tempo medio na oficina, total de um
    /// percentual (a composicao da receita fecha em cem) e formato numerico pt-BR. As casas dos percentuais e o primeiro dia
    /// do mes vem de ConstantsValues.Painel.cs.
    /// </summary>
    public static partial class ConstantsValues
    {
        /// <summary>Casas decimais do tempo medio na oficina, em dias (arredondamento AwayFromZero).</summary>
        public const int CasasDecimaisTempoMedioOficina = 1;

        /// <summary>Casas decimais da duracao media das locacoes faturadas, em diarias (arredondamento AwayFromZero).</summary>
        public const int CasasDecimaisDuracaoMediaLocacao = 1;

        /// <summary>Total de um percentual: a composicao de receita (locacoes e seminovos) fecha em este valor.</summary>
        public const decimal TotalPercentual = 100m;

        /// <summary>Formato numerico com uma casa decimal, usado no texto do tempo medio (a cultura e ConstantsValues.CulturaPadrao).</summary>
        public const string FormatoNumeroUmaCasa = "N1";
    }
}
