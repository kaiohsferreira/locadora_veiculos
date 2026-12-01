using AutoVia.Helpers;

namespace AutoVia.Tests.Unicidade
{
    /// <summary>
    /// Teste direto de StaticMethods.NormalizarEmail: o e-mail gravado e consultado sai aparado e em minusculas.
    /// </summary>
    public class NormalizarEmailTests
    {
        [Theory]
        [InlineData("ana.lima@exemplo.com", "ana.lima@exemplo.com")]
        [InlineData("Ana.Lima@EXEMPLO.com", "ana.lima@exemplo.com")]
        [InlineData("  ana@exemplo.com  ", "ana@exemplo.com")]
        [InlineData("\t  ANA@Exemplo.COM \r\n", "ana@exemplo.com")]
        [InlineData("", "")]
        [InlineData("   ", "")]
        public void NormalizarEmail_AparaEPoeEmMinusculas(string entrada, string esperado)
        {
            string normalizado = StaticMethods.NormalizarEmail(entrada);

            Assert.Equal(esperado, normalizado);
        }
    }
}
