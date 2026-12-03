using AutoVia.Api.Extensions;
using AutoVia.Helpers;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Leitura do limite pela configuracao (a mesma regra de AddRateLimitingStartup.LerLimite, vista por um teto publico que a usa).
    /// Chave ausente, zero ou negativa vale o padrao. Valor vazio e lido como o ambiente o entrega: o teste fixa o resultado real.
    /// </summary>
    public class LerLimiteConfiguracaoTests
    {
        private const string ChaveCliente = "cliente:1";

        private static IConfiguration Configuracao(string? valor)
        {
            return new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?> { { ConstantsValues.ChaveLimiteGeracaoPixPorCliente, valor } })
                .Build();
        }

        private static int EntradasPermitidas(TetoGeracaoPixPorCliente teto)
        {
            int entradas = 0;

            while (entradas < 1000 && teto.TentarEntrar(ChaveCliente))
            {
                entradas++;
            }

            return entradas;
        }

        /// <summary>Valor vazio nao e inteiro: a leitura do limite falha (erro de configuracao), nao cai no padrao.</summary>
        [Fact]
        public void LerLimite_ChaveVazia_LancaErroDeConfiguracao()
        {
            Assert.Throws<InvalidOperationException>(() => new TetoGeracaoPixPorCliente(Configuracao(string.Empty)));
        }

        [Fact]
        public void LerLimite_ChaveAusente_DevolveOPadrao()
        {
            using TetoGeracaoPixPorCliente teto = new TetoGeracaoPixPorCliente(Configuracao(null));

            Assert.Equal(ConstantsValues.LimiteGeracaoPixPorClienteMinutoPadrao, EntradasPermitidas(teto));
        }

        [Fact]
        public void LerLimite_ZeroOuNegativo_DevolveOPadrao()
        {
            using TetoGeracaoPixPorCliente zero = new TetoGeracaoPixPorCliente(Configuracao("0"));
            using TetoGeracaoPixPorCliente negativo = new TetoGeracaoPixPorCliente(Configuracao("-3"));

            Assert.Equal(ConstantsValues.LimiteGeracaoPixPorClienteMinutoPadrao, EntradasPermitidas(zero));
            Assert.Equal(ConstantsValues.LimiteGeracaoPixPorClienteMinutoPadrao, EntradasPermitidas(negativo));
        }
    }
}
