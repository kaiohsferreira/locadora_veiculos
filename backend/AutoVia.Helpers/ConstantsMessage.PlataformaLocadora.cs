namespace AutoVia.Helpers
{
    /// <summary>
    /// Mensagens da area da plataforma de locadoras (lista, detalhe e situacao). A frase de locadora nao encontrada e a constante
    /// ErroClienteLocadoraEmpresaNaoEncontrada (mesmo texto, reaproveitada). Os registros informativos nao levam termo de busca,
    /// nome, CNPJ nem e-mail: so o operador, a acao, o id da locadora e as quantidades.
    /// </summary>
    public static partial class ConstantsMessage
    {
        /// <summary>409: a situacao da empresa operadora da plataforma nao pode ser alterada (vale para desativar e para reativar).</summary>
        public const string ErroPlataformaOperadoraNaoDesativa = "A situação da locadora operadora da plataforma não pode ser alterada.";

        /// <summary>Registro informativo da desativacao recusada (404 ou 409). {0} = operador, {1} = locadora, {2} = motivo.</summary>
        public const string LogPlataformaLocadoraDesativarRecusada = "Plataforma locadoras DESATIVAR RECUSADA: operador {0}, locadora {1}, motivo {2}.";

        /// <summary>Registro informativo da reativacao recusada (404 ou 409). {0} = operador, {1} = locadora, {2} = motivo.</summary>
        public const string LogPlataformaLocadoraReativarRecusada = "Plataforma locadoras REATIVAR RECUSADA: operador {0}, locadora {1}, motivo {2}.";

        /// <summary>500: falha ao listar as locadoras da plataforma.</summary>
        public const string ErroListarPlataformaLocadoras = "Não foi possível listar as locadoras da plataforma.";

        /// <summary>500: falha ao consultar uma locadora da plataforma (detalhe).</summary>
        public const string ErroConsultarPlataformaLocadora = "Não foi possível consultar a locadora da plataforma.";

        /// <summary>500: falha ao desativar ou reativar a locadora.</summary>
        public const string ErroAlterarSituacaoPlataformaLocadora = "Não foi possível alterar a situação da locadora.";

        /// <summary>Registro informativo da listagem. {0} = id do operador, {1} = itens na pagina, {2} = total.</summary>
        public const string LogPlataformaLocadoraListar = "Plataforma locadoras LISTAR: operador {0}, itens {1}, total {2}.";

        /// <summary>Registro informativo do detalhe. {0} = id do operador, {1} = id da locadora.</summary>
        public const string LogPlataformaLocadoraVerDetalhe = "Plataforma locadoras VER_DETALHE: operador {0}, locadora {1}.";

        /// <summary>Registro informativo da desativacao. {0} = operador, {1} = locadora, {2} = sessoes invalidadas.</summary>
        public const string LogPlataformaLocadoraDesativar = "Plataforma locadoras DESATIVAR: operador {0}, locadora {1}, sessoes invalidadas {2}.";

        /// <summary>Registro informativo da desativacao pedida no estado em que a locadora ja estava. {0} = operador, {1} = locadora, {2} = sessoes invalidadas.</summary>
        public const string LogPlataformaLocadoraDesativarSemEfeito = "Plataforma locadoras DESATIVAR_SEM_EFEITO: operador {0}, locadora {1}, sessoes invalidadas {2}.";

        /// <summary>Registro informativo da reativacao. {0} = operador, {1} = locadora, {2} = sessoes invalidadas.</summary>
        public const string LogPlataformaLocadoraReativar = "Plataforma locadoras REATIVAR: operador {0}, locadora {1}, sessoes invalidadas {2}.";

        /// <summary>Registro informativo da reativacao pedida no estado em que a locadora ja estava. {0} = operador, {1} = locadora, {2} = sessoes invalidadas.</summary>
        public const string LogPlataformaLocadoraReativarSemEfeito = "Plataforma locadoras REATIVAR_SEM_EFEITO: operador {0}, locadora {1}, sessoes invalidadas {2}.";
    }
}
