using AutoVia.Api.Filters;
using AutoVia.Api.Requests.ClienteDocumento;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Clientes;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Documento;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System;
using System.Collections.Generic;
using System.IO;
using System.Threading.Tasks;

namespace AutoVia.Api.Controllers
{
    /// <summary>
    /// Leitura automatica da CNH (P2-BE-04, RF-09, lote 4 de 30/11/2026). Rota publica (a tela 21 le a imagem antes de o visitante
    /// ter conta), com limite proprio por IP. Le a imagem enviada na hora e nao grava a imagem nem o resultado. Sem regra de
    /// negocio aqui: a entrada e validada pelo FluentValidation e a leitura fica no ILeituraCnhService.
    /// </summary>
    [ApiController]
    [Route(ConstantsValues.RotaLeituraCnh)]
    public class ClienteCnhLeituraController : ControllerBase
    {
        private readonly ILeituraCnhService _leituraCnhService;
        private readonly ILogService _logService;

        public ClienteCnhLeituraController(ILeituraCnhService leituraCnhService, ILogService logService)
        {
            _leituraCnhService = leituraCnhService;
            _logService = logService;
        }

        /// <summary>
        /// LerCnh - Le numero, categoria e validade da CNH da imagem enviada (JPG ou PNG, ate 4 MB) e informa se a equipe precisa
        /// conferir. Rota publica, com limite proprio por IP. Nao grava a imagem nem o resultado. Nao devolve o nome do provedor.
        /// </summary>
        [HttpPost]
        [AllowAnonymous]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteLeituraCnh)]
        [TypeFilter(typeof(TetoLeituraCnhFilter))]
        [RequestSizeLimit(ConstantsDocumento.TamanhoMaximoBytes + ConstantsValues.FolgaCorpoMultipartFotoVeiculo)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [ProducesResponseType(typeof(ReturnLeituraCnhVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status502BadGateway)]
        public async Task<IActionResult> LerCnh([FromForm] LerCnhRequest request)
        {
            string? nomeArquivo = null;

            try
            {
                IFormFile arquivo = request.Arquivo ?? throw CriarRecusaDoArquivo();
                nomeArquivo = arquivo.FileName;

                byte[] conteudo = await LerArquivoAsync(arquivo);

                ReturnLeituraCnhVO retorno = await _leituraCnhService.LerAsync(conteudo, arquivo.FileName, HttpContext.RequestAborted);

                return Ok(retorno);
            }
            catch (ValidationException)
            {
                throw;
            }
            catch (IntegrationException)
            {
                throw;
            }
            catch (OperationCanceledException) when (HttpContext.RequestAborted.IsCancellationRequested)
            {
                // Cancelamento do cliente (ele desistiu do envio) nao e erro do sistema: sem log, como no webhook.
                throw;
            }
            catch (BusinessException ex)
            {
                // Recusa de negocio sempre entra no log antes de subir (regra do Kaio, 16/11).
                _logService.Write(ex, ConstantsMessage.ErroDocumentoLerCnh, GetType().ToString());
                throw;
            }
            catch (Exception ex)
            {
                // Log e excecao que sobe sem o nome do arquivo, em forma crua e codificada em URL (M4, 30/11/2026).
                List<string> valores = new List<string>();
                SensitiveDataMasker.AdicionarVariantes(valores, nomeArquivo);
                Exception mascarada = SensitiveDataMasker.MaskException(ex, valores);
                _logService.Write(mascarada, ConstantsMessage.ErroDocumentoLerCnh, GetType().ToString());

                throw mascarada;
            }
        }

        /// <summary>Recusa do arquivo ausente, como 400 no campo arquivo (o validador ja barra antes; isto e so a defesa).</summary>
        private static ValidationException CriarRecusaDoArquivo()
        {
            string mensagem = ConstantsMessage.ErroDocumentoImagemObrigatoria;
            List<ValidationFailure> falhas = new List<ValidationFailure> { new ValidationFailure(ConstantsValues.CampoArquivoLeituraCnh, mensagem) };

            return new ValidationException(mensagem, falhas);
        }

        /// <summary>Copia o arquivo enviado para a memoria. A aplicacao nao grava nada em disco nem no banco. O framework pode usar arquivo temporario durante a requisicao para corpo acima do buffer, apagado no fim dela (P7, 30/11/2026).</summary>
        private static async Task<byte[]> LerArquivoAsync(IFormFile arquivo)
        {
            using MemoryStream memoria = new MemoryStream();
            using Stream fluxo = arquivo.OpenReadStream();

            await fluxo.CopyToAsync(memoria);

            return memoria.ToArray();
        }
    }
}
