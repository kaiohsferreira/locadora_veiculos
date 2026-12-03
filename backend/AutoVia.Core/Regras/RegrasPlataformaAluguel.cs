using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Core.Regras
{
    /// <summary>
    /// Regras de apresentacao dos alugueis da plataforma (consulta do administrador geral). Nao cria regra nova: a situacao
    /// ATRASADA vem de RegrasDevolucoesPendentes.EhAtrasada e as diarias de RegrasReserva.CalcularDiarias. Funcao pura: o
    /// agora entra por parametro (o servico le IRelogio.Agora uma vez por requisicao).
    /// </summary>
    public static class RegrasPlataformaAluguel
    {
        /// <summary>Situacao exibida da locacao: ATRASADA quando EhAtrasada vale (mesmo com EM_ANDAMENTO gravado); senao a gravada.</summary>
        public static StatusLocacao SituacaoExibida(StatusLocacao situacao, DateTime dataRetirada, DateTime dataDevolucaoPrevista, DateTime agora)
        {
            if (RegrasDevolucoesPendentes.EhAtrasada(situacao, dataRetirada, dataDevolucaoPrevista, agora))
            {
                return StatusLocacao.ATRASADA;
            }

            return situacao;
        }

        /// <summary>Diarias contratadas: diferenca entre a data de retirada e a de devolucao prevista (so os dias).</summary>
        public static int Diarias(DateTime dataRetirada, DateTime dataDevolucaoPrevista)
        {
            return RegrasReserva.CalcularDiarias(DateOnly.FromDateTime(dataRetirada), DateOnly.FromDateTime(dataDevolucaoPrevista));
        }
    }
}
