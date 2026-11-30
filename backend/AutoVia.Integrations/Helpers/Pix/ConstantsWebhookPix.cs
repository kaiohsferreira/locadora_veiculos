namespace AutoVia.Integrations.Helpers.Pix
{
    /// <summary>
    /// Constantes da assinatura do aviso (webhook) do Mercado Pago (P7-BE-03, RF-33): chave do segredo na integracao PAGAMENTO,
    /// pares e segmentos do manifesto assinado, tamanhos e padroes do cabecalho e do data.id, e motivos curtos da recusa da
    /// assinatura (so log). Mensagens ficam em ConstantsMessage (AutoVia.Helpers, ConstantsMessage.PagamentoWebhook.cs).
    /// </summary>
    public static class ConstantsWebhookPix
    {
        /// <summary>Chave do segredo do aviso na integracao PAGAMENTO (integration_setting protegida).</summary>
        public const string ChaveWebhookSecret = "webhook_secret";

        /// <summary>Par do cabecalho x-signature com o instante do envio (texto recebido, sem conversao).</summary>
        public const string ParTs = "ts";

        /// <summary>Par do cabecalho x-signature com a assinatura HMAC-SHA256 em hexadecimal (64 caracteres).</summary>
        public const string ParV1 = "v1";

        /// <summary>Separador entre os pares do cabecalho x-signature.</summary>
        public const char SeparadorPares = ',';

        /// <summary>Separador entre a chave e o valor de cada par (corta no primeiro sinal).</summary>
        public const char SeparadorChaveValor = '=';

        /// <summary>Segmento do manifesto com o data.id em minusculas: id:{0};</summary>
        public const string SegmentoId = "id:{0};";

        /// <summary>Segmento do manifesto com o x-request-id: request-id:{0};</summary>
        public const string SegmentoRequestId = "request-id:{0};";

        /// <summary>Segmento do manifesto com o ts como texto recebido: ts:{0};</summary>
        public const string SegmentoTs = "ts:{0};";

        /// <summary>Tamanho maximo do cabecalho x-signature, em caracteres.</summary>
        public const int TamanhoMaximoAssinatura = 256;

        /// <summary>Tamanho maximo do cabecalho x-request-id, em caracteres.</summary>
        public const int TamanhoMaximoRequestId = 128;

        /// <summary>Padrao do x-request-id quando vier: letras, numeros, ponto, sublinhado, dois-pontos e hifen. Regex com \z.</summary>
        public const string PadraoRequestId = @"^[A-Za-z0-9._:-]{1,128}\z";

        /// <summary>Padrao do v1: 64 digitos hexadecimais, em maiusculas ou minusculas. Regex com \z.</summary>
        public const string PadraoV1 = @"^[0-9A-Fa-f]{64}\z";

        /// <summary>Padrao do data.id da query: so digitos, de 1 a 20. Regex com \z.</summary>
        public const string PadraoDataId = @"^[0-9]{1,20}\z";

        /// <summary>Padrao do ts quando vier com valor: so digitos, de 1 a 20 (segundos ou milissegundos, como texto). Regex com \z.</summary>
        public const string PadraoTs = @"^[0-9]{1,20}\z";

        /// <summary>Motivo de log da recusa: x-signature ausente ou vazia.</summary>
        public const string MotivoAusente = "AUSENTE";

        /// <summary>Motivo de log da recusa: x-signature malformada, acima do tamanho, com chave repetida ou parte sem '='.</summary>
        public const string MotivoFormato = "FORMATO";

        /// <summary>Motivo de log da recusa: sem o v1, ou o v1 nao tem 64 caracteres hexadecimais.</summary>
        public const string MotivoV1 = "V1";

        /// <summary>Motivo de log da recusa: x-request-id presente e fora do padrao.</summary>
        public const string MotivoRequestId = "REQUEST_ID";

        /// <summary>Motivo de log da recusa: o HMAC calculado com o segredo nao confere com o v1.</summary>
        public const string MotivoHmac = "HMAC";
    }
}
