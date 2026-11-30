using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Aviso do Mercado Pago que da baixa automatica da cobranca PIX (P7-BE-03, RF-33; contrato pagamento-webhook v1). Recebe os
    /// valores crus da requisicao (cabecalhos x-signature e x-request-id; parametros data.id e type da query) e faz todo o fluxo:
    /// assinatura, segredo, tipo, consulta no provedor, referencia e baixa atomica. Retorna sem excecao quando o aviso foi
    /// tratado (processado, repetido ou ignorado; o motivo vai so para o log). Lanca UnauthorizedException (401),
    /// ValidationException (400, data.id) ou IntegrationException (502, texto fixo) nos demais casos.
    /// </summary>
    public interface IPagamentoWebhookService
    {
        /// <summary>Processa o aviso do Mercado Pago: confere a assinatura antes de qualquer consulta e da baixa so quando tudo confere.</summary>
        Task ProcessarAvisoMercadoPagoAsync(string? xSignature, string? xRequestId, string? dataId, string? tipo, CancellationToken cancellationToken = default);
    }
}
