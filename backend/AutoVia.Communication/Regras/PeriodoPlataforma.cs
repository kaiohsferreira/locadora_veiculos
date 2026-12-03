using System;

namespace AutoVia.Communication.Regras
{
    /// <summary>
    /// Periodo ja resolvido (datas aplicadas pelo servidor): inicial e final, as duas incluidas. Usado pelos filtros e pela
    /// resposta, que devolve o periodo que valeu.
    /// </summary>
    public sealed class PeriodoPlataforma
    {
        /// <summary>Data inicial do periodo, incluida.</summary>
        public DateOnly De { get; set; }

        /// <summary>Data final do periodo, incluida.</summary>
        public DateOnly Ate { get; set; }
    }
}
