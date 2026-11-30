using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Communication.Pix;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Pix;
using AutoVia.Integrations.Interfaces;
using FluentValidation;
using FluentValidation.Results;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Fluxo do aviso do Mercado Pago (P7-BE-03, RF-33; contrato pagamento-webhook v1), nesta ordem real: formato dos
    /// cabecalhos (x-signature e x-request-id; ts so com digitos) e formato do data.id (1 a 20 digitos), ambos ANTES do
    /// segredo, sem ler configuracao (formato ruim vira 401); webhook_secret da integracao PAGAMENTO (falha de configuracao
    /// vira 502 com texto fixo, sem o nome da chave); HMAC (401; aqui acaba o que um anonimo sem o segredo alcanca); tipo
    /// diferente de payment (200 ignorado); data.id ausente (400, so com assinatura valida); consulta do pagamento no provedor
    /// (404 e 400 viram 200 ignorado; falha vira 502); referencia (caucao e referencia que nao e nossa viram 200 sem banco); e
    /// a baixa atomica, que aplica a regra pura dentro da trava. Nos 502 a RESPOSTA leva so o texto fixo; a causa (que pode
    /// trazer o NOME da chave, nunca o valor) vai na cadeia da excecao, que o ErrorHandlingMiddleware registra uma vez
    /// (contrato A8). Registra no log so o id da cobranca, o id do pagamento no provedor, a decisao e o motivo curto: nunca
    /// cabecalho, segredo, corpo, e-mail, CPF, nome, QR ou copia e cola.
    /// </summary>
    public class PagamentoWebhookService : IPagamentoWebhookService
    {
        private readonly IPagamentoRepository _pagamentoRepository;
        private readonly IPixGateway _pixGateway;
        private readonly IIntegrationResolver _integrationResolver;
        private readonly IRelogio _relogio;
        private readonly ILogService _logService;

        public PagamentoWebhookService(IPagamentoRepository pagamentoRepository, IPixGateway pixGateway, IIntegrationResolver integrationResolver, IRelogio relogio, ILogService logService)
        {
            _pagamentoRepository = pagamentoRepository;
            _pixGateway = pixGateway;
            _integrationResolver = integrationResolver;
            _relogio = relogio;
            _logService = logService;
        }

        /// <summary>Processa o aviso do Mercado Pago, na ordem do contrato: assinatura antes de qualquer consulta e da baixa.</summary>
        public async Task ProcessarAvisoMercadoPagoAsync(string? xSignature, string? xRequestId, string? dataId, string? tipo, CancellationToken cancellationToken = default)
        {
            try
            {
                AssinaturaWebhookMercadoPago.PartesAssinatura partes = ConferirCabecalhos(xSignature, xRequestId);
                ConferirFormatoDataId(dataId);
                string segredo = await LerSegredoAsync(cancellationToken);
                ConferirAssinatura(partes, dataId, segredo);

                if (TipoDiferenteDePagamento(tipo))
                {
                    // O data.id so entra no log depois de conferido como digitos (ou sai o marcador, se nao veio).
                    string idProvedorLog = string.IsNullOrEmpty(dataId) ? ConstantsValues.MarcadorCobrancaNaoIdentificada : dataId;
                    RegistrarIgnorado(ConstantsValues.MarcadorCobrancaNaoIdentificada, idProvedorLog, ConstantsValues.MotivoAvisoTipoDoAviso);
                    return;
                }

                string idProvedor = ConferirDataIdAposAssinatura(dataId);

                await ProcessarPagamentoAsync(idProvedor, cancellationToken);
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

        /// <summary>Confere o formato dos cabecalhos sem ler a configuracao. Recusa: log com o motivo curto e 401.</summary>
        private AssinaturaWebhookMercadoPago.PartesAssinatura ConferirCabecalhos(string? xSignature, string? xRequestId)
        {
            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato(xSignature, xRequestId);

            if (!formato.Valido || formato.Partes == null)
            {
                throw RecusarAssinatura(formato.Motivo);
            }

            return formato.Partes;
        }

        /// <summary>
        /// Le o webhook_secret pela integracao PAGAMENTO, aparado (espaco ou quebra de linha no fim nao derruba a assinatura;
        /// contrato A10). Integracao invalida, chave ausente, vazia ou com o marcador de definir: IntegrationException com
        /// texto fixo para a resposta. Nao registra aqui: a causa (que traz o nome da chave, nunca o valor) vai na cadeia e o
        /// ErrorHandlingMiddleware registra uma vez (contrato A8).
        /// </summary>
        private async Task<string> LerSegredoAsync(CancellationToken cancellationToken)
        {
            try
            {
                ConfiguracaoIntegracao configuracao = await _integrationResolver.ResolveAsync(ConstantsIntegration.Pagamento, cancellationToken);
                string segredo = configuracao.GetRequired(ConstantsWebhookPix.ChaveWebhookSecret).Trim();

                return segredo;
            }
            catch (IntegrationException ex)
            {
                throw new IntegrationException(ConstantsIntegration.Pagamento, ConstantsMessage.ErroWebhookPagamentoIndisponivel, ex);
            }
        }

        /// <summary>Confere o HMAC com o segredo. Falso: log com o motivo HMAC e 401; nada mais e consultado.</summary>
        private void ConferirAssinatura(AssinaturaWebhookMercadoPago.PartesAssinatura partes, string? dataId, string? segredo)
        {
            if (!AssinaturaWebhookMercadoPago.ConferirHmac(partes, dataId, segredo))
            {
                throw RecusarAssinatura(ConstantsWebhookPix.MotivoHmac);
            }
        }

        /// <summary>Monta a recusa da assinatura: log com o motivo curto e a excecao de 401, com a mensagem do projeto.</summary>
        private UnauthorizedException RecusarAssinatura(string? motivo)
        {
            _logService.WriteInfo(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogWebhookPagamentoAssinaturaRecusada, motivo), GetType().ToString());

            return new UnauthorizedException(ConstantsMessage.ErroWebhookPagamentoAssinaturaInvalida);
        }

        /// <summary>Verdadeiro quando o tipo do aviso esta presente e e diferente de payment, sem diferenciar maiusculas.</summary>
        private static bool TipoDiferenteDePagamento(string? tipo)
        {
            return !string.IsNullOrWhiteSpace(tipo) && !string.Equals(tipo.Trim(), ConstantsValues.TipoAvisoPagamento, StringComparison.OrdinalIgnoreCase);
        }

        /// <summary>
        /// data.id presente (nao vazio) tem de ser so digitos, de 1 a 20, ANTES de ler o segredo e de calcular o HMAC (contrato A3).
        /// Fora do padrao (inclusive repetido, que chega com virgula) e 401 com o motivo FORMATO. Ausente segue: o manifesto sai
        /// sem o par e, com HMAC valido, o 400 vem depois. O valor nao vai para o log.
        /// </summary>
        private void ConferirFormatoDataId(string? dataId)
        {
            if (!string.IsNullOrEmpty(dataId) && !Regex.IsMatch(dataId, ConstantsWebhookPix.PadraoDataId))
            {
                throw RecusarAssinatura(ConstantsWebhookPix.MotivoFormato);
            }
        }

        /// <summary>
        /// data.id depois de assinatura valida: ausente vira 400 com log de informacao e texto fixo, sem o valor (contrato A9).
        /// Quando presente, ja foi conferido como digitos antes do segredo.
        /// </summary>
        private string ConferirDataIdAposAssinatura(string? dataId)
        {
            if (string.IsNullOrEmpty(dataId))
            {
                _logService.WriteInfo(ConstantsMessage.LogWebhookPagamentoAvisoInvalido, GetType().ToString());

                throw new ValidationException(new List<ValidationFailure>
                {
                    new ValidationFailure(ConstantsValues.ParametroDataIdWebhook, ConstantsMessage.ErroWebhookPagamentoAvisoInvalido)
                });
            }

            return dataId;
        }

        /// <summary>Consulta o pagamento no provedor e decide: sem o pagamento no provedor, ignora; referencia de caucao ou de outro sistema, ignora sem banco; senao, baixa.</summary>
        private async Task ProcessarPagamentoAsync(string idProvedor, CancellationToken cancellationToken)
        {
            PixCobrancaResultado? resultado = await ConsultarProvedorAsync(idProvedor, cancellationToken);

            if (resultado == null)
            {
                RegistrarIgnorado(ConstantsValues.MarcadorCobrancaNaoIdentificada, idProvedor, ConstantsValues.MotivoAvisoProvedorNaoConhece);
                return;
            }

            ReferenciaDoAviso referencia = RegrasBaixaAutomaticaPix.ClassificarReferencia(resultado.ReferenciaExterna, out int idPagamento);

            if (referencia == ReferenciaDoAviso.CAUCAO)
            {
                RegistrarIgnorado(ConstantsValues.MarcadorCobrancaNaoIdentificada, idProvedor, ConstantsValues.MotivoAvisoCaucao);
                return;
            }

            if (referencia == ReferenciaDoAviso.OUTRA)
            {
                RegistrarIgnorado(ConstantsValues.MarcadorCobrancaNaoIdentificada, idProvedor, ConstantsValues.MotivoAvisoNaoENosso);
                return;
            }

            await BaixarAsync(idPagamento, idProvedor, resultado);
        }

        /// <summary>
        /// Consulta o pagamento pelo id do provedor. Nao conhecido (404 ou 400 do provedor, que chegam como NotFound ou Business):
        /// nulo, e o aviso fica ignorado. Falha do provedor: IntegrationException com texto fixo, sem log aqui (o
        /// ErrorHandlingMiddleware registra uma vez, com a cadeia).
        /// </summary>
        private async Task<PixCobrancaResultado?> ConsultarProvedorAsync(string idProvedor, CancellationToken cancellationToken)
        {
            try
            {
                return await _pixGateway.ConsultarCobrancaAsync(idProvedor, cancellationToken);
            }
            catch (NotFoundException)
            {
                return null;
            }
            catch (BusinessException)
            {
                return null;
            }
            catch (IntegrationException ex)
            {
                // Sem registro aqui: o ErrorHandlingMiddleware registra uma vez, com a cadeia (contrato A8).
                throw new IntegrationException(ConstantsIntegration.Pagamento, ConstantsMessage.ErroWebhookPagamentoIndisponivel, ex);
            }
        }

        /// <summary>
        /// Monta o registro do aviso com o que o provedor confirmou (aprovado = PAGA) e chama a baixa atomica. Sem data de
        /// aprovacao, usa a data de hoje e registra. A decisao vai para o log.
        /// </summary>
        private async Task BaixarAsync(int idPagamento, string idProvedor, PixCobrancaResultado resultado)
        {
            DateTime agora = _relogio.Agora;
            DateTime? pagoEm = resultado.PagoEm;

            if (!pagoEm.HasValue)
            {
                _logService.WriteInfo(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogWebhookPagamentoSemDataDeAprovacao, idPagamento), GetType().ToString());
            }

            DateOnly dataPagamento = DateOnly.FromDateTime(pagoEm ?? agora);

            AvisoPagamentoPixRegistro aviso = new AvisoPagamentoPixRegistro
            {
                IdTransacao = resultado.IdentificadorProvedor,
                ProvedorAprovou = resultado.Status == PixStatusCobranca.PAGA,
                Valor = resultado.Valor,
                Referencia = resultado.ReferenciaExterna,
                PagoEm = pagoEm
            };

            (Pagamento? Cobranca, DecisaoBaixaAviso Decisao) baixa = await _pagamentoRepository.BaixarPorAvisoAsync(idPagamento, aviso, dataPagamento, agora);

            RegistrarDecisao(idPagamento, idProvedor, baixa.Decisao);
        }

        /// <summary>Registra a decisao da baixa: baixada, repetida, divergente (tratar a mao) ou ignorada.</summary>
        private void RegistrarDecisao(int idPagamento, string idProvedor, DecisaoBaixaAviso decisao)
        {
            switch (decisao)
            {
                case DecisaoBaixaAviso.BAIXAR:
                    _logService.WriteInfo(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogWebhookPagamentoBaixado, idPagamento, idProvedor), GetType().ToString());
                    break;

                case DecisaoBaixaAviso.JA_PAGO:
                    _logService.WriteInfo(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogWebhookPagamentoJaPago, idPagamento), GetType().ToString());
                    break;

                case DecisaoBaixaAviso.IDENTIFICADOR_DIVERGENTE:
                case DecisaoBaixaAviso.VALOR_DIVERGENTE:
                case DecisaoBaixaAviso.ESTADO_DA_COBRANCA:
                    // Divergencia com dinheiro recebido: vai para o log de ERRO, para tratar a mao (contrato A1).
                    _logService.Write(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogWebhookPagamentoDivergente, idPagamento, idProvedor, MotivoDaDecisao(decisao)), ConstantsMessage.ErroWebhookPagamento, GetType().ToString());
                    break;

                default:
                    RegistrarIgnorado(idPagamento.ToString(CultureInfo.InvariantCulture), idProvedor, MotivoDaDecisao(decisao));
                    break;
            }
        }

        /// <summary>Registra um aviso ignorado: cobranca (id ou marcador), pagamento no provedor (so digitos) e motivo curto.</summary>
        private void RegistrarIgnorado(string cobranca, string? idProvedor, string motivo)
        {
            _logService.WriteInfo(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogWebhookPagamentoIgnorado, cobranca, idProvedor, motivo), GetType().ToString());
        }

        /// <summary>Motivo curto (so log) de cada decisao que nao e baixa nem repeticao.</summary>
        private static string MotivoDaDecisao(DecisaoBaixaAviso decisao)
        {
            switch (decisao)
            {
                case DecisaoBaixaAviso.CAUCAO:
                    return ConstantsValues.MotivoAvisoCaucao;

                case DecisaoBaixaAviso.ESTADO_DA_COBRANCA:
                    return ConstantsValues.MotivoAvisoEstadoDaCobranca;

                case DecisaoBaixaAviso.ESTADO_DO_PROVEDOR:
                    return ConstantsValues.MotivoAvisoEstadoDoProvedor;

                case DecisaoBaixaAviso.IDENTIFICADOR_DIVERGENTE:
                    return ConstantsValues.MotivoAvisoIdentificadorDivergente;

                case DecisaoBaixaAviso.VALOR_DIVERGENTE:
                    return ConstantsValues.MotivoAvisoValorDivergente;

                default:
                    return ConstantsValues.MotivoAvisoNaoENosso;
            }
        }
    }
}
