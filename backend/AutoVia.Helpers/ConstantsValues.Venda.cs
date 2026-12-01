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

        /// <summary>Politica de limite por IP da escrita da venda (efetivar e mudar o estagio, Z5 de 30/11/2026): janela fixa de um minuto.</summary>
        public const string PoliticaLimiteEscritaVendas = "AutoViaEscritaVendas";

        /// <summary>Chave de configuracao do limite de escrita da venda por minuto e por IP (Z5 de 30/11/2026).</summary>
        public const string ChaveLimiteEscritaVendas = "Vendas:LimiteEscritaPorMinuto";

        /// <summary>Limite padrao da escrita da venda por minuto e por IP (30 requisicoes, Z5 de 30/11/2026).</summary>
        public const int LimiteEscritaVendasPorMinutoPadrao = 30;

        /// <summary>Espera maxima por trava na efetivacao da venda (Z5 de 30/11/2026): valor do SET LOCAL lock_timeout. Constante, sem dado de usuario.</summary>
        public const string EsperaMaximaTravaVenda = "5000ms";
    }
}
