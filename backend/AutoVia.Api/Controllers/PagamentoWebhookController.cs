using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Pagamento;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Api.Controllers
{
    /// <summary>
    /// Aviso do Mercado Pago que da baixa automatica da cobranca PIX (P7-BE-03, RF-33). Rota anonima, sem login: quem chama e
    /// o provedor, e a assinatura do aviso (x-signature, pelo webhook_secret) e o que decide. Limite proprio por IP e teto de
    /// corpo de 16 KB; o corpo e consumido e descartado, porque nenhum campo dele decide nada. Sem regra de negocio: os valores
    /// crus vao para o IPagamentoWebhookService, que faz todo o fluxo. Erros viram ProblemDetails no ErrorHandlingMiddleware.
    /// </summary>
    [ApiController]
    [Route(ConstantsValues.RotaWebhookPagamento)]
    public class PagamentoWebhookController : ControllerBase
    {
        private readonly IPagamentoWebhookService _pagamentoWebhookService;
        private readonly ILogService _logService;

        public PagamentoWebhookController(IPagamentoWebhookService pagamentoWebhookService, ILogService logService)
        {
            _pagamentoWebhookService = pagamentoWebhookService;
            _logService = logService;
        }

        /// <summary>
        /// ReceberMercadoPago - Recebe o aviso do Mercado Pago. Confere a assinatura antes de consultar o pagamento no provedor e
        /// so da baixa quando a assinatura, o provedor, a referencia e o valor conferem. Devolve 200 com { recebido: true } em
        /// todos os casos tratados (processado, repetido ou ignorado); 401 para assinatura ausente ou invalida e para data.id
        /// fora do padrao (conferido junto com a assinatura, antes do segredo); 400 so para data.id ausente com assinatura valida
        /// e para corpo acima de 16 KB; 429 acima de 120 avisos por minuto e por IP; 502 para falha de configuracao ou do
        /// provedor. Rota publica, sem token.
        /// </summary>
        [HttpPost(ConstantsValues.RotaWebhookMercadoPago)]
        [AllowAnonymous]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteWebhookPagamento)]
        [RequestSizeLimit(ConstantsValues.TamanhoMaximoCorpoWebhookPagamento)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [ProducesResponseType(typeof(ReturnWebhookPagamentoVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status502BadGateway)]
        public async Task<IActionResult> ReceberMercadoPago(CancellationToken cancellationToken)
        {
            try
            {
                await Request.Body.CopyToAsync(Stream.Null, cancellationToken);

                string? xSignature = Request.Headers[ConstantsValues.CabecalhoAssinaturaWebhook].ToString();
                string? xRequestId = Request.Headers[ConstantsValues.CabecalhoRequestIdWebhook].ToString();
                string? dataId = Request.Query[ConstantsValues.ParametroDataIdWebhook].ToString();
                string? tipo = Request.Query[ConstantsValues.ParametroTipoWebhook].ToString();

                await _pagamentoWebhookService.ProcessarAvisoMercadoPagoAsync(xSignature, xRequestId, dataId, tipo, cancellationToken);

                ReturnWebhookPagamentoVO retorno = new ReturnWebhookPagamentoVO { Recebido = true };

                return Ok(retorno);
            }
            catch (UnauthorizedException)
            {
                throw;
            }
            catch (ValidationException)
            {
                throw;
            }
            catch (IntegrationException)
            {
                throw;
            }
            catch (BadHttpRequestException)
            {
                // Corpo acima do teto (413 do Kestrel): recusa do cliente, sem registro de erro (contrato A2).
                throw;
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                // Cancelamento pedido pelo chamador: nao e falha do sistema (contrato A2).
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroWebhookPagamento, GetType().ToString());
                throw;
            }
        }
    }
}
