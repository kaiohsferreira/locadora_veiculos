namespace AutoVia.Helpers
{
    /// <summary>
    /// Valores do aviso (webhook) do Mercado Pago que da baixa automatica da cobranca PIX (P7-BE-03, RF-33; contrato
    /// pagamento-webhook v1): politica e limite do aviso, tamanho do corpo, rota e nomes dos cabecalhos e parametros, tipo do
    /// aviso, padrao da referencia PIX propria e motivos curtos do log. Arquivo parcial de ConstantsValues.
    /// </summary>
    public static partial class ConstantsValues
    {
        /// <summary>Politica de limite do aviso do Mercado Pago (por IP, janela de um minuto).</summary>
        public const string PoliticaLimiteWebhookPagamento = "AutoViaWebhookPagamento";

        /// <summary>Chave de configuracao do limite de avisos por minuto (opcional; ausente, zero ou negativa cai no padrao).</summary>
        public const string ChaveLimiteWebhookPagamento = "Pagamentos:LimiteWebhookPorMinuto";

        /// <summary>Padrao do limite de avisos por minuto e por IP.</summary>
        public const int LimiteWebhookPagamentoPorMinutoPadrao = 120;

        /// <summary>Tamanho maximo do corpo do aviso, em bytes (16 KB). O corpo e consumido e descartado.</summary>
        public const int TamanhoMaximoCorpoWebhookPagamento = 16384;

        /// <summary>Rota base dos avisos de pagamento.</summary>
        public const string RotaWebhookPagamento = "api/pagamentos/webhook";

        /// <summary>Rota do aviso do Mercado Pago: api/pagamentos/webhook/mercadopago.</summary>
        public const string RotaWebhookMercadoPago = "mercadopago";

        /// <summary>Cabecalho com o ts e a assinatura v1 do aviso (ts=..,v1=..).</summary>
        public const string CabecalhoAssinaturaWebhook = "x-signature";

        /// <summary>Cabecalho opcional com o identificador da requisicao, que entra no manifesto assinado.</summary>
        public const string CabecalhoRequestIdWebhook = "x-request-id";

        /// <summary>Parametro de consulta com o id do pagamento no provedor (nome com ponto, lido fora do model binding).</summary>
        public const string ParametroDataIdWebhook = "data.id";

        /// <summary>Parametro de consulta com o tipo do aviso (opcional; ausente segue como payment).</summary>
        public const string ParametroTipoWebhook = "type";

        /// <summary>Unico tipo de aviso tratado pela baixa; qualquer outro tipo recebe 200 ignorado.</summary>
        public const string TipoAvisoPagamento = "payment";

        /// <summary>
        /// Padrao da referencia PIX propria no provedor. Tres formas: PAG-{id_pagamento}; PAG-{id_pagamento}-{14 digitos} (validade
        /// anterior, na repeticao de PIX expirado); PAG-{id_pagamento}-C{identificador} (PIX recuperado depois de cancelado em
        /// corrida, C2 de 30/11/2026). O identificador do provedor de teste tem hifen (FAKE-...), por isso a classe o aceita. O
        /// prefixo vem de PixPrefixoReferencia e o sufixo -C de PixSufixoReferenciaCancelado. Regex com \z para nao aceitar quebra
        /// de linha no fim. O limite total de 64 caracteres e conferido em RegrasBaixaAutomaticaPix.ClassificarReferencia.
        /// </summary>
        public const string PadraoReferenciaPixNosso = "^" + PixPrefixoReferencia + @"([0-9]{1,9})(-[0-9]{14}|" + PixSufixoReferenciaCancelado + @"[A-Za-z0-9_-]{1,56})?\z";

        /// <summary>Motivo de log: aviso de uma caucao (CAUCAO-RES-n), recebido 200 sem consulta ao banco.</summary>
        public const string MotivoAvisoCaucao = "CAUCAO";

        /// <summary>Motivo de log: aviso que nao e de cobranca PIX nossa (referencia, tipo ou cobranca ausente ou desativada).</summary>
        public const string MotivoAvisoNaoENosso = "NAO_E_NOSSO";

        /// <summary>Motivo de log: cobranca cancelada no sistema com dinheiro recebido no provedor. Tratar a mao.</summary>
        public const string MotivoAvisoEstadoDaCobranca = "ESTADO_DA_COBRANCA";

        /// <summary>Motivo de log: o provedor nao devolveu o pagamento como aprovado (pendente, recusado, estornado ou outro).</summary>
        public const string MotivoAvisoEstadoDoProvedor = "ESTADO_DO_PROVEDOR";

        /// <summary>Motivo de log: valor do pagamento no provedor diferente do valor da cobranca. Tratar a mao.</summary>
        public const string MotivoAvisoValorDivergente = "VALOR_DIVERGENTE";

        /// <summary>Motivo de log: identificador gravado na cobranca diferente do pagamento avisado. Tratar a mao.</summary>
        public const string MotivoAvisoIdentificadorDivergente = "IDENTIFICADOR_DIVERGENTE";

        /// <summary>Motivo de log: aviso de tipo diferente de payment (200 ignorado).</summary>
        public const string MotivoAvisoTipoDoAviso = "TIPO_DO_AVISO";

        /// <summary>Motivo de log: o provedor nao conhece o pagamento avisado (404 ou 400 na consulta; 200 ignorado).</summary>
        public const string MotivoAvisoProvedorNaoConhece = "PROVEDOR_NAO_CONHECE";

        /// <summary>Lugar da cobranca no log quando o aviso nao chega a uma cobranca nossa (tipo diferente, caucao, referencia de outro sistema ou provedor sem o pagamento).</summary>
        public const string MarcadorCobrancaNaoIdentificada = "não identificada";
    }
}
