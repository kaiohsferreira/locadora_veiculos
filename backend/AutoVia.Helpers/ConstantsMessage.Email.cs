namespace AutoVia.Helpers
{
    /// <summary>
    /// Mensagens da porta de e-mail (BE-3, integracao EMAIL). Arquivo parcial de ConstantsMessage.
    /// Textos do contrato integracao-email v1. Nenhum valor de destinatario, assunto ou corpo vai para mensagem.
    /// </summary>
    public static partial class ConstantsMessage
    {
        // --- Validacao da mensagem (BusinessException, 409) ---
        public const string ErroEmailMensagemInvalida = "A mensagem de e-mail é inválida.";

        // --- Integracao EMAIL (IntegrationException, 502) ---
        public const string ErroEmailProvedorNaoSuportado = "O provedor de e-mail configurado não é suportado.";
        public const string ErroEmailFakeForaDoDesenvolvimento = "O provedor de e-mail FAKE só pode ser usado em desenvolvimento.";
        public const string ErroEmailEnviar = "Não foi possível enviar o e-mail.";

        // --- Fila e caixa de teste (log / IntegrationException) ---
        public const string ErroEmailFilaCheia = "A fila de e-mails está cheia.";
        public const string ErroEmailGravarCaixaFake = "Não foi possível gravar a mensagem de e-mail de teste.";
        public const string ErroEmailProcessarFila = "Não foi possível processar a fila de e-mails.";

        // --- Registro tecnico (log): tipo da falha ou provedor, etiqueta e identificador do envio. ---
        public const string LogEmailTipoFalha = "Tipo da falha: {0}.";
        public const string LogEmailEnviado = "E-mail enviado: provedor {0}, etiqueta {1}, identificador {2}.";
        public const string LogEmailFalhaProvedor = "Falha no envio do e-mail: provedor {0}, etiqueta {1}, identificador {2}, motivo: {3}";
        public const string LogEmailFalhaInesperada = "Falha inesperada no envio do e-mail: provedor {0}, etiqueta {1}, identificador {2}. Tipo da falha: {3}.";
        public const string LogEmailMensagemDescartada = "Mensagem de e-mail descartada pela fila: etiqueta {0}, identificador {1}, motivo: {2}";

        // --- Provedor RESEND (IntegrationException, 502; BusinessException, 409 em recusa) ---
        public const string ErroEmailResendBaseUrlInvalida = "O endereço base da integração de e-mail não é o endereço oficial da API do Resend.";
        public const string ErroEmailResendChaveNaoProtegida = "A chave de API do Resend precisa estar marcada como protegida na configuração da integração de e-mail.";
        public const string ErroEmailResendChaveInvalida = "A chave de API do Resend está em um formato inválido.";
        public const string ErroEmailResendRemetenteInvalido = "O remetente configurado para o envio de e-mail pelo Resend é inválido.";
        public const string ErroEmailResendDestinatarioForaDoTeste = "Neste ambiente, o Resend só pode enviar para endereços de teste do próprio Resend.";
        public const string ErroEmailResendRecusado = "O Resend recusou a mensagem de e-mail por dados inválidos ou incompletos.";
        public const string ErroEmailResendCredencial = "O Resend recusou o acesso: confira a chave de API, as permissões da chave e a verificação do domínio remetente.";
        public const string ErroEmailResendLimite = "O Resend recusou o envio por limite de requisições ou cota de e-mails.";
        public const string ErroEmailResendIndisponivel = "O Resend está indisponível ou não respondeu dentro do tempo limite.";
        public const string ErroEmailResendRespostaInesperada = "O Resend respondeu de um jeito inesperado.";
    }
}
