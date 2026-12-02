using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Helpers;
using FluentValidation;
using System;

namespace AutoVia.Communication.Validators.Plataforma
{
    /// <summary>
    /// Validador FluentValidation da busca de funcionarios da plataforma: termo ate 60 caracteres, pagina de 1 a 5, tamanho de 1 a 20,
    /// locadora maior que zero quando informada e cargo do enum quando informado. Termo invalido (formato) e decidido no servico.
    /// </summary>
    public class BuscaPlataformaFuncionarioVOValidator : AbstractValidator<BuscaPlataformaFuncionarioVO>
    {
        public BuscaPlataformaFuncionarioVOValidator()
        {
            RuleFor(x => x.Termo)
                .MaximumLength(ConstantsValues.TamanhoMaximoTermoPessoa)
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);

            RuleFor(x => x.Pagina)
                .InclusiveBetween(ConstantsValues.PrimeiraPaginaPessoas, ConstantsValues.PaginasMaximasFuncionarios)
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);

            RuleFor(x => x.TamanhoPagina)
                .InclusiveBetween(ConstantsValues.TamanhoMinimoPaginaPessoas, ConstantsValues.TamanhoMaximoPaginaFuncionarios)
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);

            RuleFor(x => x.IdLocadora)
                .Must(idLocadora => idLocadora == null || idLocadora.Value > 0)
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);

            RuleFor(x => x.Cargo)
                .Must(cargo => cargo == null || Enum.IsDefined(typeof(CargoFuncionario), cargo.Value))
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);
        }
    }
}
