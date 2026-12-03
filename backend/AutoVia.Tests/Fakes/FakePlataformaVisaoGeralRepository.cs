using AutoVia.Communication.Enums;
using AutoVia.Core.RepositoriesInterface;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// IPlataformaVisaoGeralRepository em memoria: a contagem de veiculos por situacao e preenchida pelo teste (so as situacoes
    /// com veiculo). Conta as chamadas para provar que a visao consulta uma vez.
    /// </summary>
    public class FakePlataformaVisaoGeralRepository : IPlataformaVisaoGeralRepository
    {
        /// <summary>Veiculos por situacao (as situacoes sem linha ficam de fora, como na consulta agrupada).</summary>
        public Dictionary<StatusVeiculo, int> Veiculos { get; } = new Dictionary<StatusVeiculo, int>();

        /// <summary>Quantas vezes a contagem de veiculos foi chamada.</summary>
        public int Chamadas { get; private set; }

        public Task<Dictionary<StatusVeiculo, int>> ContarVeiculosPorSituacaoAsync()
        {
            Chamadas++;

            return Task.FromResult(new Dictionary<StatusVeiculo, int>(Veiculos));
        }
    }
}
