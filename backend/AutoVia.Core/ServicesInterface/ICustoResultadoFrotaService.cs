using AutoVia.Communication.ViewObjects.CustoResultadoFrota;
using AutoVia.Communication.ViewObjects.PainelFinanceiro;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Custo de manutencao e resultado da frota da locadora do funcionario (tela 10, lote 4 de 30/11/2026): custo por tipo,
    /// faturamento e composicao (so para quem ve valores), variacao contra o periodo anterior, frota parada e tempo medio.
    /// </summary>
    public interface ICustoResultadoFrotaService
    {
        /// <summary>Monta o resultado do periodo de/ate (ou o periodo padrao, do dia 1 ate hoje, quando nao ha datas).</summary>
        Task<ReturnCustoResultadoFrotaVO> ObterCustoResultadoAsync(FiltroPainelFinanceiroVO filtro);
    }
}
