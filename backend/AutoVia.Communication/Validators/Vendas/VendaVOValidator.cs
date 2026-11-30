using AutoVia.Communication.Validators.Utils;
using AutoVia.Communication.ViewObjects.Vendas;
using AutoVia.Helpers;
using FluentValidation;

namespace AutoVia.Communication.Validators.Vendas
{
    /// <summary>Validação de entrada da efetivação da venda (P6-BE-03). As regras do veículo e da proposta ficam no serviço (409).</summary>
    public class VendaVOValidator : AbstractValidator<VendaVO>
    {
        private const char CaractereNulo = '\0';
        private const string NomeCampoNotaFiscal = "NumeroNotaFiscal";

        public VendaVOValidator()
        {
            RuleFor(x => x.IdPropostaCompra)
                .GreaterThan(0)
                .WithMessage(ConstantsMessage.ErroVendaPropostaObrigatoria);

            RuleFor(x => x.FormaPagamento)
                .NotNull()
                .WithMessage(ConstantsMessage.ErroVendaFormaPagamentoInvalida)
                .IsInEnum()
                .WithMessage(ConstantsMessage.ErroVendaFormaPagamentoInvalida);

            RuleFor(x => x.NumeroNotaFiscal)
                .MaximumLength(ConstantsValues.TamanhoMaximoNotaFiscal)
                .WithMessage(string.Format(ConstantsMessage.ErroVendaNotaFiscalTamanho, ConstantsValues.TamanhoMaximoNotaFiscal));

            RuleFor(x => x.NumeroNotaFiscal)
                .Must(numero => numero == null || !numero.Contains(CaractereNulo))
                .WithMessage(string.Format(ConstantsMessage.ErroCampoInvalido, NomeCampoNotaFiscal));
        }
    }

    /// <summary>Validação da mudança do estágio da documentação (P6-BE-04). O caminho permitido fica no serviço (409).</summary>
    public class DocumentacaoVendaVOValidator : AbstractValidator<DocumentacaoVendaVO>
    {
        public DocumentacaoVendaVOValidator()
        {
            RuleFor(x => x.StatusDocumentacao)
                .NotNull()
                .WithMessage(ConstantsMessage.ErroVendaDocumentacaoInvalida)
                .IsInEnum()
                .WithMessage(ConstantsMessage.ErroVendaDocumentacaoInvalida);
        }
    }

    /// <summary>Validação dos filtros da listagem de negociações.</summary>
    public class FiltroNegociacaoVOValidator : AbstractValidator<FiltroNegociacaoVO>
    {
        public FiltroNegociacaoVOValidator()
        {
            Include(new FiltroPaginacaoVOValidator());

            RuleFor(x => x.Etapa)
                .IsInEnum()
                .When(x => x.Etapa.HasValue)
                .WithMessage(ConstantsMessage.ErroVendaEtapaInvalida);
        }
    }
}
