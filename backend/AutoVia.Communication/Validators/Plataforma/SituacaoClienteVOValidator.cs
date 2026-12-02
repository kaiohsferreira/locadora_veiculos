using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Helpers;
using FluentValidation;

namespace AutoVia.Communication.Validators.Plataforma
{
    /// <summary>
    /// Validador FluentValidation da situacao do cliente na plataforma (PATCH /api/plataforma/clientes/{id}/situacao): o campo ativo e obrigatorio.
    /// </summary>
    public class SituacaoClienteVOValidator : AbstractValidator<SituacaoClienteVO>
    {
        public SituacaoClienteVOValidator()
        {
            RuleFor(x => x.Ativo)
                .NotNull()
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);
        }
    }
}
