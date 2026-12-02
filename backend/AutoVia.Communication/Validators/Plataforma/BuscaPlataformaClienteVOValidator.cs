using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Helpers;
using FluentValidation;

namespace AutoVia.Communication.Validators.Plataforma
{
    /// <summary>
    /// Validador FluentValidation da busca de clientes da plataforma: o termo tem no maximo 60 caracteres. A obrigatoriedade e a
    /// validade do formato do termo sao conferidas no servico (400 com a mensagem de termo invalido, sem repetir o termo).
    /// </summary>
    public class BuscaPlataformaClienteVOValidator : AbstractValidator<BuscaPlataformaClienteVO>
    {
        public BuscaPlataformaClienteVOValidator()
        {
            RuleFor(x => x.Termo)
                .MaximumLength(ConstantsValues.TamanhoMaximoTermoPessoa)
                .WithMessage(ConstantsMessage.ErroRequisicaoInvalida);
        }
    }
}
