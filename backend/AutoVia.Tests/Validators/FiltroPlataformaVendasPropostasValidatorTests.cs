using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Communication.Validators.Plataforma;
using FluentValidation.Results;
using System;
using Xunit;

namespace AutoVia.Tests.Validators
{
    /// <summary>
    /// Validadores dos filtros de vendas e de propostas da plataforma: pagina, tamanho, locadora, periodo (ordem e limite de 12
    /// meses) e os enums (estagio, forma e situacao) aceitos so como nome valido. Cada caso roda nos dois filtros.
    /// </summary>
    public class FiltroPlataformaVendasPropostasValidatorTests
    {
        private static FiltroPlataformaVendaVO FiltroVenda()
        {
            return new FiltroPlataformaVendaVO { Pagina = 1, TamanhoPagina = 20 };
        }

        private static FiltroPlataformaPropostaVO FiltroProposta()
        {
            return new FiltroPlataformaPropostaVO { Pagina = 1, TamanhoPagina = 20 };
        }

        private static ValidationResult ValidarVenda(FiltroPlataformaVendaVO filtro)
        {
            FiltroPlataformaVendaVOValidator validador = new FiltroPlataformaVendaVOValidator();

            return validador.Validate(filtro);
        }

        private static ValidationResult ValidarProposta(FiltroPlataformaPropostaVO filtro)
        {
            FiltroPlataformaPropostaVOValidator validador = new FiltroPlataformaPropostaVOValidator();

            return validador.Validate(filtro);
        }

        [Fact]
        public void FiltroValido_PassaNosDois()
        {
            Assert.True(ValidarVenda(FiltroVenda()).IsValid);
            Assert.True(ValidarProposta(FiltroProposta()).IsValid);
        }

        [Fact]
        public void Pagina6_Falha_NosDois()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.Pagina = 6;
            FiltroPlataformaPropostaVO proposta = FiltroProposta();
            proposta.Pagina = 6;

            Assert.False(ValidarVenda(venda).IsValid);
            Assert.False(ValidarProposta(proposta).IsValid);
        }

        [Fact]
        public void Pagina5_Passa_NosDois()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.Pagina = 5;
            FiltroPlataformaPropostaVO proposta = FiltroProposta();
            proposta.Pagina = 5;

            Assert.True(ValidarVenda(venda).IsValid);
            Assert.True(ValidarProposta(proposta).IsValid);
        }

        [Fact]
        public void TamanhoPagina21_Falha_NosDois()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.TamanhoPagina = 21;
            FiltroPlataformaPropostaVO proposta = FiltroProposta();
            proposta.TamanhoPagina = 21;

            Assert.False(ValidarVenda(venda).IsValid);
            Assert.False(ValidarProposta(proposta).IsValid);
        }

        [Fact]
        public void IdLocadora0_Falha_NosDois()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.IdLocadora = 0;
            FiltroPlataformaPropostaVO proposta = FiltroProposta();
            proposta.IdLocadora = 0;

            Assert.False(ValidarVenda(venda).IsValid);
            Assert.False(ValidarProposta(proposta).IsValid);
        }

        [Fact]
        public void SoUmaDeDatas_Falha_NosDois()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.De = new DateOnly(2026, 1, 1);
            FiltroPlataformaPropostaVO proposta = FiltroProposta();
            proposta.Ate = new DateOnly(2026, 1, 31);

            Assert.False(ValidarVenda(venda).IsValid);
            Assert.False(ValidarProposta(proposta).IsValid);
        }

        [Fact]
        public void DeMaiorQueAte_Falha_NosDois()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.De = new DateOnly(2026, 2, 1);
            venda.Ate = new DateOnly(2026, 1, 1);
            FiltroPlataformaPropostaVO proposta = FiltroProposta();
            proposta.De = new DateOnly(2026, 2, 1);
            proposta.Ate = new DateOnly(2026, 1, 1);

            Assert.False(ValidarVenda(venda).IsValid);
            Assert.False(ValidarProposta(proposta).IsValid);
        }

        /// <summary>De 2026-01-01 com 12 meses exatos (ate 2026-12-31) passa.</summary>
        [Fact]
        public void DozeMesesExatos_Passa_NosDois()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.De = new DateOnly(2026, 1, 1);
            venda.Ate = new DateOnly(2026, 12, 31);
            FiltroPlataformaPropostaVO proposta = FiltroProposta();
            proposta.De = new DateOnly(2026, 1, 1);
            proposta.Ate = new DateOnly(2026, 12, 31);

            Assert.True(ValidarVenda(venda).IsValid);
            Assert.True(ValidarProposta(proposta).IsValid);
        }

        /// <summary>Um dia alem de 12 meses (ate 2027-01-01) falha.</summary>
        [Fact]
        public void DozeMesesMaisUmDia_Falha_NosDois()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.De = new DateOnly(2026, 1, 1);
            venda.Ate = new DateOnly(2027, 1, 1);
            FiltroPlataformaPropostaVO proposta = FiltroProposta();
            proposta.De = new DateOnly(2026, 1, 1);
            proposta.Ate = new DateOnly(2027, 1, 1);

            Assert.False(ValidarVenda(venda).IsValid);
            Assert.False(ValidarProposta(proposta).IsValid);
        }

        [Fact]
        public void EstagioDoEnum_PorNome_Passa()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.Estagio = StatusDocumentacaoVenda.CONCLUIDA;

            Assert.True(ValidarVenda(venda).IsValid);
        }

        /// <summary>Numero fora do enum (99) nao vira estagio valido.</summary>
        [Fact]
        public void EstagioForaDoEnum_PorNumero99_Falha()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.Estagio = (StatusDocumentacaoVenda)99;

            Assert.False(ValidarVenda(venda).IsValid);
        }

        [Fact]
        public void FormaDoEnum_PorNome_Passa()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.Forma = FormaPagamentoVenda.FINANCIAMENTO;

            Assert.True(ValidarVenda(venda).IsValid);
        }

        /// <summary>Numero fora do enum (99) nao vira forma valida.</summary>
        [Fact]
        public void FormaForaDoEnum_PorNumero99_Falha()
        {
            FiltroPlataformaVendaVO venda = FiltroVenda();
            venda.Forma = (FormaPagamentoVenda)99;

            Assert.False(ValidarVenda(venda).IsValid);
        }

        [Fact]
        public void SituacaoDoEnum_PorNome_Passa()
        {
            FiltroPlataformaPropostaVO proposta = FiltroProposta();
            proposta.Situacao = StatusPropostaCompra.ENVIADA;

            Assert.True(ValidarProposta(proposta).IsValid);
        }

        /// <summary>Numero fora do enum (99) nao vira situacao valida.</summary>
        [Fact]
        public void SituacaoForaDoEnum_PorNumero99_Falha()
        {
            FiltroPlataformaPropostaVO proposta = FiltroProposta();
            proposta.Situacao = (StatusPropostaCompra)99;

            Assert.False(ValidarProposta(proposta).IsValid);
        }
    }
}
