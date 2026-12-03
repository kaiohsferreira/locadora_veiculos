namespace AutoVia.Helpers
{
    /// <summary>
    /// Valores da area de compras da plataforma (fatia 3 do administrador geral): paginas e linhas das listas, regra do periodo,
    /// limite de opcoes de locadoras, chaves e padroes dos quatro tetos de compras por operador, janela diaria, nomes dos tetos
    /// e dos filtros no registro e a locadora "todas" no registro.
    /// </summary>
    public static partial class ConstantsValues
    {
        /// <summary>Numero maximo de paginas por combinacao de filtros nas listas de compras.</summary>
        public const int PaginasMaximasCompras = 5;

        /// <summary>Tamanho maximo de cada pagina nas listas de compras.</summary>
        public const int TamanhoMaximoPaginaCompras = 20;

        /// <summary>Total acima do qual a lista de compras avisa que foi cortada (paginas maximas vezes o tamanho maximo).</summary>
        public const int LimiteTotalComprasParaRefinar = 100;

        /// <summary>Dias do periodo padrao, contando hoje, quando nao ha datas e a situacao nao esta em aberto.</summary>
        public const int DiasPeriodoPadraoPlataforma = 30;

        /// <summary>Intervalo maximo, em meses de calendario, entre a data inicial e a final do periodo.</summary>
        public const int MesesPeriodoMaximoPlataforma = 12;

        /// <summary>Primeiro ano aceito nas datas do periodo (confere a faixa antes de somar meses ou dias).</summary>
        public const int AnoMinimoPeriodoPlataforma = 2000;

        /// <summary>Ultimo ano aceito nas datas do periodo.</summary>
        public const int AnoMaximoPeriodoPlataforma = 2099;

        /// <summary>Quantidade de locadoras na lista de opcoes do filtro; o repositorio le uma a mais para saber se houve corte.</summary>
        public const int LimiteOpcoesLocadoras = 200;

        /// <summary>Chave de configuracao do limite por minuto de compras por funcionario (operador).</summary>
        public const string ChaveLimiteComprasPorOperadorMinuto = "Plataforma:LimiteComprasPorOperadorMinuto";

        /// <summary>Chave de configuracao do limite por dia de compras por funcionario (janela fixa de 24 horas).</summary>
        public const string ChaveLimiteComprasPorOperadorDia = "Plataforma:LimiteComprasPorOperadorDia";

        /// <summary>Chave de configuracao do limite por minuto de compras da operadora inteira.</summary>
        public const string ChaveLimiteComprasPorEmpresaOperadoraMinuto = "Plataforma:LimiteComprasPorEmpresaOperadoraMinuto";

        /// <summary>Chave de configuracao do limite por dia de compras da operadora inteira (janela fixa de 24 horas).</summary>
        public const string ChaveLimiteComprasPorEmpresaOperadoraDia = "Plataforma:LimiteComprasPorEmpresaOperadoraDia";

        /// <summary>Limite padrao, por minuto e por funcionario, das compras (alugueis, vendas e visao geral).</summary>
        public const int LimiteComprasPorOperadorMinutoPadrao = 20;

        /// <summary>Limite padrao, por dia e por funcionario, das compras.</summary>
        public const int LimiteComprasPorOperadorDiaPadrao = 300;

        /// <summary>Limite padrao, por minuto e para a operadora inteira, das compras.</summary>
        public const int LimiteComprasPorEmpresaOperadoraMinutoPadrao = 40;

        /// <summary>Limite padrao, por dia e para a operadora inteira, das compras.</summary>
        public const int LimiteComprasPorEmpresaOperadoraDiaPadrao = 900;

        /// <summary>Janela, em horas, dos tetos diarios de compras (janela fixa, sem deslizar).</summary>
        public const int JanelaEmHorasLimiteComprasPorDia = 24;

        /// <summary>Nome do teto por minuto do funcionario, usado no registro de teto atingido.</summary>
        public const string NomeTetoComprasOperadorMinuto = "COMPRAS_OPERADOR_MINUTO";

        /// <summary>Nome do teto diario do funcionario, usado no registro de teto atingido.</summary>
        public const string NomeTetoComprasOperadorDia = "COMPRAS_OPERADOR_DIA";

        /// <summary>Nome do teto por minuto da operadora inteira, usado no registro de teto atingido.</summary>
        public const string NomeTetoComprasOperadoraMinuto = "COMPRAS_OPERADORA_MINUTO";

        /// <summary>Nome do teto diario da operadora inteira, usado no registro de teto atingido.</summary>
        public const string NomeTetoComprasOperadoraDia = "COMPRAS_OPERADORA_DIA";

        /// <summary>Locadora "todas" no registro (quando o filtro nao informa locadora).</summary>
        public const string LocadoraTodasNoRegistro = "TODAS";

        /// <summary>Nome fixo, no registro, do filtro de situacao.</summary>
        public const string FiltroRegistroSituacao = "SITUACAO";

        /// <summary>Nome fixo, no registro, do filtro de estagio da documentacao da venda.</summary>
        public const string FiltroRegistroEstagio = "ESTAGIO";

        /// <summary>Nome fixo, no registro, do filtro de forma de pagamento da venda.</summary>
        public const string FiltroRegistroForma = "FORMA";

        /// <summary>Nome fixo, no registro, do filtro de periodo (datas).</summary>
        public const string FiltroRegistroPeriodo = "PERIODO";

        /// <summary>Nome fixo, no registro, para quando nenhum filtro foi informado.</summary>
        public const string FiltroRegistroNenhum = "NENHUM";

        /// <summary>Separador entre os nomes dos filtros aplicados no registro informativo.</summary>
        public const string SeparadorFiltrosRegistro = ", ";
    }
}
