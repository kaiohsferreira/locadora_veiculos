using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Helpers;
using FluentValidation;
using System;

namespace AutoVia.Communication.Validators.Plataforma
{
    /// <summary>
    /// Validador do filtro de propostas da plataforma: as regras do filtro base (pagina, tamanho, locadora e periodo, pelo Include
    /// do validador do tipo base) e a situacao como nome valido do enum StatusPropostaCompra.
    /// </summary>
    public class FiltroPlataformaPropostaVOValidator : AbstractValidator<FiltroPlataformaPropostaVO>
    {
        public FiltroPlataformaPropostaVOValidator()
        {
            Include(new FiltroPlataformaComprasVOValidator());

            RuleFor(x => x.Situacao)
                .Must(situacao => !situacao.HasValue || Enum.IsDefined<StatusPropostaCompra>(situacao.Value))
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);
        }
    }
}
