using AutoVia.Communication.Regras;
using AutoVia.Communication.ViewObjects.Plataforma;
using FluentValidation;

namespace AutoVia.Communication.Validators.Plataforma
{
    /// <summary>
    /// Validador FluentValidation do filtro da visao geral da plataforma: so o periodo, pela regra unica
    /// (RegrasPeriodoPlataforma.ErroDoPeriodo). A mensagem nao repete o valor digitado.
    /// </summary>
    public class FiltroPlataformaVisaoGeralVOValidator : AbstractValidator<FiltroPlataformaVisaoGeralVO>
    {
        public FiltroPlataformaVisaoGeralVOValidator()
        {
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
