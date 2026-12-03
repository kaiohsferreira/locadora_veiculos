using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Helpers;
using FluentValidation;
using System;

namespace AutoVia.Communication.Validators.Plataforma
{
    /// <summary>
    /// Validador do filtro de vendas da plataforma: as regras do filtro base (pagina, tamanho, locadora e periodo, pelo Include do
    /// validador do tipo base), o estagio e a forma como nomes validos dos enums. A conferencia de nome exato (sem numero e sem
    /// lista separada por virgula) e feita no binder de entrada da API.
    /// </summary>
    public class FiltroPlataformaVendaVOValidator : AbstractValidator<FiltroPlataformaVendaVO>
    {
        public FiltroPlataformaVendaVOValidator()
        {
            Include(new FiltroPlataformaComprasVOValidator());

            RuleFor(x => x.Estagio)
                .Must(estagio => !estagio.HasValue || Enum.IsDefined<StatusDocumentacaoVenda>(estagio.Value))
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);

            RuleFor(x => x.Forma)
                .Must(forma => !forma.HasValue || Enum.IsDefined<FormaPagamentoVenda>(forma.Value))
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);
        }
    }
}
