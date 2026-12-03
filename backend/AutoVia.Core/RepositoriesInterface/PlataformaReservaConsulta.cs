using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Parametros de uma consulta de reservas da plataforma: locadora, situacao, periodo (data da reserva) e a janela da pagina.
    /// Nao tem campo de cliente, de placa ou de valor.
    /// </summary>
    public class PlataformaReservaConsulta
    {
        /// <summary>Id da locadora (nulo = todas, menos a operadora).</summary>
        public int? IdLocadora { get; set; }

        /// <summary>Situacao da reserva (nula = todas).</summary>
        public StatusReserva? Situacao { get; set; }

        /// <summary>Data inicial do periodo (nula quando nao ha limite de data).</summary>
        public DateOnly? De { get; set; }

        /// <summary>Data final do periodo, incluida (nula quando nao ha limite de data).</summary>
        public DateOnly? Ate { get; set; }

        /// <summary>Quantidade de linhas a pular (pagina menos 1 vezes o tamanho).</summary>
        public int Deslocamento { get; set; }

        /// <summary>Quantidade de linhas da pagina.</summary>
        public int Quantidade { get; set; }
    }
}
