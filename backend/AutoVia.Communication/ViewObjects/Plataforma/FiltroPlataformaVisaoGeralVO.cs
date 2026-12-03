using System;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Filtro da visao geral da plataforma (GET /api/plataforma/visao-geral): periodo opcional (as duas datas ou nenhuma). Sem
    /// datas, o servidor usa os ultimos 30 dias e devolve o periodo aplicado. Validado por FiltroPlataformaVisaoGeralVOValidator.
    /// </summary>
    public class FiltroPlataformaVisaoGeralVO
    {
        /// <summary>Data inicial do periodo (opcional, junto com a final). Formato yyyy-MM-dd.</summary>
        public DateOnly? De { get; set; }

        /// <summary>Data final do periodo (opcional, junto com a inicial), incluida. Formato yyyy-MM-dd.</summary>
        public DateOnly? Ate { get; set; }
    }
}
