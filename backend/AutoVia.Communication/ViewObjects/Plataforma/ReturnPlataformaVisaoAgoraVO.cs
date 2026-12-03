using AutoVia.Communication.Enums;
using System.Collections.Generic;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Bloco "agora" da visao geral: nao depende do periodo. Cada numero e igual ao total da lista que ele abre, sem datas e com a
    /// mesma situacao. Nenhum campo decimal.
    /// </summary>
    public class ReturnPlataformaVisaoAgoraVO
    {
        /// <summary>Locadoras ativas (sem a operadora e sem exclusao logica).</summary>
        public int LocadorasAtivas { get; set; }

        /// <summary>Locadoras desativadas (sem a operadora e sem exclusao logica).</summary>
        public int LocadorasDesativadas { get; set; }

        /// <summary>Veiculos por situacao, sempre as seis situacoes na ordem do enum, com zero onde nao ha.</summary>
        public List<ReturnPlataformaContagemVO<StatusVeiculo>> Veiculos { get; set; } = new List<ReturnPlataformaContagemVO<StatusVeiculo>>();

        /// <summary>Reservas em andamento: ativas mais confirmadas.</summary>
        public int ReservasEmAndamento { get; set; }

        /// <summary>Reservas ativas (lista ATIVA, sem datas).</summary>
        public int ReservasAtivas { get; set; }

        /// <summary>Reservas confirmadas (lista CONFIRMADA, sem datas).</summary>
        public int ReservasConfirmadas { get; set; }

        /// <summary>Locacoes em andamento, com as atrasadas (lista EM_ANDAMENTO, sem datas).</summary>
        public int LocacoesEmAndamento { get; set; }

        /// <summary>Das locacoes em andamento, as atrasadas (lista ATRASADA, sem datas, no mesmo instante da requisicao).</summary>
        public int LocacoesAtrasadas { get; set; }

        /// <summary>Propostas aguardando resposta (lista ENVIADA, sem datas).</summary>
        public int PropostasAguardando { get; set; }
    }
}
