namespace AutoVia.Helpers
{
    /// <summary>Valores da venda de seminovo (P6-BE-03 e P6-BE-04).</summary>
    public static partial class ConstantsValues
    {
        /// <summary>Tamanho máximo do número da nota fiscal (coluna venda.numero_nota_fiscal).</summary>
        public const int TamanhoMaximoNotaFiscal = 20;

        /// <summary>Politica de operacao da venda (efetivar e mudar o estagio, M1 de 30/11/2026): VENDEDOR ou ADMINISTRADOR da locadora do contexto.</summary>
        public const string PoliticaOperadorVendas = "OperadorVendas";

        /// <summary>Politica de leitura da venda (lista, resumo e detalhe, M1 de 30/11/2026): VENDEDOR, ADMINISTRADOR ou FINANCEIRO da locadora do contexto.</summary>
        public const string PoliticaLeituraVendas = "LeituraVendas";
    }
}
