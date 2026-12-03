using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Communication.Validators.Plataforma;
using AutoVia.Helpers;
using FluentValidation.Results;
using System;
using Xunit;

namespace AutoVia.Tests.Validators
{
    /// <summary>
    /// Validadores dos filtros de alugueis da plataforma (reservas e locacoes): pagina, tamanho, locadora, periodo (ordem,
    /// limite de 12 meses e faixa de ano) e situacao como nome valido do enum. Cada caso roda nos dois filtros.
    /// </summary>
    public class FiltroPlataformaAluguelValidatorTests
    {
        private static FiltroPlataformaReservaVO FiltroReserva()
        {
            return new FiltroPlataformaReservaVO { Pagina = 1, TamanhoPagina = 20 };
        }

        private static FiltroPlataformaLocacaoVO FiltroLocacao()
        {
            return new FiltroPlataformaLocacaoVO { Pagina = 1, TamanhoPagina = 20 };
        }

        private static ValidationResult ValidarReserva(FiltroPlataformaReservaVO filtro)
        {
            FiltroPlataformaReservaVOValidator validador = new FiltroPlataformaReservaVOValidator();

            return validador.Validate(filtro);
        }

        private static ValidationResult ValidarLocacao(FiltroPlataformaLocacaoVO filtro)
        {
            FiltroPlataformaLocacaoVOValidator validador = new FiltroPlataformaLocacaoVOValidator();

            return validador.Validate(filtro);
        }

        [Fact]
        public void FiltroValido_PassaNosDois()
        {
            Assert.True(ValidarReserva(FiltroReserva()).IsValid);
            Assert.True(ValidarLocacao(FiltroLocacao()).IsValid);
        }

        [Fact]
        public void Pagina6_Falha_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.Pagina = 6;
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.Pagina = 6;

            Assert.False(ValidarReserva(reserva).IsValid);
            Assert.False(ValidarLocacao(locacao).IsValid);
        }

        [Fact]
        public void Pagina0_Falha_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.Pagina = 0;
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.Pagina = 0;

            Assert.False(ValidarReserva(reserva).IsValid);
            Assert.False(ValidarLocacao(locacao).IsValid);
        }

        [Fact]
        public void Pagina5_Passa_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.Pagina = 5;
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.Pagina = 5;

            Assert.True(ValidarReserva(reserva).IsValid);
            Assert.True(ValidarLocacao(locacao).IsValid);
        }

        [Fact]
        public void TamanhoPagina21_Falha_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.TamanhoPagina = 21;
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.TamanhoPagina = 21;

            Assert.False(ValidarReserva(reserva).IsValid);
            Assert.False(ValidarLocacao(locacao).IsValid);
        }

        [Fact]
        public void TamanhoPagina0_Falha_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.TamanhoPagina = 0;
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.TamanhoPagina = 0;

            Assert.False(ValidarReserva(reserva).IsValid);
            Assert.False(ValidarLocacao(locacao).IsValid);
        }

        [Fact]
        public void SituacaoDoEnum_PorNome_Passa()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.Situacao = StatusReserva.CANCELADA;
            Assert.True(ValidarReserva(reserva).IsValid);

            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.Situacao = StatusLocacao.ATRASADA;
            Assert.True(ValidarLocacao(locacao).IsValid);
        }

        /// <summary>Numero fora do enum (99) nao vira situacao valida.</summary>
        [Fact]
        public void SituacaoForaDoEnum_PorNumero99_Falha()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.Situacao = (StatusReserva)99;
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.Situacao = (StatusLocacao)99;

            Assert.False(ValidarReserva(reserva).IsValid);
            Assert.False(ValidarLocacao(locacao).IsValid);
        }

        [Fact]
        public void IdLocadora0_Falha_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.IdLocadora = 0;
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.IdLocadora = 0;

            Assert.False(ValidarReserva(reserva).IsValid);
            Assert.False(ValidarLocacao(locacao).IsValid);
        }

        [Fact]
        public void SoUmaDeDatas_Falha_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.De = new DateOnly(2026, 1, 1);
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.Ate = new DateOnly(2026, 1, 31);

            Assert.False(ValidarReserva(reserva).IsValid);
            Assert.False(ValidarLocacao(locacao).IsValid);
        }

        [Fact]
        public void DeMaiorQueAte_Falha_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.De = new DateOnly(2026, 2, 1);
            reserva.Ate = new DateOnly(2026, 1, 1);
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.De = new DateOnly(2026, 2, 1);
            locacao.Ate = new DateOnly(2026, 1, 1);

            Assert.False(ValidarReserva(reserva).IsValid);
            Assert.False(ValidarLocacao(locacao).IsValid);
        }

        /// <summary>De 2026-01-01 com 12 meses exatos (ate 2026-12-31) passa.</summary>
        [Fact]
        public void DozeMesesExatos_Passa_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.De = new DateOnly(2026, 1, 1);
            reserva.Ate = new DateOnly(2026, 12, 31);
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.De = new DateOnly(2026, 1, 1);
            locacao.Ate = new DateOnly(2026, 12, 31);

            Assert.True(ValidarReserva(reserva).IsValid);
            Assert.True(ValidarLocacao(locacao).IsValid);
        }

        /// <summary>Um dia alem de 12 meses (ate 2027-01-01) falha.</summary>
        [Fact]
        public void DozeMesesMaisUmDia_Falha_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.De = new DateOnly(2026, 1, 1);
            reserva.Ate = new DateOnly(2027, 1, 1);
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.De = new DateOnly(2026, 1, 1);
            locacao.Ate = new DateOnly(2027, 1, 1);

            Assert.False(ValidarReserva(reserva).IsValid);
            Assert.False(ValidarLocacao(locacao).IsValid);
        }

        [Fact]
        public void DataAntesDe2000_Falha_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.De = new DateOnly(1999, 12, 31);
            reserva.Ate = new DateOnly(2000, 1, 31);
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.De = new DateOnly(1999, 12, 31);
            locacao.Ate = new DateOnly(2000, 1, 31);

            Assert.False(ValidarReserva(reserva).IsValid);
            Assert.False(ValidarLocacao(locacao).IsValid);
        }

        [Fact]
        public void DataDepois2099_Falha_NosDois()
        {
            FiltroPlataformaReservaVO reserva = FiltroReserva();
            reserva.De = new DateOnly(2099, 12, 1);
            reserva.Ate = new DateOnly(2100, 1, 1);
            FiltroPlataformaLocacaoVO locacao = FiltroLocacao();
            locacao.De = new DateOnly(2099, 12, 1);
            locacao.Ate = new DateOnly(2100, 1, 1);

            Assert.False(ValidarReserva(reserva).IsValid);
            Assert.False(ValidarLocacao(locacao).IsValid);
        }
    }
}
