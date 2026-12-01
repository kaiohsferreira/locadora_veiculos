using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Communication.Documento;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Documento;
using AutoVia.Integrations.Interfaces;
using System.Globalization;

namespace AutoVia.Integrations.Services.Documento
{
    /// <summary>
    /// Gateway de leitura da CNH: valida a imagem, le a configuracao DOCUMENTO,
    /// escolhe o provedor pelo Nome, normaliza os campos e aplica a regra de
    /// confianca. Nao fala com provedor por HTTP: quem faz isso e o IDocumentoOcrProvider.
    /// </summary>
    public class DocumentoOcrGateway : IDocumentoOcrGateway
    {
        private readonly IIntegrationResolver _integrationResolver;
        private readonly IEnumerable<IDocumentoOcrProvider> _providers;
        private readonly ILogService _logService;

        public DocumentoOcrGateway(IIntegrationResolver integrationResolver, IEnumerable<IDocumentoOcrProvider> providers, ILogService logService)
        {
            _integrationResolver = integrationResolver;
            _providers = providers;
            _logService = logService;
        }

        /// <summary>
        /// Le numero, categoria e validade da CNH a partir da imagem enviada e informa
        /// se a equipe precisa conferir os dados manualmente.
        /// </summary>
        public async Task<CnhLeituraResultado> LerCnhAsync(CnhImagem imagem, CancellationToken cancellationToken = default)
        {
            // Fora do try: o catch precisa dos valores protegidos da integracao para mascarar o log e a excecao que sobe.
            ConfiguracaoIntegracao? configuracao = null;

            try
            {
                ValidarImagem(imagem);

                configuracao = await _integrationResolver.ResolveAsync(ConstantsIntegration.Documento, cancellationToken);

                string provedor = configuracao.GetRequired(ConstantsDocumento.ChaveProvedor).Trim().ToUpperInvariant();
                string modeloOcr = configuracao.GetRequired(ConstantsDocumento.ChaveModeloOcr);
                decimal confiancaMinima = LerConfiancaMinima(configuracao);

                if (string.Equals(provedor, ConstantsDocumento.ProvedorFake, StringComparison.Ordinal)
                    && configuracao.Ambiente != AmbienteIntegracao.SANDBOX)
                {
                    throw new IntegrationException(
                        ConstantsIntegration.Documento,
                        ConstantsDocumento.ChaveProvedor,
                        ConstantsMessage.ErroDocumentoFakeForaDoSandbox);
                }

                IDocumentoOcrProvider? provider = _providers.FirstOrDefault(
                    x => string.Equals(x.Nome, provedor, StringComparison.OrdinalIgnoreCase));

                if (provider == null)
                {
                    throw new IntegrationException(
                        ConstantsIntegration.Documento,
                        ConstantsDocumento.ChaveProvedor,
                        ConstantsMessage.ErroDocumentoProvedorNaoSuportado);
                }

                CnhOcrBruto? bruto = await provider.AnalisarCnhAsync(configuracao, imagem, cancellationToken);

                return MontarResultado(bruto ?? new CnhOcrBruto(), confiancaMinima, modeloOcr, provider.Nome);
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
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
                // Lote 4 (30/11/2026): nem o log nem a excecao que sobe levam o nome do arquivo nem os valores protegidos.
                Exception mascarada = SensitiveDataMasker.MaskException(ex, ValoresSensiveis(imagem, configuracao));
                _logService.Write(mascarada, ConstantsMessage.ErroDocumentoLerCnh, GetType().ToString());
                throw new IntegrationException(ConstantsIntegration.Documento, ConstantsMessage.ErroDocumentoLerCnh, mascarada);
            }
        }

        /// <summary>Valores que nunca podem sair no log: o nome do arquivo enviado e os valores protegidos da integracao.</summary>
        private static List<string> ValoresSensiveis(CnhImagem? imagem, ConfiguracaoIntegracao? configuracao)
        {
            List<string> valores = new List<string>();

            // Forma crua e codificada em URL (M4, 30/11/2026): o provedor pode citar o nome de qualquer uma das duas maneiras.
            // E4 (30/11/2026): o nome neutro ("cnh", usado quando o envio vem sem nome) nao entra na mascara; senao o log
            // trocaria pedacos de texto como "LerCnhAsync" por "Ler***Async".
            SensitiveDataMasker.AdicionarVariantes(valores, NomeSensivel(imagem?.NomeArquivo));

            if (configuracao != null)
            {
                valores.AddRange(configuracao.ProtectedValues);
            }

            return valores;
        }

        /// <summary>Nome do arquivo que deve ser mascarado: nulo quando e o nome neutro (ConstantsValues.NomeArquivoLeituraCnhPadrao).</summary>
        internal static string? NomeSensivel(string? nomeArquivo)
        {
            if (string.Equals(nomeArquivo, ConstantsValues.NomeArquivoLeituraCnhPadrao, StringComparison.Ordinal))
            {
                return null;
            }

            return nomeArquivo;
        }

