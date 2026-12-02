using AutoVia.Communication.Enums;
using AutoVia.Communication.Validators.Utils;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Helpers;
using FluentValidation;
using System;

namespace AutoVia.Communication.Validators.Plataforma
{
    /// <summary>
    /// Validador FluentValidation do filtro da listagem de locadoras da plataforma: herda a paginacao, limita a busca a 60
    /// caracteres e confere a situacao (valor do enum, quando informada).
    /// </summary>
    public class FiltroPlataformaLocadoraVOValidator : AbstractValidator<FiltroPlataformaLocadoraVO>
    {
        public FiltroPlataformaLocadoraVOValidator()
        {
            Include(new FiltroPaginacaoVOValidator());

            RuleFor(x => x.Busca)
                .MaximumLength(ConstantsValues.TamanhoMaximoBuscaPlataformaLocadora)
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);

            RuleFor(x => x.Situacao)
                .Must(situacao => situacao == null || Enum.IsDefined(typeof(SituacaoLocadoraFiltro), situacao.Value))
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);
        }
    }
}
