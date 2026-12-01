using AutoVia.Communication.Validators.Utils;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Helpers;
using FluentValidation;
using System;

namespace AutoVia.Communication.Validators.Frota
{
    /// <summary>
    /// Validador FluentValidation do filtro da listagem de categorias da plataforma: herda a paginacao e confere a
    /// situacao (valor do enum). O valor fora do enum ja vira 400 no model binding; esta regra cobre a chamada direta.
    /// </summary>
    public class FiltroCategoriaPlataformaVOValidator : AbstractValidator<FiltroCategoriaPlataformaVO>
    {
        public FiltroCategoriaPlataformaVOValidator()
        {
            Include(new FiltroPaginacaoVOValidator());

            RuleFor(x => x.Situacao)
                .Must(situacao => Enum.IsDefined(situacao))
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);
        }
    }
}
