namespace AutoVia.Helpers
{
    /// <summary>
    /// Valores da consulta da plataforma nas telas padrao: politica da equipe, cota propria da consulta (particao
    /// consulta-padrao), chaves e padroes dos quatro tetos, janela diaria e nomes dos tetos no registro.
    /// </summary>
    public static partial class ConstantsValues
    {
        /// <summary>Politica da equipe da plataforma (funcionario AUTOVIA de empresa operadora, qualquer cargo).</summary>
        public const string PoliticaEquipePlataforma = "EquipePlataforma";

        /// <summary>Nome da particao da cota de consulta padrao. Separa esta cota da de compras e da busca de clientes.</summary>
        public const string ParticaoConsultaPadrao = "consulta-padrao";

        /// <summary>Chave de configuracao do limite por minuto da consulta padrao, por funcionario (operador).</summary>
        public const string ChaveLimiteConsultaPadraoPorOperadorMinuto = "Plataforma:LimiteConsultaPadraoPorOperadorMinuto";

        /// <summary>Chave de configuracao do limite por dia da consulta padrao, por funcionario (janela fixa de 24 horas).</summary>
        public const string ChaveLimiteConsultaPadraoPorOperadorDia = "Plataforma:LimiteConsultaPadraoPorOperadorDia";

        /// <summary>Chave de configuracao do limite por minuto da consulta padrao, para a operadora inteira (empresa operadora).</summary>
        public const string ChaveLimiteConsultaPadraoPorEmpresaOperadoraMinuto = "Plataforma:LimiteConsultaPadraoPorEmpresaOperadoraMinuto";

        /// <summary>Chave de configuracao do limite por dia da consulta padrao, para a operadora inteira (janela fixa de 24 horas).</summary>
        public const string ChaveLimiteConsultaPadraoPorEmpresaOperadoraDia = "Plataforma:LimiteConsultaPadraoPorEmpresaOperadoraDia";

        /// <summary>Limite padrao, por minuto e por funcionario, da consulta padrao.</summary>
        public const int LimiteConsultaPadraoPorOperadorMinutoPadrao = 120;

        /// <summary>Limite padrao, por dia e por funcionario, da consulta padrao.</summary>
        public const int LimiteConsultaPadraoPorOperadorDiaPadrao = 3000;

        /// <summary>Limite padrao, por minuto e para a operadora inteira, da consulta padrao.</summary>
        public const int LimiteConsultaPadraoPorEmpresaOperadoraMinutoPadrao = 300;

        /// <summary>Limite padrao, por dia e para a operadora inteira, da consulta padrao.</summary>
        public const int LimiteConsultaPadraoPorEmpresaOperadoraDiaPadrao = 10000;

        /// <summary>Janela, em horas, dos tetos diarios da consulta padrao (janela fixa, sem deslizar).</summary>
        public const int JanelaEmHorasLimiteConsultaPadraoPorDia = 24;

        /// <summary>Nome do teto por minuto do funcionario na consulta padrao, usado no registro de teto atingido.</summary>
        public const string NomeTetoConsultaPadraoOperadorMinuto = "CONSULTA_OPERADOR_MINUTO";

        /// <summary>Nome do teto diario do funcionario na consulta padrao, usado no registro de teto atingido.</summary>
        public const string NomeTetoConsultaPadraoOperadorDia = "CONSULTA_OPERADOR_DIA";

        /// <summary>Nome do teto por minuto da operadora inteira na consulta padrao, usado no registro de teto atingido.</summary>
        public const string NomeTetoConsultaPadraoOperadoraMinuto = "CONSULTA_OPERADORA_MINUTO";

        /// <summary>Nome do teto diario da operadora inteira na consulta padrao, usado no registro de teto atingido.</summary>
        public const string NomeTetoConsultaPadraoOperadoraDia = "CONSULTA_OPERADORA_DIA";

        /// <summary>Nome da propriedade da lista de itens de uma pagina (PaginaVO), lida para contar os itens do registro.</summary>
        public const string NomePropriedadeItensDaPagina = "Itens";

        /// <summary>Nome do parametro de filtro de locadora nas acoes que nao usam o VO de filtro (idLocadora).</summary>
        public const string NomeParametroIdLocadora = "idLocadora";

        /// <summary>Chave dos valores de rota com o nome do controller (usada no registro com nome fixo da rota).</summary>
        public const string NomeRotaController = "controller";

        /// <summary>Chave dos valores de rota com o nome da acao (usada no registro com nome fixo da rota).</summary>
        public const string NomeRotaAction = "action";
    }
}