        /// <summary>Imagem obrigatoria, ate 4 MB, JPG ou PNG, e com bytes que batem com o ContentType.</summary>
        private static void ValidarImagem(CnhImagem imagem)
        {
            if (imagem == null
                || imagem.Conteudo == null
                || imagem.Conteudo.Length == 0
                || string.IsNullOrWhiteSpace(imagem.NomeArquivo))
            {
                throw new BusinessException(ConstantsMessage.ErroDocumentoImagemObrigatoria);
            }

            if (imagem.Conteudo.Length > ConstantsDocumento.TamanhoMaximoBytes)
            {
                throw new BusinessException(string.Format(ConstantsMessage.ErroDocumentoImagemTamanho, ConstantsDocumento.TamanhoMaximoMb));
            }

            if (!ConteudoCombinaComTipo(imagem.Conteudo, imagem.ContentType))
            {
                throw new BusinessException(ConstantsMessage.ErroDocumentoImagemTipo);
            }
        }

        private static bool ConteudoCombinaComTipo(byte[] conteudo, string contentType)
        {
            if (string.Equals(contentType, ConstantsDocumento.TipoJpeg, StringComparison.OrdinalIgnoreCase))
                return ComecaCom(conteudo, ConstantsDocumento.AssinaturaJpeg);

            if (string.Equals(contentType, ConstantsDocumento.TipoPng, StringComparison.OrdinalIgnoreCase))
                return ComecaCom(conteudo, ConstantsDocumento.AssinaturaPng);

            return false;
        }

        private static bool ComecaCom(byte[] conteudo, byte[] assinatura)
        {
            if (conteudo.Length < assinatura.Length)
                return false;

            for (int indice = 0; indice < assinatura.Length; indice++)
            {
                if (conteudo[indice] != assinatura[indice])
                    return false;
            }

            return true;
        }

        /// <summary>Le confianca_minima em InvariantCulture, entre 0 e 1. Qualquer outro valor vira IntegrationException.</summary>
        private static decimal LerConfiancaMinima(ConfiguracaoIntegracao configuracao)
        {
            string valor = configuracao.GetRequired(ConstantsDocumento.ChaveConfiancaMinima);

            decimal confiancaMinima;
            bool numerica = decimal.TryParse(
                valor,
                NumberStyles.AllowDecimalPoint | NumberStyles.AllowLeadingWhite | NumberStyles.AllowTrailingWhite,
                CultureInfo.InvariantCulture,
                out confiancaMinima);

            if (!numerica
                || confiancaMinima < ConstantsDocumento.ConfiancaMinimaLimiteInferior
                || confiancaMinima > ConstantsDocumento.ConfiancaMinimaLimiteSuperior)
            {
                throw new IntegrationException(
                    ConstantsIntegration.Documento,
                    ConstantsDocumento.ChaveConfiancaMinima,
                    ConstantsMessage.ErroDocumentoConfiancaMinimaInvalida);
            }

            return confiancaMinima;
        }

        /// <summary>
        /// Normaliza os campos e calcula a confianca. Campo ausente conta 0 e exige
        /// conferencia. Confianca igual ao minimo nao exige conferencia.
        /// </summary>
        private static CnhLeituraResultado MontarResultado(CnhOcrBruto bruto, decimal confiancaMinima, string modeloOcr, string nomeProvedor)
        {
            string? numero = CnhFieldNormalizer.NormalizarNumero(bruto.Numero);
            CategoriaCnh? categoria = CnhFieldNormalizer.NormalizarCategoria(bruto.Categoria);
            DateOnly? validade = CnhFieldNormalizer.NormalizarValidade(bruto.Validade);

            // Confianca do provedor e limitada a 0..1 antes da media: valor fora da faixa nao vira regra.
            decimal confiancaNumero = numero == null ? 0m : Math.Clamp(bruto.ConfiancaNumero, 0m, 1m);
            decimal confiancaCategoria = categoria == null ? 0m : Math.Clamp(bruto.ConfiancaCategoria, 0m, 1m);
            decimal confiancaValidade = validade == null ? 0m : Math.Clamp(bruto.ConfiancaValidade, 0m, 1m);

            decimal confiancaGeral = Math.Min(confiancaNumero, Math.Min(confiancaCategoria, confiancaValidade));

            bool requerConferencia = numero == null
                || categoria == null
                || validade == null
                || numero.Length != ConstantsDocumento.TamanhoNumeroCnh
                || confiancaGeral < confiancaMinima;

            CnhLeituraResultado resultado = new CnhLeituraResultado
            {
                NumeroCnh = numero,
                ConfiancaNumero = confiancaNumero,
                Categoria = categoria,
                ConfiancaCategoria = confiancaCategoria,
                Validade = validade,
                ConfiancaValidade = confiancaValidade,
                ConfiancaGeral = confiancaGeral,
                ConfiancaMinima = confiancaMinima,
                RequerConferenciaManual = requerConferencia,
                ModeloOcr = modeloOcr,
                Provedor = nomeProvedor
            };

            return resultado;
        }
    }
}
