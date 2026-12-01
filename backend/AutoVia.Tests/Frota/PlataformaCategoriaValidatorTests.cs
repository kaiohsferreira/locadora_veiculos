using AutoVia.Communication.Enums;
using AutoVia.Communication.Validators.Frota;
using AutoVia.Communication.ViewObjects.Frota;
using FluentValidation.Results;

namespace AutoVia.Tests.Frota
{
    /// <summary>
    /// Validadores FluentValidation da area da plataforma: filtro da listagem (paginacao herdada e situacao no enum) e
    /// situacao da categoria (campo ativo obrigatorio).
    /// </summary>
    public class PlataformaCategoriaValidatorTests
    {
        [Fact]
        public void Filtro_PadraoEhValido()
        {
            FiltroCategoriaPlataformaVOValidator validador = new FiltroCategoriaPlataformaVOValidator();

            ValidationResult resultado = validador.Validate(new FiltroCategoriaPlataformaVO());

            Assert.True(resultado.IsValid);
        }

        [Fact]
        public void Filtro_PaginaZeroEhInvalida()
        {
            FiltroCategoriaPlataformaVOValidator validador = new FiltroCategoriaPlataformaVOValidator();

            ValidationResult resultado = validador.Validate(new FiltroCategoriaPlataformaVO { Pagina = 0 });

            Assert.False(resultado.IsValid);
        }

        [Fact]
        public void Filtro_TamanhoAcimaDoMaximoEhInvalido()
        {
            FiltroCategoriaPlataformaVOValidator validador = new FiltroCategoriaPlataformaVOValidator();

            ValidationResult resultado = validador.Validate(new FiltroCategoriaPlataformaVO { TamanhoPagina = 101 });

            Assert.False(resultado.IsValid);
        }

        [Fact]
        public void Filtro_SituacaoForaDoEnumEhInvalida()
        {
            FiltroCategoriaPlataformaVOValidator validador = new FiltroCategoriaPlataformaVOValidator();
            SituacaoCategoriaFiltro foraDoEnum = (SituacaoCategoriaFiltro)99;

            ValidationResult resultado = validador.Validate(new FiltroCategoriaPlataformaVO { Situacao = foraDoEnum });

            Assert.False(resultado.IsValid);
        }

        [Fact]
        public void Situacao_AtivoAusenteEhInvalido()
        {
            SituacaoCategoriaVOValidator validador = new SituacaoCategoriaVOValidator();

            ValidationResult resultado = validador.Validate(new SituacaoCategoriaVO { Ativo = null });

            Assert.False(resultado.IsValid);
        }

        [Fact]
        public void Situacao_AtivoTrueEFalseSaoValidos()
        {
            SituacaoCategoriaVOValidator validador = new SituacaoCategoriaVOValidator();

            ValidationResult ativa = validador.Validate(new SituacaoCategoriaVO { Ativo = true });
            ValidationResult desativada = validador.Validate(new SituacaoCategoriaVO { Ativo = false });

            Assert.True(ativa.IsValid);
            Assert.True(desativada.IsValid);
        }
    }
}
