using AutoVia.Communication.Enums;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Filtro da lista de reservas da plataforma: locadora, situacao (nome do enum; ausente = todas), periodo pela data da reserva e
    /// a janela da pagina. Sem campo de cliente, de placa ou de valor. Validado por FiltroPlataformaReservaVOValidator.
    /// </summary>
    public class FiltroPlataformaReservaVO : FiltroPlataformaComprasVO
    {
        /// <summary>Situacao da reserva (opcional). Nulo = todas.</summary>
        public StatusReserva? Situacao { get; set; }
    }
}
