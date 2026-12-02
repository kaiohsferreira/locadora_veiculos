namespace AutoVia.Helpers
{
    /// <summary>
    /// Mensagens da area da plataforma de usuarios (funcionarios e clientes das locadoras). Os registros informativos nao levam
    /// termo, nome, CPF, e-mail nem CNPJ: so o operador, a acao, o tipo da busca, o id do alvo, os ids devolvidos e as quantidades.
    /// A mensagem de funcionario nao encontrado e a de equipe (ErroEquipeFuncionarioNaoEncontrado), reaproveitada.
    /// </summary>
    public static partial class ConstantsMessage
    {
        /// <summary>400: o termo da busca de funcionarios nao e nome com 3 letras, CPF completo nem e-mail completo. Nao repete o termo.</summary>
        public const string ErroPlataformaBuscaTermoInvalido = "Informe o CPF completo, o e-mail completo ou ao menos 3 letras do nome.";

        /// <summary>400: o termo da busca de clientes nao e CPF completo nem e-mail completo (nome tambem recusado). Nao repete o termo.</summary>
        public const string ErroPlataformaBuscaClienteTermoInvalido = "Informe o CPF completo ou o e-mail completo.";

        /// <summary>500: falha ao buscar os funcionarios das locadoras.</summary>
        public const string ErroBuscarPlataformaFuncionarios = "Não foi possível buscar os funcionários.";

        /// <summary>500: falha ao buscar os clientes da plataforma.</summary>
        public const string ErroBuscarPlataformaClientes = "Não foi possível buscar os clientes.";

        /// <summary>500: falha ao desativar ou reativar o acesso do funcionario pela plataforma.</summary>
        public const string ErroAlterarSituacaoPlataformaFuncionario = "Não foi possível alterar o acesso do funcionário.";

        /// <summary>500 (so no log): falha ao aplicar a politica de cache sem armazenamento nas rotas da plataforma.</summary>
        public const string ErroPlataformaSemCache = "Não foi possível aplicar a política de cache da plataforma.";

        /// <summary>500 (so no log): falha ao verificar um teto por operador da plataforma. A resposta sai sem o detalhe.</summary>
        public const string ErroVerificarTetoPlataforma = "Não foi possível verificar o limite de requisições da plataforma.";

        /// <summary>Registro informativo da busca de funcionarios sem ids (nome e lista aberta). {0} = operador, {1} = tipo, {2} = itens, {3} = total.</summary>
        public const string LogPlataformaUsuariosBuscarFuncionarios = "Plataforma usuarios BUSCAR_FUNCIONARIOS: operador {0}, tipo {1}, itens {2}, total {3}.";

        /// <summary>Registro informativo da busca de funcionarios por CPF ou e-mail completo, com os ids devolvidos. {0} = operador, {1} = tipo, {2} = itens, {3} = total, {4} = ids.</summary>
        public const string LogPlataformaUsuariosBuscarFuncionariosComIds = "Plataforma usuarios BUSCAR_FUNCIONARIOS: operador {0}, tipo {1}, itens {2}, total {3}, ids {4}.";

        /// <summary>Registro informativo da busca de clientes, com os ids devolvidos (nunca o termo). {0} = operador, {1} = tipo, {2} = itens, {3} = ids.</summary>
        public const string LogPlataformaUsuariosBuscarClientes = "Plataforma usuarios BUSCAR_CLIENTES: operador {0}, tipo {1}, itens {2}, ids {3}.";

        /// <summary>Registro informativo da desativacao de acesso de funcionario. {0} = operador, {1} = funcionario.</summary>
        public const string LogPlataformaUsuariosDesativarFuncionario = "Plataforma usuarios DESATIVAR_FUNCIONARIO: operador {0}, funcionario {1}.";

        /// <summary>Registro informativo da desativacao pedida no estado em que o acesso ja estava. {0} = operador, {1} = funcionario.</summary>
        public const string LogPlataformaUsuariosDesativarFuncionarioSemEfeito = "Plataforma usuarios DESATIVAR_FUNCIONARIO_SEM_EFEITO: operador {0}, funcionario {1}.";

        /// <summary>Registro informativo da reativacao de acesso de funcionario. {0} = operador, {1} = funcionario.</summary>
        public const string LogPlataformaUsuariosReativarFuncionario = "Plataforma usuarios REATIVAR_FUNCIONARIO: operador {0}, funcionario {1}.";

        /// <summary>Registro informativo da reativacao pedida no estado em que o acesso ja estava. {0} = operador, {1} = funcionario.</summary>
        public const string LogPlataformaUsuariosReativarFuncionarioSemEfeito = "Plataforma usuarios REATIVAR_FUNCIONARIO_SEM_EFEITO: operador {0}, funcionario {1}.";

        /// <summary>Registro informativo da desativacao de funcionario recusada (404 ou 409). {0} = operador, {1} = funcionario, {2} = motivo.</summary>
        public const string LogPlataformaUsuariosDesativarFuncionarioRecusado = "Plataforma usuarios DESATIVAR_FUNCIONARIO RECUSADA: operador {0}, funcionario {1}, motivo {2}.";

        /// <summary>Registro informativo da reativacao de funcionario recusada (404 ou 409). {0} = operador, {1} = funcionario, {2} = motivo.</summary>
        public const string LogPlataformaUsuariosReativarFuncionarioRecusado = "Plataforma usuarios REATIVAR_FUNCIONARIO RECUSADA: operador {0}, funcionario {1}, motivo {2}.";

        /// <summary>500: falha ao bloquear ou desbloquear o cliente pela plataforma (so log; a resposta e a generica).</summary>
        public const string ErroAlterarSituacaoPlataformaCliente = "Não foi possível alterar a situação do cliente.";

        /// <summary>Registro informativo do bloqueio de cliente. {0} = operador, {1} = cliente (so o id).</summary>
        public const string LogPlataformaUsuariosBloquearCliente = "Plataforma usuarios BLOQUEAR_CLIENTE: operador {0}, cliente {1}.";

        /// <summary>Registro informativo do bloqueio pedido no estado em que o cliente ja estava. {0} = operador, {1} = cliente.</summary>
        public const string LogPlataformaUsuariosBloquearClienteSemEfeito = "Plataforma usuarios BLOQUEAR_CLIENTE_SEM_EFEITO: operador {0}, cliente {1}.";

        /// <summary>Registro informativo do desbloqueio de cliente. {0} = operador, {1} = cliente (so o id).</summary>
        public const string LogPlataformaUsuariosDesbloquearCliente = "Plataforma usuarios DESBLOQUEAR_CLIENTE: operador {0}, cliente {1}.";

        /// <summary>Registro informativo do desbloqueio pedido no estado em que o cliente ja estava. {0} = operador, {1} = cliente.</summary>
        public const string LogPlataformaUsuariosDesbloquearClienteSemEfeito = "Plataforma usuarios DESBLOQUEAR_CLIENTE_SEM_EFEITO: operador {0}, cliente {1}.";

        /// <summary>Registro informativo do bloqueio de cliente recusado (404). {0} = operador, {1} = cliente, {2} = motivo.</summary>
        public const string LogPlataformaUsuariosBloquearClienteRecusado = "Plataforma usuarios BLOQUEAR_CLIENTE RECUSADA: operador {0}, cliente {1}, motivo {2}.";

        /// <summary>Registro informativo do desbloqueio de cliente recusado (404). {0} = operador, {1} = cliente, {2} = motivo.</summary>
        public const string LogPlataformaUsuariosDesbloquearClienteRecusado = "Plataforma usuarios DESBLOQUEAR_CLIENTE RECUSADA: operador {0}, cliente {1}, motivo {2}.";

        /// <summary>Registro informativo de teto por operador atingido (429). {0} = operador, {1} = nome do teto. Sem dado pessoal.</summary>
        public const string LogPlataformaTetoAtingido = "Plataforma TETO_ATINGIDO: operador {0}, teto {1}";
    }
}
