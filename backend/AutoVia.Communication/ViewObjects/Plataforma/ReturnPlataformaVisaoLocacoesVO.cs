namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Locacoes no periodo da visao geral. O total e emAndamento + finalizadas + canceladas: as atrasadas ja estao dentro de
    /// emAndamento e nao somam de novo. Nenhum campo decimal.
    /// </summary>
    public class ReturnPlataformaVisaoLocacoesVO
    {
        /// <summary>Locacoes em andamento, com as atrasadas (mesma lista EM_ANDAMENTO).</summary>
        public int EmAndamento { get; set; }

        /// <summary>Das locacoes em andamento, as que ja passaram da devolucao prevista (mesma lista ATRASADA).</summary>
        public int DasQuaisAtrasadas { get; set; }

        /// <summary>Locacoes finalizadas no periodo.</summary>
        public int Finalizadas { get; set; }

        /// <summary>Locacoes canceladas no periodo.</summary>
        public int Canceladas { get; set; }

        /// <summary>Total das locacoes do periodo: em andamento mais finalizadas mais canceladas.</summary>
        public int Total { get; set; }
    }
}
