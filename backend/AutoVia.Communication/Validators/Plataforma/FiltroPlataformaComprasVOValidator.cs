using AutoVia.Communication.Regras;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Helpers;
using FluentValidation;

namespace AutoVia.Communication.Validators.Plataforma
{
    /// <summary>
    /// Validador FluentValidation do filtro base das listas de compras da plataforma: pagina de 1 a 5, tamanho de 1 a 20, locadora
    /// maior ou igual a 1 quando informada e periodo pela regra unica (RegrasPeriodoPlataforma.ErroDoPeriodo). As mensagens nao
    /// repetem o valor digitado.
    /// </summary>
    public class FiltroPlataformaComprasVOValidator : AbstractValidator<FiltroPlataformaComprasVO>
    {
        public FiltroPlataformaComprasVOValidator()
        {
            RuleFor(x => x.Pagina)
                .InclusiveBetween(1, ConstantsValues.PaginasMaximasCompras)
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);

            RuleFor(x => x.TamanhoPagina)
                .InclusiveBetween(1, ConstantsValues.TamanhoMaximoPaginaCompras)
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);

            RuleFor(x => x.IdLocadora)
                .GreaterThanOrEqualTo(1)
                .When(x => x.IdLocadora.HasValue)
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);

            RuleFor(x => x)
                .Custom((filtro, contexto) =>
                {
                    string? erro = RegrasPeriodoPlataforma.ErroDoPeriodo(filtro.De, filtro.Ate);

                    if (erro != null)
                    {
                        contexto.AddFailure(erro);
                    }
                });
        }
    }
}
