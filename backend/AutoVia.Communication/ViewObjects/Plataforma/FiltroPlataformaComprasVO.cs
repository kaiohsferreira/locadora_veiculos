using AutoVia.Communication.ViewObjects.Utils;
using System;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Filtro base das listas de compras da plataforma (alugueis, vendas e propostas): paginacao herdada (5 paginas de 20),
    /// locadora opcional (id, sem 404 quando nao existe) e periodo opcional (as duas datas ou nenhuma). Sem campo de cliente,
    /// de placa ou de valor. Validado por FiltroPlataformaComprasVOValidator.
    /// </summary>
    public class FiltroPlataformaComprasVO : FiltroPaginacaoVO
    {
        /// <summary>Id da locadora filtrada (opcional, maior ou igual a 1). Nulo = todas as locadoras, menos a operadora.</summary>
        public int? IdLocadora { get; set; }

        /// <summary>Data inicial do periodo (opcional, junto com a final). Formato yyyy-MM-dd.</summary>
        public DateOnly? De { get; set; }

        /// <summary>Data final do periodo (opcional, junto com a inicial), incluida. Formato yyyy-MM-dd.</summary>
        public DateOnly? Ate { get; set; }
    }
}
