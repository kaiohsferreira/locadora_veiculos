using AutoVia.Core.Entities.PgSql;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Core.RepositoriesInterface
{
    public interface IPainelOperacionalRepository
    {
        Task<List<Reserva>> FindReservasDoDiaAsync(DateTime inicioDoDia, DateTime inicioDoProximoDia);
        Task<List<Locacao>> FindLocacoesDoDiaAsync(DateTime inicioDoDia, DateTime inicioDoProximoDia);

        /// <summary>Locacoes finalizadas com devolucao efetiva em [inicioDoDia, inicioDoProximoDia), sem desativadas (lote 4, tela 15).</summary>
        Task<int> ContarDevolucoesConcluidasAsync(DateTime inicioDoDia, DateTime inicioDoProximoDia);

        /// <summary>Ids das locacoes informadas que NAO tem vistoria ENTRADA ativa (lote 4, tela 15). Lista vazia quando nao ha locacao.</summary>
        Task<List<int>> FindIdsLocacoesSemVistoriaEntradaAsync(IReadOnlyCollection<int> idsLocacoes);
    }
}
