using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Communication.Validators.Plataforma;
using AutoVia.Helpers;
using FluentValidation.Results;
using System;
using Xunit;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Validador do filtro base das listas de compras da plataforma: pagina de 1 a 5 (6 = 400), tamanho de 1 a 20 (21 = 400),
    /// locadora maior ou igual a 1 quando informada, periodo pela regra unica e faixa de anos. As mensagens sao as de
    /// ConstantsMessage (ErroRequisicaoInvalida para pagina, tamanho, locadora e faixa de ano).
    /// </summary>
    public class FiltroPlataformaComprasVOValidatorTests
    {
        private static ValidationResult Validar(FiltroPlataformaComprasVO filtro)
        {
            FiltroPlataformaComprasVOValidator validador = new FiltroPlataformaComprasVOValidator();

            return validador.Validate(filtro);
        }

        [Fact]
        public void PaginaCinco_EhValida()
        {
            Assert.True(Validar(new FiltroPlataformaComprasVO { Pagina = 5 }).IsValid);
        }

        [Fact]
        public void PaginaSeis_EhInvalida_400()
        {
            ValidationResult resultado = Validar(new FiltroPlataformaComprasVO { Pagina = 6 });

            Assert.False(resultado.IsValid);
            Assert.Contains(resultado.Errors, erro => erro.ErrorMessage == ConstantsMessage.ErroRequisicaoInvalida);
        }

        [Fact]
        public void PaginaZero_EhInvalida()
        {
            Assert.False(Validar(new FiltroPlataformaComprasVO { Pagina = 0 }).IsValid);
        }

        [Fact]
        public void TamanhoVinte_EhValido_E_VinteEUm_EhInvalido()
        {
            Assert.True(Validar(new FiltroPlataformaComprasVO { TamanhoPagina = 20 }).IsValid);
            Assert.False(Validar(new FiltroPlataformaComprasVO { TamanhoPagina = 21 }).IsValid);
        }

        [Fact]
        public void IdLocadoraZero_EhInvalida_MasAusenteEUm_SaoValidos()
        {
            Assert.False(Validar(new FiltroPlataformaComprasVO { IdLocadora = 0 }).IsValid);
            Assert.True(Validar(new FiltroPlataformaComprasVO { IdLocadora = null }).IsValid);
            Assert.True(Validar(new FiltroPlataformaComprasVO { IdLocadora = 1 }).IsValid);
        }

        [Fact]
        public void SoUmaDataDoPeriodo_EhInvalida()
        {
            ValidationResult resultado = Validar(new FiltroPlataformaComprasVO { De = new DateOnly(2026, 1, 1) });

            Assert.False(resultado.IsValid);
            Assert.Contains(resultado.Errors, erro => erro.ErrorMessage == ConstantsMessage.ErroPeriodoFinanceiroIncompleto);
        }

        [Fact]
        public void PeriodoDeTrezeMeses_EhInvalido_ComAMensagemDoLimite()
        {
            ValidationResult resultado = Validar(new FiltroPlataformaComprasVO { De = new DateOnly(2026, 1, 1), Ate = new DateOnly(2027, 1, 1) });

            Assert.False(resultado.IsValid);
            Assert.Contains(resultado.Errors, erro => erro.ErrorMessage == string.Format(ConstantsMessage.ErroPlataformaPeriodoLimite, ConstantsValues.MesesPeriodoMaximoPlataforma));
        }

        [Fact]
        public void AnoForaDaFaixa_EhRequisicaoInvalida()
        {
            ValidationResult resultado = Validar(new FiltroPlataformaComprasVO { De = new DateOnly(1999, 1, 1), Ate = new DateOnly(1999, 1, 31) });

            Assert.False(resultado.IsValid);
            Assert.Contains(resultado.Errors, erro => erro.ErrorMessage == ConstantsMessage.ErroRequisicaoInvalida);
        }

        [Fact]
        public void MensagensNaoRepetemOValorDigitado()
        {
            ValidationResult resultado = Validar(new FiltroPlataformaComprasVO { Pagina = 6, TamanhoPagina = 21, IdLocadora = 0 });

            Assert.NotEmpty(resultado.Errors);
            Assert.All(resultado.Errors, erro => Assert.DoesNotContain("21", erro.ErrorMessage));
        }
    }
}
