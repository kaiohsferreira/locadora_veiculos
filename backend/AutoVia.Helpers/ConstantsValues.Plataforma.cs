namespace AutoVia.Helpers
{
    /// <summary>
    /// Valores da area da plataforma (administrador da operadora, locadoras): nomes das politicas de limite por IP, chaves de
    /// configuracao e padroes, tamanho maximo da busca e os caracteres de pontuacao aceitos num CNPJ digitado na busca.
    /// </summary>
    public static partial class ConstantsValues
    {
        /// <summary>Politica de limite por IP das leituras da plataforma (lista e detalhe de locadoras; janela de 1 minuto).</summary>
        public const string PoliticaLimiteConsultaPlataforma = "AutoViaConsultaPlataforma";

        /// <summary>Chave de configuracao do limite por minuto das leituras da plataforma.</summary>
        public const string ChaveLimiteConsultaPlataforma = "Plataforma:LimiteConsultaPorMinuto";

        /// <summary>Limite padrao, por minuto e por IP, das leituras da plataforma.</summary>
        public const int LimiteConsultaPlataformaPorMinutoPadrao = 60;

        /// <summary>Politica de limite por IP das escritas da plataforma (desativar e reativar locadora; janela de 1 minuto).</summary>
        public const string PoliticaLimiteEscritaPlataforma = "AutoViaEscritaPlataforma";

        /// <summary>Chave de configuracao do limite por minuto das escritas da plataforma.</summary>
        public const string ChaveLimiteEscritaPlataforma = "Plataforma:LimiteEscritaPorMinuto";

        /// <summary>Limite padrao, por minuto e por IP, das escritas da plataforma.</summary>
        public const int LimiteEscritaPlataformaPorMinutoPadrao = 30;

        /// <summary>Tamanho maximo, em caracteres, do texto da busca de locadoras.</summary>
        public const int TamanhoMaximoBuscaPlataformaLocadora = 60;

        /// <summary>Caracteres de pontuacao aceitos num CNPJ digitado na busca (a busca so com digitos e estes caracteres vira busca por CNPJ).</summary>
        public const string CaracteresPontuacaoCnpj = "./- ";
    }
}
