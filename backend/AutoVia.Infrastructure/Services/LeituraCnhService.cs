using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Clientes;
using AutoVia.Core.Regras;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Documento;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Documento;
using AutoVia.Integrations.Interfaces;
using FluentValidation;
using FluentValidation.Results;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Leitura automatica da CNH (P2-BE-04, RF-09, lote 4 de 30/11/2026). Reconhece JPG ou PNG pelos bytes (nunca pelo tipo
    /// declarado pelo navegador), chama o gateway de documento e devolve os dados sugeridos. Nao grava a imagem nem o resultado.
    /// Recusa do arquivo sai como 400 no campo (nunca 409, que nao existe nesta rota). Nome do arquivo em branco vira um nome
    /// neutro para o provedor. Falha do provedor sobe como IntegrationException (502). Qualquer outra falha sai com o nome do
    /// arquivo mascarado, em forma crua e codificada em URL, tanto no log quanto na excecao que sobe.
    /// </summary>
    public class LeituraCnhService : ILeituraCnhService
    {
        private readonly IDocumentoOcrGateway _documentoOcrGateway;
        private readonly ILogService _logService;

        public LeituraCnhService(IDocumentoOcrGateway documentoOcrGateway, ILogService logService)
        {
            _documentoOcrGateway = documentoOcrGateway;
            _logService = logService;
        }

        /// <summary>Le a CNH da imagem e devolve os dados sugeridos com as confiancas e a necessidade de conferencia.</summary>
        public async Task<ReturnLeituraCnhVO> LerAsync(byte[] conteudo, string nomeArquivo, CancellationToken cancellationToken = default)
        {
            // Nome em branco nao serve para nada alem do provedor de teste: vai um nome neutro, sem dado pessoal.
            string nomeParaProvedor = string.IsNullOrWhiteSpace(nomeArquivo) ? ConstantsValues.NomeArquivoLeituraCnhPadrao : nomeArquivo;

            try
            {
                string? tipo = RegrasArmazenamentoDisco.TipoPeloConteudo(conteudo.AsSpan());

                if (tipo == null
                    || (!string.Equals(tipo, ConstantsDocumento.TipoJpeg, StringComparison.OrdinalIgnoreCase)
                        && !string.Equals(tipo, ConstantsDocumento.TipoPng, StringComparison.OrdinalIgnoreCase)))
                {
                    throw CriarRecusaDoArquivo(ConstantsMessage.ErroDocumentoImagemTipo);
                }

                CnhImagem imagem = new CnhImagem
                {
                    Conteudo = conteudo,
                    ContentType = tipo,
                    NomeArquivo = nomeParaProvedor
                };

                CnhLeituraResultado resultado = await LerNoGatewayAsync(imagem, cancellationToken);

                return MontarRetorno(resultado);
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
                throw;
            }
            catch (Exception ex)
            {
                Exception mascarada = MascararErro(ex, nomeArquivo);
                _logService.Write(mascarada, ConstantsMessage.ErroDocumentoLerCnh, GetType().ToString());

                throw mascarada;
            }
        }

        /// <summary>
        /// Chama o gateway. Recusa de imagem que o gateway tambem valida (BusinessException) vira recusa de campo (400), e
        /// fica registrada antes, porque a regra e que toda recusa de negocio entre no log.
        /// </summary>
        private async Task<CnhLeituraResultado> LerNoGatewayAsync(CnhImagem imagem, CancellationToken cancellationToken)
        {
            try
            {
                return await _documentoOcrGateway.LerCnhAsync(imagem, cancellationToken);
            }
            catch (BusinessException ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroDocumentoLerCnh, GetType().ToString());

                throw CriarRecusaDoArquivo(ex.Message);
            }
        }

        /// <summary>Recusa do arquivo como 400 no campo arquivo, com a mensagem informada (sem o nome do arquivo).</summary>
        private static FluentValidation.ValidationException CriarRecusaDoArquivo(string mensagem)
        {
            List<ValidationFailure> falhas = new List<ValidationFailure> { new ValidationFailure(ConstantsValues.CampoArquivoLeituraCnh, mensagem) };

            return new FluentValidation.ValidationException(mensagem, falhas);
        }

        /// <summary>Mascara o nome do arquivo ENVIADO, em forma crua e codificada em URL. O nome neutro (vazio no envio) nao entra na lista: nao e dado do cliente e mascara-lo deixaria o log ilegivel (P5, 30/11/2026).</summary>
        private static Exception MascararErro(Exception ex, string nomeEnviado)
        {
            List<string> valores = new List<string>();
            SensitiveDataMasker.AdicionarVariantes(valores, nomeEnviado);

            return SensitiveDataMasker.MaskException(ex, valores);
        }

        /// <summary>Copia o resultado do gateway para a saida: validade em dd/MM/yyyy (vazia sem validade), categoria pelo nome.</summary>
        private static ReturnLeituraCnhVO MontarRetorno(CnhLeituraResultado resultado)
        {
            return new ReturnLeituraCnhVO
            {
                NumeroCnh = resultado.NumeroCnh,
                Categoria = resultado.Categoria?.ToString(),
                Validade = resultado.Validade,
                ValidadeStr = resultado.Validade.HasValue
                    ? resultado.Validade.Value.ToString(ConstantsValues.FormatoValidadeCnh, CultureInfo.InvariantCulture)
                    : string.Empty,
                ConfiancaNumero = resultado.ConfiancaNumero,
                ConfiancaCategoria = resultado.ConfiancaCategoria,
                ConfiancaValidade = resultado.ConfiancaValidade,
                ConfiancaGeral = resultado.ConfiancaGeral,
                ConfiancaMinima = resultado.ConfiancaMinima,
                RequerConferenciaManual = resultado.RequerConferenciaManual
            };
        }
    }
}
