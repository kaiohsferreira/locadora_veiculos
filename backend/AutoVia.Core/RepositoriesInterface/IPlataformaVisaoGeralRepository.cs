using AutoVia.Communication.Enums;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Contagem de veiculos da visao geral da plataforma (so leitura, so quantidades). Os veiculos desativados e as locadoras
    /// desativadas ficam fora desta contagem.
    /// </summary>
    public interface IPlataformaVisaoGeralRepository
    {
        /// <summary>Quantos veiculos ha por situacao nas locadoras (sem a operadora e sem as desativadas por exclusao logica).</summary>
        Task<Dictionary<StatusVeiculo, int>> ContarVeiculosPorSituacaoAsync();
    }
}
