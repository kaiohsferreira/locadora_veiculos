using AutoVia.Api.Extensions;
using AutoVia.Helpers;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Tetos por operador da plataforma: cada teto tem a sua particao por chave (leitura de funcionarios, busca de clientes por minuto
    /// e por dia, busca de clientes da operadora inteira por minuto e por dia, leitura de locadoras, leitura de categorias e escrita
    /// somada). Um teto nao consome o outro, dois operadores nao se afetam, dois funcionarios da mesma operadora dividem o teto da
    /// operadora, e ausente, zero ou negativo cai no padrao de cada chave.
    /// </summary>
    public class TetoPlataformaPorOperadorTests
    {
        private const string ChaveOperadorA = "FUNCIONARIO:1";
        private const string ChaveOperadorB = "FUNCIONARIO:2";
        private const string ChaveEmpresaOperadora = "EMPRESA:5";
        private const int LimiteDoTeste = 2;
        private const int LimiteAltoDoTeste = 50;
        private const int TentativasAcimaDoPadrao = 400;

        private static TetoPlataformaPorOperador CriarTeto(
            int leituraFuncionarios,
            int buscaClientesMinuto,
            int buscaClientesDia,
            int buscaClientesEmpresaMinuto,
            int buscaClientesEmpresaDia,
            int leituraLocadoras,
            int escrita,
            int leituraCategorias)
        {
            return new TetoPlataformaPorOperador(
                leituraFuncionarios,
                buscaClientesMinuto,
                buscaClientesDia,
                buscaClientesEmpresaMinuto,
                buscaClientesEmpresaDia,
                leituraLocadoras,
                escrita,
                leituraCategorias);
        }

        private static TetoPlataformaPorOperador CriarTetoComLimiteAlto(int limite)
        {
            return CriarTeto(limite, limite, limite, limite, limite, limite, limite, limite);
        }

        private static int QuantasPassam(Func<string, bool> tentar, string chave, int tentativas)
        {
            int passaram = 0;

            for (int indice = 0; indice < tentativas; indice++)
            {
                if (tentar(chave))
                {
                    passaram++;
                }
            }

            return passaram;
        }

        [Fact]
        public void LeituraDeFuncionarios_EsgotaNaChaveDoOperadorSemAfetarOutro()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste);

            Assert.Equal(LimiteDoTeste, QuantasPassam(teto.TentarLeituraFuncionarios, ChaveOperadorA, LimiteDoTeste + 1));
            Assert.False(teto.TentarLeituraFuncionarios(ChaveOperadorA));
            Assert.Equal(LimiteDoTeste, QuantasPassam(teto.TentarLeituraFuncionarios, ChaveOperadorB, LimiteDoTeste + 1));
        }

        [Fact]
        public void BuscaDeClientesPorMinuto_NaoConsomeAsOutrasParticoes()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteAltoDoTeste, LimiteDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste);

            Assert.Equal(LimiteDoTeste, QuantasPassam(teto.TentarBuscaClientesMinuto, ChaveOperadorA, LimiteDoTeste + 1));
            Assert.True(teto.TentarLeituraFuncionarios(ChaveOperadorA));
            Assert.True(teto.TentarLeituraLocadoras(ChaveOperadorA));
            Assert.True(teto.TentarEscrita(ChaveOperadorA));
        }

        [Fact]
        public void BuscaDeClientesPorDia_EsgotaMesmoComMinutoLivre()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste);

            Assert.Equal(LimiteDoTeste, QuantasPassam(teto.TentarBuscaClientesDia, ChaveOperadorA, LimiteDoTeste + 1));
            Assert.False(teto.TentarBuscaClientesDia(ChaveOperadorA));
            Assert.True(teto.TentarBuscaClientesDia(ChaveOperadorB));
        }

        [Fact]
        public void BuscaDaOperadoraPorMinuto_EhSomadaEntreOsFuncionarios()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste);

            int passaram = QuantasPassam(teto.TentarBuscaClientesEmpresaMinuto, ChaveEmpresaOperadora, LimiteDoTeste + 1);

            Assert.Equal(LimiteDoTeste, passaram);
            Assert.False(teto.TentarBuscaClientesEmpresaMinuto(ChaveEmpresaOperadora));
            Assert.True(teto.TentarBuscaClientesMinuto(ChaveOperadorA));
        }

        [Fact]
        public void BuscaDaOperadoraPorDia_EsgotaSemAfetarOutraEmpresa()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste);

            Assert.Equal(LimiteDoTeste, QuantasPassam(teto.TentarBuscaClientesEmpresaDia, ChaveEmpresaOperadora, LimiteDoTeste + 1));
            Assert.False(teto.TentarBuscaClientesEmpresaDia(ChaveEmpresaOperadora));
            Assert.True(teto.TentarBuscaClientesEmpresaDia("EMPRESA:6"));
        }

        [Fact]
        public void DoisFuncionariosDaMesmaOperadora_DividemOTetoDaEmpresa()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste);

            int passaram = QuantasPassam(teto.TentarBuscaClientesEmpresaMinuto, ChaveEmpresaOperadora, 1)
                + QuantasPassam(teto.TentarBuscaClientesEmpresaMinuto, ChaveEmpresaOperadora, 1)
                + QuantasPassam(teto.TentarBuscaClientesEmpresaMinuto, ChaveEmpresaOperadora, 1);

            Assert.Equal(LimiteDoTeste, passaram);
        }

        [Fact]
        public void LeituraDeLocadoras_TemParticaoPropria()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste);

            Assert.Equal(LimiteDoTeste, QuantasPassam(teto.TentarLeituraLocadoras, ChaveOperadorA, LimiteDoTeste + 1));
            Assert.False(teto.TentarLeituraLocadoras(ChaveOperadorA));
            Assert.True(teto.TentarLeituraFuncionarios(ChaveOperadorA));
        }

        [Fact]
        public void LeituraDeCategorias_TemParticaoPropriaQueNaoGastaAsOutras()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteDoTeste);

            Assert.Equal(LimiteDoTeste, QuantasPassam(teto.TentarLeituraCategorias, ChaveOperadorA, LimiteDoTeste + 1));
            Assert.False(teto.TentarLeituraCategorias(ChaveOperadorA));
            Assert.True(teto.TentarLeituraLocadoras(ChaveOperadorA));
            Assert.True(teto.TentarLeituraFuncionarios(ChaveOperadorA));
            Assert.True(teto.TentarEscrita(ChaveOperadorA));
        }

        [Fact]
        public void Escrita_TemJanelaPropriaESeparadaDaLeitura()
        {
            using TetoPlataformaPorOperador teto = CriarTetoComLimiteAlto(LimiteDoTeste);

            Assert.Equal(LimiteDoTeste, QuantasPassam(teto.TentarLeituraFuncionarios, ChaveOperadorA, LimiteDoTeste + 1));

            Assert.True(teto.TentarEscrita(ChaveOperadorA));
            Assert.True(teto.TentarEscrita(ChaveOperadorA));
            Assert.False(teto.TentarEscrita(ChaveOperadorA));
        }

        /// <summary>As duas janelas diarias usam a mesma constante de 24 horas, e a constante vale 24 horas.</summary>
        [Fact]
        public void JanelaDiaria_EhDeVinteEQuatroHoras_NaConstanteENoTeto()
        {
            Assert.Equal(24, ConstantsValues.JanelaEmHorasLimiteBuscaClientesPorDia);
            Assert.Equal(TimeSpan.FromHours(24), TetoPlataformaPorOperador.JanelaDoTetoDiario);
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-3")]
        public void Configuracao_LeituraDeFuncionariosAusenteZeroOuNegativa_ValePadrao(string? valor)
        {
            Assert.Equal(ConstantsValues.LimiteLeituraPessoasPorOperadorPadrao, ContarComConfiguracao(ConstantsValues.ChaveLimiteLeituraPessoasPorOperador, valor, teto => QuantasPassam(teto.TentarLeituraFuncionarios, ChaveOperadorA, TentativasAcimaDoPadrao)));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-3")]
        public void Configuracao_BuscaClientesMinutoAusenteZeroOuNegativa_ValePadrao(string? valor)
        {
            Assert.Equal(ConstantsValues.LimiteBuscaClientesPorOperadorMinutoPadrao, ContarComConfiguracao(ConstantsValues.ChaveLimiteBuscaClientesPorOperadorMinuto, valor, teto => QuantasPassam(teto.TentarBuscaClientesMinuto, ChaveOperadorA, TentativasAcimaDoPadrao)));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-3")]
        public void Configuracao_BuscaClientesDiaAusenteZeroOuNegativa_ValePadrao(string? valor)
        {
            Assert.Equal(ConstantsValues.LimiteBuscaClientesPorOperadorDiaPadrao, ContarComConfiguracao(ConstantsValues.ChaveLimiteBuscaClientesPorOperadorDia, valor, teto => QuantasPassam(teto.TentarBuscaClientesDia, ChaveOperadorA, TentativasAcimaDoPadrao)));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-3")]
        public void Configuracao_BuscaClientesDaOperadoraMinutoAusenteZeroOuNegativa_ValePadrao(string? valor)
        {
            Assert.Equal(ConstantsValues.LimiteBuscaClientesPorEmpresaOperadoraMinutoPadrao, ContarComConfiguracao(ConstantsValues.ChaveLimiteBuscaClientesPorEmpresaOperadoraMinuto, valor, teto => QuantasPassam(teto.TentarBuscaClientesEmpresaMinuto, ChaveEmpresaOperadora, TentativasAcimaDoPadrao)));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-3")]
        public void Configuracao_BuscaClientesDaOperadoraDiaAusenteZeroOuNegativa_ValePadrao(string? valor)
        {
            Assert.Equal(ConstantsValues.LimiteBuscaClientesPorEmpresaOperadoraDiaPadrao, ContarComConfiguracao(ConstantsValues.ChaveLimiteBuscaClientesPorEmpresaOperadoraDia, valor, teto => QuantasPassam(teto.TentarBuscaClientesEmpresaDia, ChaveEmpresaOperadora, TentativasAcimaDoPadrao)));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-3")]
        public void Configuracao_LeituraDeCategoriasAusenteZeroOuNegativa_ValePadrao(string? valor)
        {
            Assert.Equal(ConstantsValues.LimiteLeituraCategoriasPorOperadorMinutoPadrao, ContarComConfiguracao(ConstantsValues.ChaveLimiteLeituraCategoriasPorOperadorMinuto, valor, teto => QuantasPassam(teto.TentarLeituraCategorias, ChaveOperadorA, TentativasAcimaDoPadrao)));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-3")]
        public void Configuracao_LeituraDeLocadorasAusenteZeroOuNegativa_ValePadrao(string? valor)
        {
            Assert.Equal(ConstantsValues.LimiteLeituraLocadorasPorOperadorMinutoPadrao, ContarComConfiguracao(ConstantsValues.ChaveLimiteLeituraLocadorasPorOperadorMinuto, valor, teto => QuantasPassam(teto.TentarLeituraLocadoras, ChaveOperadorA, TentativasAcimaDoPadrao)));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-3")]
        public void Configuracao_EscritaAusenteZeroOuNegativa_ValePadrao(string? valor)
        {
            Assert.Equal(ConstantsValues.LimiteEscritaPorOperadorMinutoPadrao, ContarComConfiguracao(ConstantsValues.ChaveLimiteEscritaPorOperadorMinuto, valor, teto => QuantasPassam(teto.TentarEscrita, ChaveOperadorA, TentativasAcimaDoPadrao)));
        }

        [Fact]
        public void Configuracao_EscritaLida_EhUsada()
        {
            Assert.Equal(3, ContarComConfiguracao(ConstantsValues.ChaveLimiteEscritaPorOperadorMinuto, "3", teto => QuantasPassam(teto.TentarEscrita, ChaveOperadorA, 10)));
        }

        [Fact]
        public void Configuracao_ChaveAntigaDeEscritaNaoEMaisLida()
        {
            IConfiguration configuracao = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?> { ["Plataforma:LimiteEscritaPessoasPorOperadorMinuto"] = "3" })
                .Build();
            using TetoPlataformaPorOperador teto = new TetoPlataformaPorOperador(configuracao);

            Assert.Equal(ConstantsValues.LimiteEscritaPorOperadorMinutoPadrao, QuantasPassam(teto.TentarEscrita, ChaveOperadorA, 20));
        }

        /// <summary>Monta o teto com a configuracao de UMA chave (ou nenhuma, quando o valor e nulo) e conta quantas permissoes passam.</summary>
        private static int ContarComConfiguracao(string chave, string? valor, Func<TetoPlataformaPorOperador, int> contar)
        {
            Dictionary<string, string?> valores = new Dictionary<string, string?>();

            if (valor != null)
            {
                valores[chave] = valor;
            }

            IConfiguration configuracao = new ConfigurationBuilder().AddInMemoryCollection(valores).Build();
            using TetoPlataformaPorOperador teto = new TetoPlataformaPorOperador(configuracao);

            return contar(teto);
        }
    }
}
