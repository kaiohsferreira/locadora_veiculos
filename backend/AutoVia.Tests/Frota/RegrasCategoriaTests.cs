using AutoVia.Core.Regras;

namespace AutoVia.Tests.Frota
{
    /// <summary>
    /// Regras puras do nome da categoria (RegrasCategoria): normalizacao (pontas, espacos internos, caixa preservada, enchimentos
    /// que viram espaco, invisiveis e substitutos que saem), chave de comparacao (sem acento, sem marcas e em maiusculas) e
    /// SemConteudo. Todo caractere invisivel aqui e escrito com escape hexadecimal (\x) ou \U, nunca literal.
    /// </summary>
    public class RegrasCategoriaTests
    {
        private const string SedanProva = "Sedan Prova";
        private const string SoInvisiveis = "\x200B\x00AD\xFEFF";
        private const string SoMarcasESeletores = "\x0301\xFE0F";

        [Fact]
        public void NormalizarNome_AparaPontasETrocaEspacosInternosPorUm()
        {
            string normalizado = RegrasCategoria.NormalizarNome("  Sedan   Premium  ");

            Assert.Equal("Sedan Premium", normalizado);
        }

        [Fact]
        public void NormalizarNome_TabulacaoEQuebraDeLinhaViramUmEspaco()
        {
            string normalizado = RegrasCategoria.NormalizarNome("SUV\x0009\x0009compacta\x000Anova");

            Assert.Equal("SUV compacta nova", normalizado);
        }

        [Fact]
        public void NormalizarNome_EspacoSemQuebraViraUmEspaco()
        {
            string normalizado = RegrasCategoria.NormalizarNome("Sedan\x00A0Prova");

            Assert.Equal(SedanProva, normalizado);
        }

        [Fact]
        public void NormalizarNome_PreservaACaixaDigitada()
        {
            string normalizado = RegrasCategoria.NormalizarNome("  suv Compacta ");

            Assert.Equal("suv Compacta", normalizado);
        }

        [Theory]
        [InlineData("Sedan\x3164Prova")]
        [InlineData("Sedan\x2800Prova")]
        [InlineData("Sedan\x115FProva")]
        [InlineData("Sedan\x1160Prova")]
        [InlineData("Sedan\xFFA0Prova")]
        public void NormalizarNome_EnchimentoQueAparecEmBrancoViraEspaco(string nomeComEnchimento)
        {
            string normalizado = RegrasCategoria.NormalizarNome(nomeComEnchimento);

            Assert.Equal(SedanProva, normalizado);
        }

        [Theory]
        [InlineData("\x3164")]
        [InlineData("\x2800")]
        public void NormalizarNome_SoEnchimentoDevolveVazioESemConteudo(string soEnchimento)
        {
            string normalizado = RegrasCategoria.NormalizarNome(soEnchimento);

            Assert.Equal(string.Empty, normalizado);
            Assert.True(RegrasCategoria.SemConteudo(normalizado));
        }

        [Fact]
        public void NormalizarNome_TagSuplementarSai()
        {
            string normalizado = RegrasCategoria.NormalizarNome("Sedan Prova\U000E0041");

            Assert.Equal(SedanProva, normalizado);
        }

        [Fact]
        public void NormalizarNome_SubstitutoIsoladoNaoLancaESome()
        {
            string normalizado = RegrasCategoria.NormalizarNome("Cat\xD800");

            Assert.Equal("Cat", normalizado);
        }

        [Fact]
        public void NormalizarNome_UsoPrivadoSai()
        {
            string normalizado = RegrasCategoria.NormalizarNome("Cat\xE000");

            Assert.Equal("Cat", normalizado);
        }

        [Fact]
        public void NormalizarNome_InvisivelDeLarguraZeroSai_ComparaIgualAoNomeSemEle()
        {
            string normalizado = RegrasCategoria.NormalizarNome("Ca\x200Bt");

            Assert.Equal("Cat", normalizado);
            Assert.Equal(RegrasCategoria.ChaveDeComparacao("Cat"), RegrasCategoria.ChaveDeComparacao(normalizado));
        }

        [Fact]
        public void NormalizarNome_SoInvisiveis_DevolveVazioESemConteudo()
        {
            string normalizado = RegrasCategoria.NormalizarNome(SoInvisiveis);

            Assert.Equal(string.Empty, normalizado);
            Assert.True(RegrasCategoria.SemConteudo(normalizado));
        }

