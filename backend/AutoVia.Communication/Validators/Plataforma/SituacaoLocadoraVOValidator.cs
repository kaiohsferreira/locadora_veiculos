using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Helpers;
using FluentValidation;

namespace AutoVia.Communication.Validators.Plataforma
{
    /// <summary>Validador do corpo da situacao da locadora: o campo ativo e obrigatorio (ausente responde 400).</summary>
    public class SituacaoLocadoraVOValidator : AbstractValidator<SituacaoLocadoraVO>
    {
        public SituacaoLocadoraVOValidator()
        {
            RuleFor(x => x.Ativo)
                .NotNull()
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);
        }
    }
}
