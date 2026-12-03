using AutoVia.Infrastructure.Services;
using System.Collections.Generic;
using Xunit;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Teto de paginas da listagem de compras (vendas e propostas) na classe compartilhada: o limite e de cinco paginas vezes o
    /// tamanho; com total igual ao limite nao ha aviso e com um registro a mais ha. A regra vale para os dois servicos.
    /// </summary>
    public class PlataformaComprasPaginaTests
    {
        /// <summary>Tamanho 20: o limite e 100; 101 registros acusam o teto.</summary>
        [Theory]
        [InlineData(20, 100, false)]
        [InlineData(20, 101, true)]
        [InlineData(10, 50, false)]
        [InlineData(10, 51, true)]
        [InlineData(1, 5, false)]
        [InlineData(1, 6, true)]
        public void LimiteAtingido_SegueCincoPaginasVezesOTamanho(int tamanhoPagina, int total, bool esperado)
        {
            List<int> itens = new List<int>();

            bool limiteAtingido = PlataformaComprasPagina.CriarPagina(itens, total, 1, tamanhoPagina, null).LimiteAtingido;

            Assert.Equal(esperado, limiteAtingido);
        }
    }
}
