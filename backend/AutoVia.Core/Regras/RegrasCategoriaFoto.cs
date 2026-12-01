using AutoVia.Helpers;
using System;
using System.Globalization;

namespace AutoVia.Core.Regras
{
    /// <summary>
    /// Regras puras da foto da categoria (sem banco, sem servico): so a chave do objeto no armazenamento. Testadas direto em
    /// RegrasCategoriaFotoTests. O identificador unico entra por parametro para a funcao continuar pura.
    /// </summary>
    public static class RegrasCategoriaFoto
    {
        /// <summary>Chave do objeto: categorias/{idCategoria}/foto/{guid}.jpg (guid sem hifen). Sem nome de arquivo do cliente.</summary>
        public static string MontarChaveObjeto(int idCategoria, Guid identificador)
        {
            return string.Format(
                CultureInfo.InvariantCulture,
                ConstantsValues.FormatoChaveFotoCategoria,
                idCategoria,
                identificador.ToString(ConstantsValues.FormatoGuidChaveFotoCategoria, CultureInfo.InvariantCulture));
        }
    }
}
