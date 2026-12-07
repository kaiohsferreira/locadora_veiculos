namespace AutoVia.Integrations.Helpers.Email
{
    /// <summary>
    /// Constantes da porta de e-mail (BE-3): chaves da integracao EMAIL, nome do provedor FAKE,
    /// limites de validacao, capacidade da fila e formato da caixa de teste.
    /// Mensagens ficam em ConstantsMessage (AutoVia.Helpers, arquivo ConstantsMessage.Email.cs).
    /// </summary>
    public static class ConstantsEmail
    {
        // --- Chaves de integration_setting (EMAIL) ---
        public const string ChaveProvedor = "provedor";
        public const string ChaveRemetenteEmail = "remetente_email";
        public const string ChaveRemetenteNome = "remetente_nome";

        // --- Nome do provedor de teste (valor da chave 'provedor') ---
        public const string ProvedorFake = "FAKE";

        // --- Fila em memoria e registro do FAKE ---
        public const int CapacidadeFila = 100;
        public const int LimiteRegistrosFake = 500;

        // --- Limites de validacao da mensagem ---
        public const int DestinatarioEmailTamanhoMaximo = 254;
        public const int DestinatarioNomeTamanhoMaximo = 120;
        public const int AssuntoTamanhoMaximo = 200;

        /// <summary>Padrao de e-mail com \z para nao aceitar quebra de linha no fim.</summary>
        public const string PadraoEmail = @"^[^@\s]+@[^@\s]+\.[^@\s]+\z";

        /// <summary>Caracteres de quebra de linha: proibidos em assunto e nome (evita injecao de cabecalho).</summary>
        public static readonly char[] CaracteresQuebraDeLinha = { '\r', '\n' };

        // --- Caixa de teste do provedor FAKE (App_Data/email-fake, so em Development + SANDBOX) ---
        public const string PastaAppData = "App_Data";
        public const string PastaEmailFake = "email-fake";
        public const string ExtensaoArquivoFake = ".txt";
        public const string FormatoIdentificadorData = "yyyyMMddHHmmssfff";
        public const string SeparadorIdentificador = "-";
        public const string RotuloDe = "De: ";
        public const string RotuloPara = "Para: ";
        public const string RotuloAssunto = "Assunto: ";
        public const string RotuloTexto = "--- Texto ---";
        public const string RotuloHtml = "--- HTML ---";
        public const string AberturaEndereco = " <";
        public const string FechamentoEndereco = ">";

        // --- Provedor RESEND (API de envio, cabecalhos do pedido) ---
        public const string ChaveApiKey = "api_key";
        public const string ProvedorResend = "RESEND";
        public const string CabecalhoAutorizacao = "Authorization";
        public const string PrefixoBearer = "Bearer ";
        public const string CabecalhoUserAgent = "User-Agent";
        public const string UserAgentProduto = "AutoVia";
        public const string UserAgentVersao = "1.0";
        public const string UserAgentResend = UserAgentProduto + "/" + UserAgentVersao;
        public const string ResendEsquema = "https";
        public const string ResendSeparadorEsquema = "://";
        public const string ResendHost = "api.resend.com";
        public const string ResendBaseUrlPermitida = ResendEsquema + ResendSeparadorEsquema + ResendHost;

        /// <summary>
        /// Maior codigo ASCII (127). O endereco base com caractere acima disso e recusado antes da comparacao.
        /// Defesa em profundidade: a comparacao (sem diferenciar maiusculas) ja recusa hoje letras como o i sem ponto (U+0131)
        /// e o s longo (U+017F); esta checagem garante a recusa mesmo se a comparacao mudar.
        /// </summary>
        public const int LimiteCaractereAscii = 127;
        public const string ResendRecursoEmails = "/emails";
        public const string ResendDominioTeste = "resend.dev";
        public const string ResendTagNome = "etiqueta";
        public const string PadraoEtiquetaResend = @"^[A-Za-z0-9_\-]{1,256}\z";
        public const string PadraoChaveResend = @"^re_[A-Za-z0-9_\-]+\z";
        public const int ChaveApiKeyTamanhoMaximo = 256;
        public const string PadraoEmailRemetente = @"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)+\z";
        public const int RemetenteEmailTamanhoMaximo = 254;
        public const int RemetenteNomeTamanhoMaximo = 120;
        public static readonly char[] CaracteresProibidosNomeRemetente = { '<', '>', '"', ',', ';', '@', '\\' };
        public const string FormatoRemetente = "{0} <{1}>";
        public const char SeparadorDominio = '@';
        public const int IdentificadorEnvioTamanhoMaximo = 256;

        /// <summary>Identificador do envio: so letras ASCII, numeros, _ e -, de 1 a 256 (vai para o log e para a Idempotency-Key). Com \z para nao aceitar quebra de linha no fim.</summary>
        public const string PadraoIdentificadorEnvio = @"^[A-Za-z0-9_\-]{1,256}\z";
        public const string FormatoIdentificadorEnvio = "N";
        public const int HttpStatusRequisicaoRecusada = 400;
        public const int HttpStatusNaoAutorizado = 401;
        public const int HttpStatusProibido = 403;
        public const int HttpStatusNaoProcessavel = 422;
        public const int HttpStatusLimiteRequisicoes = 429;
        public const int HttpStatusErroServidorMinimo = 500;

        // --- Log ---
        public const string MarcadorAusente = "-";
    }
}
