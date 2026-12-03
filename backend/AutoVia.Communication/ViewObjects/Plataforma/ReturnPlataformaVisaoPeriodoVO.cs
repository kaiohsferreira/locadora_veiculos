using AutoVia.Communication.Enums;
using System.Collections.Generic;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Bloco "no periodo" da visao geral: reservas por situacao, locacoes, vendas por estagio e propostas por situacao, cada
    /// numero igual ao total da lista com as mesmas datas. Os totais sao a soma das contagens. Nenhum campo decimal.
    /// </summary>
    public class ReturnPlataformaVisaoPeriodoVO
    {
        /// <summary>Reservas por situacao (as quatro situacoes, na ordem do enum, com zero onde nao ha).</summary>
        public List<ReturnPlataformaContagemVO<StatusReserva>> Reservas { get; set; } = new List<ReturnPlataformaContagemVO<StatusReserva>>();

        /// <summary>Total das reservas do periodo.</summary>
        public int ReservasTotal { get; set; }

        /// <summary>Locacoes do periodo (andamento, atrasadas, finalizadas, canceladas e total).</summary>
        public ReturnPlataformaVisaoLocacoesVO Locacoes { get; set; } = new ReturnPlataformaVisaoLocacoesVO();

        /// <summary>Vendas por estagio da documentacao (os tres estagios, com zero onde nao ha).</summary>
        public List<ReturnPlataformaContagemVO<StatusDocumentacaoVenda>> Vendas { get; set; } = new List<ReturnPlataformaContagemVO<StatusDocumentacaoVenda>>();

        /// <summary>Total das vendas do periodo.</summary>
        public int VendasTotal { get; set; }

        /// <summary>Propostas por situacao (as quatro situacoes, com zero onde nao ha).</summary>
        public List<ReturnPlataformaContagemVO<StatusPropostaCompra>> Propostas { get; set; } = new List<ReturnPlataformaContagemVO<StatusPropostaCompra>>();

        /// <summary>Total das propostas do periodo.</summary>
        public int PropostasTotal { get; set; }
    }
}
