using AutoVia.Communication.ViewObjects.Plataforma;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Visao geral da area da plataforma (so quantidades, so consulta): um agora unico por requisicao, o periodo pela regra unica
    /// e cada numero igual ao total da lista que ele abre.
    /// </summary>
    public interface IPlataformaVisaoGeralService
    {
        /// <summary>Consulta a visao geral com o periodo informado (ou os ultimos 30 dias) e devolve o bloco agora e o bloco do periodo.</summary>
        Task<ReturnPlataformaVisaoGeralVO> ConsultarAsync(FiltroPlataformaVisaoGeralVO filtro);
    }
}
