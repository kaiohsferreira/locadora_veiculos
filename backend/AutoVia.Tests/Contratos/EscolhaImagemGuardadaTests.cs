using AutoVia.Communication.Validators.Contratos;
using AutoVia.Helpers;
using Xunit;

namespace AutoVia.Tests.Contratos
{
    /// <summary>Escolha entre a imagem regravada e a original na guarda (limite de 87.384 caracteres, o que a tela aceita mostrar): regra pura, sem banco.</summary>
    public sealed class EscolhaImagemGuardadaTests
    {
        private const string Original = "ORIGINAL";

        [Fact]
        public void RegravadaNoLimiteEExatamenteNoLimiteEGuardada()
        {
            string regravada = new string('A', ConstantsValues.ContratoAssinaturaBase64TamanhoMaximo);

            RegrasFormatoAssinaturaContrato.ImagemAssinaturaGuardada escolhida = RegrasFormatoAssinaturaContrato.EscolherImagemGuardada(Original, regravada);

            Assert.Equal(regravada, escolhida.Base64);
            Assert.False(escolhida.MantidaOriginal);
        }

        [Fact]
        public void RegravadaUmCaractereAcimaDoLimiteFicaAOriginal()
        {
            string regravada = new string('A', ConstantsValues.ContratoAssinaturaBase64TamanhoMaximo + 1);

            RegrasFormatoAssinaturaContrato.ImagemAssinaturaGuardada escolhida = RegrasFormatoAssinaturaContrato.EscolherImagemGuardada(Original, regravada);

            Assert.Equal(Original, escolhida.Base64);
            Assert.True(escolhida.MantidaOriginal);
        }

        [Fact]
        public void RegravadaMenorQueOLimiteEGuardada()
        {
            RegrasFormatoAssinaturaContrato.ImagemAssinaturaGuardada escolhida = RegrasFormatoAssinaturaContrato.EscolherImagemGuardada(Original, "PEQUENA");

            Assert.Equal("PEQUENA", escolhida.Base64);
            Assert.False(escolhida.MantidaOriginal);
        }
    }
}
