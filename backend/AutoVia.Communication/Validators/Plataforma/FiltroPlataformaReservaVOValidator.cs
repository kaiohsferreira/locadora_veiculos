using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Helpers;
using FluentValidation;
using System;

namespace AutoVia.Communication.Validators.Plataforma
{
    /// <summary>
    /// Validador do filtro de reservas da plataforma: as regras do filtro base (pagina, tamanho, locadora e periodo, pelo
    /// Include do validador do tipo base) e a situacao como nome valido do enum StatusReserva.
    /// </summary>
    public class FiltroPlataformaReservaVOValidator : AbstractValidator<FiltroPlataformaReservaVO>
    {
        public FiltroPlataformaReservaVOValidator()
        {
            Include(new FiltroPlataformaComprasVOValidator());

            RuleFor(x => x.Situacao)
                .Must(situacao => !situacao.HasValue || Enum.IsDefined<StatusReserva>(situacao.Value))
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);
        }
    }
}
