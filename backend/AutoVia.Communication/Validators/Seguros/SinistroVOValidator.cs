using AutoVia.Communication.Validators.Utils;
using AutoVia.Communication.ViewObjects.Seguros;
using AutoVia.Helpers;
using FluentValidation;
using System;

namespace AutoVia.Communication.Validators.Seguros
{
    /// <summary>
    /// Validação de entrada da abertura de sinistro (P9-BE-02). A data futura é conferida no serviço, com o relógio do
    /// servidor; aqui ficam formato, obrigatórios, limites e o caractere NUL (que o PostgreSQL recusaria com 500).
    /// </summary>
    public class SinistroVOValidator : AbstractValidator<SinistroVO>
    {
        private const char CaractereNulo = '\0';
        private const string NomeCampoDescricao = "Descricao";

        public SinistroVOValidator()
        {
            RuleFor(x => x.IdVeiculo)
                .GreaterThan(0)
                .WithMessage(ConstantsMessage.ErroSinistroVeiculoObrigatorio);

            RuleFor(x => x.IdSeguro)
                .Must(id => !id.HasValue || id.Value > 0)
                .WithMessage(ConstantsMessage.ErroSinistroApoliceInvalida);

            RuleFor(x => x.IdLocacao)
                .Must(id => !id.HasValue || id.Value > 0)
                .WithMessage(ConstantsMessage.ErroSinistroLocacaoInvalida);

            RuleFor(x => x.DataOcorrencia)
                .NotEqual(default(DateOnly))
                .WithMessage(ConstantsMessage.ErroSinistroDataObrigatoria);

            RuleFor(x => x.Tipo)
                .NotNull()
                .WithMessage(ConstantsMessage.ErroSinistroTipoInvalido)
                .IsInEnum()
                .WithMessage(ConstantsMessage.ErroSinistroTipoInvalido);

            RuleFor(x => x.Descricao)
                .MaximumLength(ConstantsValues.TamanhoMaximoDescricaoSinistro)
                .WithMessage(string.Format(ConstantsMessage.ErroSinistroDescricaoTamanho, ConstantsValues.TamanhoMaximoDescricaoSinistro));

            RuleFor(x => x.Descricao)
                .Must(descricao => descricao == null || !descricao.Contains(CaractereNulo))
                .WithMessage(string.Format(ConstantsMessage.ErroCampoInvalido, NomeCampoDescricao));

            RuleFor(x => x.ValorPrejuizo)
                .GreaterThan(0m)
                .When(x => x.ValorPrejuizo.HasValue)
                .WithMessage(ConstantsMessage.ErroSinistroPrejuizo);

            RuleFor(x => x.ValorPrejuizo)
                .PrecisionScale(12, 2, true)
                .When(x => x.ValorPrejuizo.HasValue)
                .WithMessage(ConstantsMessage.ErroSinistroPrejuizoPrecisao);
        }
    }

    /// <summary>Validação da mudança de status do sinistro (P9-BE-03). Os caminhos permitidos ficam no serviço (409).</summary>
    public class AlteracaoStatusSinistroVOValidator : AbstractValidator<AlteracaoStatusSinistroVO>
    {
        private const char CaractereNulo = '\0';
        private const string NomeCampoObservacao = "Observacao";

        public AlteracaoStatusSinistroVOValidator()
        {
            RuleFor(x => x.Status)
                .NotNull()
                .WithMessage(ConstantsMessage.ErroSinistroStatusInvalido)
                .IsInEnum()
                .WithMessage(ConstantsMessage.ErroSinistroStatusInvalido);

            RuleFor(x => x.Observacao)
                .MaximumLength(ConstantsValues.TamanhoMaximoObservacaoSinistro)
                .WithMessage(string.Format(ConstantsMessage.ErroSinistroObservacaoTamanho, ConstantsValues.TamanhoMaximoObservacaoSinistro));

            RuleFor(x => x.Observacao)
                .Must(observacao => observacao == null || !observacao.Contains(CaractereNulo))
                .WithMessage(string.Format(ConstantsMessage.ErroCampoInvalido, NomeCampoObservacao));
        }
    }

    /// <summary>Validação dos filtros da listagem de sinistros.</summary>
    public class FiltroSinistroVOValidator : AbstractValidator<FiltroSinistroVO>
    {
        public FiltroSinistroVOValidator()
        {
            Include(new FiltroPaginacaoVOValidator());

            RuleFor(x => x.IdVeiculo)
                .Must(idVeiculo => !idVeiculo.HasValue || idVeiculo.Value > 0)
                .WithMessage(ConstantsMessage.ErroSinistroFiltroVeiculoInvalido);

            RuleFor(x => x.Status)
                .IsInEnum()
                .When(x => x.Status.HasValue)
                .WithMessage(ConstantsMessage.ErroSinistroStatusInvalido);
        }
    }
}
