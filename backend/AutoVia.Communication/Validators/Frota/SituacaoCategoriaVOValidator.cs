using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Helpers;
using FluentValidation;

namespace AutoVia.Communication.Validators.Frota
{
    /// <summary>
    /// Validador FluentValidation da situacao da categoria (PATCH /api/plataforma/categorias/{id}/situacao): o campo ativo
    /// e obrigatorio. Usa a mensagem generica de requisicao invalida, sem texto novo.
    /// </summary>
    public class SituacaoCategoriaVOValidator : AbstractValidator<SituacaoCategoriaVO>
    {
        public SituacaoCategoriaVOValidator()
        {
            RuleFor(x => x.Ativo)
                .Must(ativo => ativo.HasValue)
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);
        }
    }
}