        [Fact]
        public void NormalizarNome_TabulacaoEInvisivelJuntos_ColapsamEmUmEspaco()
        {
            string normalizado = RegrasCategoria.NormalizarNome("Sedan\x0009\x200B Luxo");

            Assert.Equal("Sedan Luxo", normalizado);
        }

        [Fact]
        public void SemConteudo_SoMarcasESeletores_EhVerdadeiro()
        {
            string normalizado = RegrasCategoria.NormalizarNome(SoMarcasESeletores);

            Assert.True(RegrasCategoria.SemConteudo(normalizado));
        }

        [Fact]
        public void SemConteudo_NomeComTexto_EhFalso()
        {
            Assert.False(RegrasCategoria.SemConteudo(SedanProva));
        }

        [Fact]
        public void ChaveDeComparacao_TiraAcentoEColocaEmMaiusculas()
        {
            string chave = RegrasCategoria.ChaveDeComparacao("Utilitário");

            Assert.Equal("UTILITARIO", chave);
        }

        [Fact]
        public void ChaveDeComparacao_NomeComAcentoEComOutroIgualSemAcento_SaoIguais()
        {
            string comAcento = RegrasCategoria.ChaveDeComparacao(RegrasCategoria.NormalizarNome("Utilitário"));
            string semAcento = RegrasCategoria.ChaveDeComparacao(RegrasCategoria.NormalizarNome("utilitario"));

            Assert.Equal(comAcento, semAcento);
        }

        [Fact]
        public void ChaveDeComparacao_CedilhaETilViramLetraSimples()
        {
            Assert.Equal("ACAO", RegrasCategoria.ChaveDeComparacao("Ação"));
            Assert.Equal("CANCAO", RegrasCategoria.ChaveDeComparacao("Canção"));
        }

        [Fact]
        public void ChaveDeComparacao_LarguraTotalColideComAscii()
        {
            string larguraTotal = RegrasCategoria.ChaveDeComparacao(RegrasCategoria.NormalizarNome("ＣＡＴ"));
            string ascii = RegrasCategoria.ChaveDeComparacao(RegrasCategoria.NormalizarNome("CAT"));

            Assert.Equal(ascii, larguraTotal);
            Assert.Equal("CAT", larguraTotal);
        }

        [Fact]
        public void ChaveDeComparacao_SeletorSuplementarNaoMudaAChave()
        {
            string comSeletor = RegrasCategoria.ChaveDeComparacao(RegrasCategoria.NormalizarNome("Sedan Prova\U000E0100"));
            string semSeletor = RegrasCategoria.ChaveDeComparacao(RegrasCategoria.NormalizarNome(SedanProva));

            Assert.Equal(semSeletor, comSeletor);
        }

        [Fact]
        public void ChaveDeComparacao_SubstitutoIsoladoNaoLancaEIgualAoNomeLimpo()
        {
            string chaveComSubstituto = RegrasCategoria.ChaveDeComparacao("Cat\xD800");

            Assert.Equal(RegrasCategoria.ChaveDeComparacao("Cat"), chaveComSubstituto);
        }

        [Fact]
        public void SemConteudo_SubstitutoIsolado_EhVerdadeiro()
        {
            Assert.True(RegrasCategoria.SemConteudo("\xD800"));
        }

        [Fact]
        public void ChaveDeComparacao_NomeNaoNormalizadoIgualAoNomeLimpo()
        {
            string chaveSuja = RegrasCategoria.ChaveDeComparacao("Sedan\x200B   Prova  ");

            Assert.Equal(RegrasCategoria.ChaveDeComparacao(SedanProva), chaveSuja);
        }

        [Fact]
        public void SemConteudo_TremaSoltoTemChaveSoEspaco_EhVerdadeiro()
        {
            string chaveDoTrema = RegrasCategoria.ChaveDeComparacao("\xA8");

            Assert.Equal(" ", chaveDoTrema);
            Assert.True(RegrasCategoria.SemConteudo("\xA8"));
        }

        [Fact]
        public void ChaveDeComparacao_NomesDiferentesContinuamDiferentes()
        {
            string utilitario = RegrasCategoria.ChaveDeComparacao("Utilitario");
            string utilitarios = RegrasCategoria.ChaveDeComparacao("Utilitarios");

            Assert.NotEqual(utilitario, utilitarios);
        }
    }
}
