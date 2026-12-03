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
    /// somada). A busca de clientes confere as quatro janelas antes de consumir (TentarBuscaClientes), entao uma recusa nao gasta
    /// nenhuma. Um teto nao consome o outro, dois operadores nao se afetam, dois funcionarios da mesma operadora dividem o teto da
    /// operadora, e ausente, zero ou negativo cai no padrao de cada chave.
    /// </summary>
    public class TetoPlataformaPorOperadorTests
    {
        private const string ChaveOperadorA = "FUNCIONARIO:1";
        private const string ChaveOperadorB = "FUNCIONARIO:2";
        private const string ChaveOperadorC = "FUNCIONARIO:3";
        private const string ChaveEmpresaOperadora = "EMPRESA:5";
        private const string ChaveOutraEmpresa = "EMPRESA:6";
        private const int LimiteDoTeste = 2;
        private const int LimiteAltoDoTeste = 50;
        private const int LimiteBuscaAltoDoTeste = 1000;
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

        /// <summary>Conta quantas buscas de clientes passam (devolvem nulo) entre as tentativas pedidas.</summary>
        private static int QuantasPassamNaBusca(TetoPlataformaPorOperador teto, string chaveFuncionario, string chaveEmpresa, int tentativas)
        {
            int passaram = 0;

            for (int indice = 0; indice < tentativas; indice++)
            {
                if (teto.TentarBuscaClientes(chaveFuncionario, chaveEmpresa) == null)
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

            Assert.Equal(LimiteDoTeste, QuantasPassamNaBusca(teto, ChaveOperadorA, ChaveEmpresaOperadora, LimiteDoTeste + 1));
            Assert.True(teto.TentarLeituraFuncionarios(ChaveOperadorA));
            Assert.True(teto.TentarLeituraLocadoras(ChaveOperadorA));
            Assert.True(teto.TentarEscrita(ChaveOperadorA));
        }

        [Fact]
        public void BuscaDeClientesPorDia_EsgotaMesmoComMinutoLivre()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste);

            Assert.Equal(LimiteDoTeste, QuantasPassamNaBusca(teto, ChaveOperadorA, ChaveEmpresaOperadora, LimiteDoTeste + 1));
            Assert.Equal(ConstantsValues.NomeTetoBuscaClientesDia, teto.TentarBuscaClientes(ChaveOperadorA, ChaveEmpresaOperadora));
            Assert.Null(teto.TentarBuscaClientes(ChaveOperadorB, ChaveEmpresaOperadora));
        }

        [Fact]
        public void BuscaDaOperadoraPorMinuto_EhSomadaEntreOsFuncionarios()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteAltoDoTeste, LimiteDoTeste + 1, LimiteAltoDoTeste, LimiteDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste);

            Assert.Equal(LimiteDoTeste, QuantasPassamNaBusca(teto, ChaveOperadorA, ChaveEmpresaOperadora, LimiteDoTeste + 1));
            Assert.Equal(ConstantsValues.NomeTetoBuscaClientesEmpresaMinuto, teto.TentarBuscaClientes(ChaveOperadorA, ChaveEmpresaOperadora));
            Assert.Null(teto.TentarBuscaClientes(ChaveOperadorA, ChaveOutraEmpresa));
            Assert.Equal(ConstantsValues.NomeTetoBuscaClientesMinuto, teto.TentarBuscaClientes(ChaveOperadorA, ChaveOutraEmpresa));
        }

        [Fact]
        public void BuscaDaOperadoraPorDia_EsgotaSemAfetarOutraEmpresa()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste);

            Assert.Equal(LimiteDoTeste, QuantasPassamNaBusca(teto, ChaveOperadorA, ChaveEmpresaOperadora, LimiteDoTeste + 1));
            Assert.Equal(ConstantsValues.NomeTetoBuscaClientesEmpresaDia, teto.TentarBuscaClientes(ChaveOperadorA, ChaveEmpresaOperadora));
            Assert.Null(teto.TentarBuscaClientes(ChaveOperadorA, ChaveOutraEmpresa));
        }

        [Fact]
        public void DoisFuncionariosDaMesmaOperadora_DividemOTetoDaEmpresa()
        {
            using TetoPlataformaPorOperador teto = CriarTeto(LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste, LimiteAltoDoTeste);

            Assert.Null(teto.TentarBuscaClientes(ChaveOperadorA, ChaveEmpresaOperadora));
            Assert.Null(teto.TentarBuscaClientes(ChaveOperadorB, ChaveEmpresaOperadora));
            Assert.Equal(ConstantsValues.NomeTetoBuscaClientesEmpresaMinuto, teto.TentarBuscaClientes(ChaveOperadorC, ChaveEmpresaOperadora));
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
            Assert.Equal(ConstantsValues.LimiteBuscaClientesPorOperadorMinutoPadrao, ContarBuscaComConfiguracao(ConstantsValues.ChaveLimiteBuscaClientesPorOperadorMinuto, valor));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-3")]
        public void Configuracao_BuscaClientesDiaAusenteZeroOuNegativa_ValePadrao(string? valor)
        {
            Assert.Equal(ConstantsValues.LimiteBuscaClientesPorOperadorDiaPadrao, ContarBuscaComConfiguracao(ConstantsValues.ChaveLimiteBuscaClientesPorOperadorDia, valor));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-3")]
        public void Configuracao_BuscaClientesDaOperadoraMinutoAusenteZeroOuNegativa_ValePadrao(string? valor)
        {
            Assert.Equal(ConstantsValues.LimiteBuscaClientesPorEmpresaOperadoraMinutoPadrao, ContarBuscaComConfiguracao(ConstantsValues.ChaveLimiteBuscaClientesPorEmpresaOperadoraMinuto, valor));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-3")]
        public void Configuracao_BuscaClientesDaOperadoraDiaAusenteZeroOuNegativa_ValePadrao(string? valor)
        {
            Assert.Equal(ConstantsValues.LimiteBuscaClientesPorEmpresaOperadoraDiaPadrao, ContarBuscaComConfiguracao(ConstantsValues.ChaveLimiteBuscaClientesPorEmpresaOperadoraDia, valor));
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

        /// <summary>
        /// Monta o teto com as quatro chaves de busca de clientes em um valor alto e troca so a chave em teste (ausente quando o
        /// valor e nulo). Conta quantas buscas passam, com o funcionario e a empresa de sempre.
        /// </summary>
        private static int ContarBuscaComConfiguracao(string chave, string? valor)
        {
            Dictionary<string, string?> valores = new Dictionary<string, string?>
            {
                [ConstantsValues.ChaveLimiteBuscaClientesPorOperadorMinuto] = LimiteBuscaAltoDoTeste.ToString(),
                [ConstantsValues.ChaveLimiteBuscaClientesPorOperadorDia] = LimiteBuscaAltoDoTeste.ToString(),
                [ConstantsValues.ChaveLimiteBuscaClientesPorEmpresaOperadoraMinuto] = LimiteBuscaAltoDoTeste.ToString(),
                [ConstantsValues.ChaveLimiteBuscaClientesPorEmpresaOperadoraDia] = LimiteBuscaAltoDoTeste.ToString()
            };

            if (valor == null)
            {
                valores.Remove(chave);
            }
            else
            {
                valores[chave] = valor;
            }

            IConfiguration configuracao = new ConfigurationBuilder().AddInMemoryCollection(valores).Build();
            using TetoPlataformaPorOperador teto = new TetoPlataformaPorOperador(configuracao);

            return QuantasPassamNaBusca(teto, ChaveOperadorA, ChaveEmpresaOperadora, TentativasAcimaDoPadrao);
        }
    }
}
