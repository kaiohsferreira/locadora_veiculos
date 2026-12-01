using AutoVia.Core.Regras;
using AutoVia.Helpers;
using System;

namespace AutoVia.Tests.Frota
{
    /// <summary>Chave da foto da categoria (funcao pura): formato, unicidade por envio e passagem na chave segura do armazenamento.</summary>
    public sealed class RegrasCategoriaFotoTests
    {
        [Fact]
        public void MontarChaveObjeto_TemFormatoCategoriasIdFotoGuidSemHifenJpg()
        {
            Guid identificador = Guid.Parse("0123abcd-0123-4567-89ab-0123456789ab");

            string chave = RegrasCategoriaFoto.MontarChaveObjeto(7, identificador);

            Assert.Equal("categorias/7/foto/0123abcd0123456789ab0123456789ab.jpg", chave);
        }

        [Fact]
        public void MontarChaveObjeto_GuidsDiferentesGeramChavesDiferentes()
        {
            string primeira = RegrasCategoriaFoto.MontarChaveObjeto(7, Guid.NewGuid());
            string segunda = RegrasCategoriaFoto.MontarChaveObjeto(7, Guid.NewGuid());

            Assert.NotEqual(primeira, segunda);
        }

        [Fact]
        public void MontarChaveObjeto_PassaNaChaveSeguraEFicaNoTamanhoMaximo()
        {
            string chave = RegrasCategoriaFoto.MontarChaveObjeto(2147483647, Guid.NewGuid());

            Assert.True(AutoVia.Core.Regras.RegrasArmazenamentoDisco.ChaveSegura(chave));
            Assert.True(chave.Length <= ConstantsValues.TamanhoMaximoChaveArmazenamento);
        }
    }
}
