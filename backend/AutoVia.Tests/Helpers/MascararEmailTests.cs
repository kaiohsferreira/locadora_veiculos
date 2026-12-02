using AutoVia.Helpers;

namespace AutoVia.Tests.Helpers
{
    /// <summary>Mascara do e-mail da busca de pessoas: primeira letra, tres asteriscos e o dominio; sem arroba, nada sai.</summary>
    public class MascararEmailTests
    {
        [Fact]
        public void MascararEmail_PrimeiraLetraAsteriscosEDominio()
        {
            Assert.Equal("a***@locadora.example", StaticMethods.MascararEmail("ana.lima@locadora.example"));
        }

        [Fact]
        public void MascararEmail_NaoDeixaOUsuarioCompletoAparecer()
        {
            string mascarado = StaticMethods.MascararEmail("bruno@beta.example");

            Assert.DoesNotContain("bruno", mascarado);
            Assert.Equal("b***@beta.example", mascarado);
        }

        [Fact]
        public void MascararEmail_UsuarioDeUmaLetra_MantemASoLetra()
        {
            Assert.Equal("x***@y.example", StaticMethods.MascararEmail("x@y.example"));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("   ")]
        [InlineData("sem-arroba")]
        public void MascararEmail_SemEmailValido_DevolveVazio(string? email)
        {
            Assert.Equal(string.Empty, StaticMethods.MascararEmail(email));
        }

        /// <summary>Sem usuario (o texto comeca pela arroba): nenhuma letra do usuario, so os asteriscos e o dominio.</summary>
        [Fact]
        public void MascararEmail_SemUsuario_MantemSoOsAsteriscosEODominio()
        {
            Assert.Equal("***@dominio.com", StaticMethods.MascararEmail("@dominio.com"));
        }

        /// <summary>Dois @: a mascara corta no primeiro; so a primeira letra do usuario aparece e o restante do texto vai para o dominio.</summary>
        [Fact]
        public void MascararEmail_DoisArrobas_CortaNoPrimeiroESoMantemAPrimeiraLetra()
        {
            Assert.Equal("a***@b@c.com", StaticMethods.MascararEmail("ana@b@c.com"));
        }
    }
}
