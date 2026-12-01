using AutoVia.Api.Requests.ClienteDocumento;
using AutoVia.Core.Regras;
using AutoVia.Helpers;
using AutoVia.Integrations.Helpers.Documento;
using FluentValidation;
using Microsoft.AspNetCore.Http;
using System;
using System.Globalization;
using System.IO;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Api.Validators
{
    /// <summary>
    /// Validacao da leitura da CNH, antes da action e antes de qualquer chamada ao provedor: arquivo ausente ou vazio, acima de
    /// 4 MB, e conteudo que nao e JPG nem PNG (decidido pelos primeiros bytes, nunca pelo tipo declarado). Uma mensagem por campo.
    /// </summary>
    public sealed class LerCnhRequestValidator : AbstractValidator<LerCnhRequest>
    {
        public LerCnhRequestValidator()
        {
            RuleFor(x => x.Arquivo)
                .Cascade(CascadeMode.Stop)
                .NotNull().WithMessage(ConstantsMessage.ErroDocumentoImagemObrigatoria)
                .Must(arquivo => arquivo != null && arquivo.Length > 0).WithMessage(ConstantsMessage.ErroDocumentoImagemObrigatoria)
                .Must(arquivo => arquivo != null && arquivo.Length <= ConstantsDocumento.TamanhoMaximoBytes)
                    .WithMessage(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.ErroDocumentoImagemTamanho, ConstantsDocumento.TamanhoMaximoMb))
                .MustAsync(ValidarTipoAsync).WithMessage(ConstantsMessage.ErroDocumentoImagemTipo);
        }

        /// <summary>Le so o cabecalho do arquivo e confere que e JPG ou PNG. Nao guarda o arquivo.</summary>
        internal static async Task<bool> ValidarTipoAsync(IFormFile? arquivo, CancellationToken cancellationToken)
        {
            if (arquivo == null || arquivo.Length <= 0)
            {
                return false;
            }

            int tamanhoLeitura = (int)Math.Min(arquivo.Length, ConstantsValues.TamanhoCabecalhoLeituraCnh);
            byte[] cabecalho = new byte[tamanhoLeitura];

            int bytesLidos = 0;
            using Stream fluxo = arquivo.OpenReadStream();

            while (bytesLidos < tamanhoLeitura)
            {
                int lidos = await fluxo.ReadAsync(cabecalho.AsMemory(bytesLidos, tamanhoLeitura - bytesLidos), cancellationToken);

                if (lidos == 0)
                {
                    break;
                }

                bytesLidos += lidos;
            }

            string? tipoDetectado = RegrasArmazenamentoDisco.TipoPeloConteudo(cabecalho.AsSpan(0, bytesLidos));

            return string.Equals(tipoDetectado, ConstantsDocumento.TipoJpeg, StringComparison.OrdinalIgnoreCase)
                || string.Equals(tipoDetectado, ConstantsDocumento.TipoPng, StringComparison.OrdinalIgnoreCase);
        }
    }
}
