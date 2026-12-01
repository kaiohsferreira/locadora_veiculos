using AutoVia.Api.Requests.CategoriaFoto;
using AutoVia.Helpers;
using AutoVia.Integrations.Helpers.Armazenamento;
using FluentValidation;

namespace AutoVia.Api.Validators
{
    /// <summary>
    /// Validacao do arquivo do envio de foto da categoria: ausente ou vazio, tamanho e assinatura dos primeiros bytes (JPEG ou PNG).
    /// Uma mensagem por falha (cascata com parada na primeira). A assinatura reaproveita CriarAvariaRequestValidator.ValidarFotoAsync.
    /// Tamanho e formato usam as mensagens do veiculo, que sao genericas.
    /// </summary>
    public sealed class EnviarFotoCategoriaRequestValidator : AbstractValidator<EnviarFotoCategoriaRequest>
    {
        public EnviarFotoCategoriaRequestValidator()
        {
            RuleFor(x => x.Foto)
                .Cascade(CascadeMode.Stop)
                .NotNull().WithMessage(ConstantsMessage.ErroCategoriaFotoObrigatoria)
                .Must(foto => foto != null && foto.Length > 0).WithMessage(ConstantsMessage.ErroCategoriaFotoObrigatoria)
                .Must(foto => foto != null && foto.Length <= ConstantsArmazenamento.TamanhoMaximoFotoBytes).WithMessage(ConstantsMessage.ErroVeiculoFotoTamanho)
                .MustAsync(CriarAvariaRequestValidator.ValidarFotoAsync).WithMessage(ConstantsMessage.ErroVeiculoFotoFormatoInvalido);
        }
    }
}
