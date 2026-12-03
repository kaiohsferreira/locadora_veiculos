namespace AutoVia.Helpers
{
    /// <summary>
    /// Mensagens da area de compras da plataforma (fatia 3 do administrador geral). Texto para o usuario: so o de periodo novo
    /// (ErroPlataformaPeriodoLimite); os demais textos de periodo e de pagina sao os que ja existem, reaproveitados. Os registros
    /// informativos nunca levam termo digitado, placa, valor, nome, CPF, e-mail ou nota fiscal: so ids, contagens e filtros fixos.
    /// </summary>
    public static partial class ConstantsMessage
    {
        /// <summary>400: o periodo passa do limite de meses. {0} = ConstantsValues.MesesPeriodoMaximoPlataforma. Nao repete o valor digitado.</summary>
        public const string ErroPlataformaPeriodoLimite = "O período não pode passar de {0} meses.";

        /// <summary>Registro informativo da lista de reservas: operador, locadora (id ou TODAS), filtros, pagina, itens e total.</summary>
        public const string LogPlataformaReservasListar = "Plataforma reservas LISTAR: operador {0}, locadora {1}, filtros {2}, pagina {3}, itens {4}, total {5}.";

        /// <summary>Registro informativo do detalhe de reserva: operador e id da reserva.</summary>
        public const string LogPlataformaReservaDetalhe = "Plataforma reservas DETALHE: operador {0}, reserva {1}.";

        /// <summary>Registro informativo do detalhe de reserva nao encontrado: operador e id pedido.</summary>
        public const string LogPlataformaReservaNaoEncontrada = "Plataforma reservas NAO_ENCONTRADA: operador {0}, reserva {1}.";

        /// <summary>Registro informativo da lista de locacoes: operador, locadora (id ou TODAS), filtros, pagina, itens e total.</summary>
        public const string LogPlataformaLocacoesListar = "Plataforma locacoes LISTAR: operador {0}, locadora {1}, filtros {2}, pagina {3}, itens {4}, total {5}.";

        /// <summary>Registro informativo do detalhe de locacao: operador e id da locacao.</summary>
        public const string LogPlataformaLocacaoDetalhe = "Plataforma locacoes DETALHE: operador {0}, locacao {1}.";

        /// <summary>Registro informativo do detalhe de locacao nao encontrada: operador e id pedido.</summary>
        public const string LogPlataformaLocacaoNaoEncontrada = "Plataforma locacoes NAO_ENCONTRADA: operador {0}, locacao {1}.";

        /// <summary>Registro informativo da lista de vendas: operador, locadora (id ou TODAS), filtros, pagina, itens e total.</summary>
        public const string LogPlataformaVendasListar = "Plataforma vendas LISTAR: operador {0}, locadora {1}, filtros {2}, pagina {3}, itens {4}, total {5}.";

        /// <summary>Registro informativo do detalhe de venda: operador e id da venda.</summary>
        public const string LogPlataformaVendaDetalhe = "Plataforma vendas DETALHE: operador {0}, venda {1}.";

        /// <summary>Registro informativo do detalhe de venda nao encontrada: operador e id pedido.</summary>
        public const string LogPlataformaVendaNaoEncontrada = "Plataforma vendas NAO_ENCONTRADA: operador {0}, venda {1}.";

        /// <summary>Registro informativo da lista de propostas: operador, locadora (id ou TODAS), filtros, pagina, itens e total.</summary>
        public const string LogPlataformaPropostasListar = "Plataforma propostas LISTAR: operador {0}, locadora {1}, filtros {2}, pagina {3}, itens {4}, total {5}.";

        /// <summary>Registro informativo do detalhe de proposta: operador e id da proposta.</summary>
        public const string LogPlataformaPropostaDetalhe = "Plataforma propostas DETALHE: operador {0}, proposta {1}.";

        /// <summary>Registro informativo do detalhe de proposta nao encontrada: operador e id pedido.</summary>
        public const string LogPlataformaPropostaNaoEncontrada = "Plataforma propostas NAO_ENCONTRADA: operador {0}, proposta {1}.";

        /// <summary>Registro informativo da visao geral: operador, datas aplicadas e quantidades por bloco.</summary>
        public const string LogPlataformaVisaoGeralConsultar = "Plataforma visao-geral CONSULTAR: operador {0}, de {1}, ate {2}, reservas {3}, locacoes {4}, vendas {5}, propostas {6}.";

        /// <summary>Registro informativo das opcoes de locadoras: operador, itens e se houve corte.</summary>
        public const string LogPlataformaLocadorasOpcoes = "Plataforma locadoras OPCOES: operador {0}, itens {1}, truncado {2}.";

        /// <summary>Registro de erro (500) da lista de reservas da plataforma.</summary>
        public const string ErroListarPlataformaReservas = "Falha ao listar as reservas da plataforma.";

        /// <summary>Registro de erro (500) do detalhe de reserva da plataforma.</summary>
        public const string ErroConsultarPlataformaReserva = "Falha ao consultar a reserva da plataforma.";

        /// <summary>Registro de erro (500) da lista de locacoes da plataforma.</summary>
        public const string ErroListarPlataformaLocacoes = "Falha ao listar as locações da plataforma.";

        /// <summary>Registro de erro (500) do detalhe de locacao da plataforma.</summary>
        public const string ErroConsultarPlataformaLocacao = "Falha ao consultar a locação da plataforma.";

        /// <summary>Registro de erro (500) da lista de vendas da plataforma.</summary>
        public const string ErroListarPlataformaVendas = "Falha ao listar as vendas da plataforma.";

        /// <summary>Registro de erro (500) do detalhe de venda da plataforma.</summary>
        public const string ErroConsultarPlataformaVenda = "Falha ao consultar a venda da plataforma.";

        /// <summary>Registro de erro (500) da lista de propostas da plataforma.</summary>
        public const string ErroListarPlataformaPropostas = "Falha ao listar as propostas da plataforma.";

        /// <summary>Registro de erro (500) do detalhe de proposta da plataforma.</summary>
        public const string ErroConsultarPlataformaProposta = "Falha ao consultar a proposta da plataforma.";

        /// <summary>Registro de erro (500) da visao geral da plataforma.</summary>
        public const string ErroConsultarPlataformaVisaoGeral = "Falha ao consultar a visão geral da plataforma.";

        /// <summary>Registro de erro (500) da lista de opcoes de locadoras da plataforma.</summary>
        public const string ErroListarOpcoesPlataformaLocadoras = "Falha ao listar as opções de locadoras da plataforma.";
    }
}
