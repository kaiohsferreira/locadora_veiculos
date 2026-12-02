using AutoVia.Communication.Enums;
using AutoVia.Core.Regras;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Classificacao do termo da busca de pessoas (funcao pura, sem banco): CPF com e sem mascara, so digitos de outro tamanho,
    /// e-mail completo e incompleto, nome com 2 e com 3 letras, termo vazio e termo longo demais.
    /// </summary>
    public class RegrasBuscaPessoaTests
    {
        [Theory]
        [InlineData("12345678909")]
        [InlineData("123.456.789-09")]
        [InlineData("123 456 789 09")]
        [InlineData("  12345678909  ")]
        public void Classificar_OnzeDigitosComOuSemMascara_EhCpf(string termo)
        {
            Assert.Equal(TipoBuscaPessoa.CPF, RegrasBuscaPessoa.Classificar(termo));
        }

        [Theory]
        [InlineData("1234567890")]
        [InlineData("123456789012")]
        [InlineData("12")]
        public void Classificar_SoDigitosComOutroTamanho_EhInvalido(string termo)
        {
            Assert.Equal(TipoBuscaPessoa.NENHUM, RegrasBuscaPessoa.Classificar(termo));
        }

        [Theory]
        [InlineData("ana.lima@locadora.example")]
        [InlineData("A@b.co")]
        public void Classificar_EmailCompleto_EhEmail(string termo)
        {
            Assert.Equal(TipoBuscaPessoa.EMAIL, RegrasBuscaPessoa.Classificar(termo));
        }

        /// <summary>Termo com exatamente 60 caracteres (o limite) ainda e nome; o de 61 ja e invalido (teste proprio abaixo).</summary>
        [Fact]
        public void Classificar_SessentaCaracteres_AindaEhNome()
        {
            Assert.Equal(TipoBuscaPessoa.NOME, RegrasBuscaPessoa.Classificar(new string('a', 60)));
        }

        /// <summary>E-mail em maiusculas com espaco nas pontas: aparado, e e-mail completo.</summary>
        [Fact]
        public void Classificar_EmailEmMaiusculasComEspacosNasPontas_EhEmail()
        {
            Assert.Equal(TipoBuscaPessoa.EMAIL, RegrasBuscaPessoa.Classificar("  ANA.LIMA@Locadora.EXAMPLE  "));
        }

        /// <summary>Nome com acento e letras de 3 ou mais: e nome.</summary>
        [Fact]
        public void Classificar_NomeComAcento_EhNome()
        {
            Assert.Equal(TipoBuscaPessoa.NOME, RegrasBuscaPessoa.Classificar("José da Silva"));
        }

        /// <summary>Barra nao faz parte da mascara do CPF: 123/456/789/09 nao e CPF (e invalido).</summary>
        [Fact]
        public void Classificar_CpfComBarra_NaoEhCpf()
        {
            Assert.Equal(TipoBuscaPessoa.NENHUM, RegrasBuscaPessoa.Classificar("123/456/789/09"));
        }

        [Theory]
        [InlineData("ana@")]
        [InlineData("@locadora.example")]
        [InlineData("ana@locadora")]
        [InlineData("ana lima@locadora.example")]
        public void Classificar_ArrobaSemFormatoCompleto_EhInvalido(string termo)
        {
            Assert.Equal(TipoBuscaPessoa.NENHUM, RegrasBuscaPessoa.Classificar(termo));
        }

        [Theory]
        [InlineData("Ana")]
        [InlineData("ana souza")]
        [InlineData("  Bruno  ")]
        public void Classificar_TresLetrasOuMais_EhNome(string termo)
        {
            Assert.Equal(TipoBuscaPessoa.NOME, RegrasBuscaPessoa.Classificar(termo));
        }

        [Theory]
        [InlineData("An")]
        [InlineData("A.")]
        [InlineData("1 a")]
        public void Classificar_DuasLetrasOuMenos_EhInvalido(string termo)
        {
            Assert.Equal(TipoBuscaPessoa.NENHUM, RegrasBuscaPessoa.Classificar(termo));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("   ")]
        public void Classificar_SemTermo_EhNenhum(string? termo)
        {
            Assert.Equal(TipoBuscaPessoa.NENHUM, RegrasBuscaPessoa.Classificar(termo));
        }

        [Fact]
        public void Classificar_TermoComMaisDe60Caracteres_EhInvalido()
        {
            string termo = new string('a', 61);

            Assert.Equal(TipoBuscaPessoa.NENHUM, RegrasBuscaPessoa.Classificar(termo));
        }

        [Fact]
        public void Normalizar_CpfSoDigitos_EmailEmMinusculas_NomeEmMinusculas()
        {
            Assert.Equal("12345678909", RegrasBuscaPessoa.Normalizar("123.456.789-09", TipoBuscaPessoa.CPF));
            Assert.Equal("ana@x.example", RegrasBuscaPessoa.Normalizar(" Ana@X.example ", TipoBuscaPessoa.EMAIL));
            Assert.Equal("ana souza", RegrasBuscaPessoa.Normalizar(" Ana Souza ", TipoBuscaPessoa.NOME));
        }
    }
}
