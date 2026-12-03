using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Communication.ViewObjects.Utils;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Regras da area da plataforma de locadoras: lista e detalhe (a operadora nunca aparece), e desativar ou reativar uma locadora,
    /// com a invalidacao das sessoes da equipe.
    /// </summary>
    public interface IPlataformaLocadoraService
    {
        /// <summary>Lista paginada das locadoras da plataforma, com a busca, a situacao e as contagens.</summary>
        Task<PaginaVO<ReturnPlataformaLocadoraVO>> ListarAsync(FiltroPlataformaLocadoraVO filtro);

        /// <summary>Detalhe de uma locadora com os numeros. Lanca NotFoundException para inexistente, desativada por exclusao logica ou operadora.</summary>
        Task<ReturnPlataformaLocadoraDetalheVO> ObterDetalheAsync(int idEmpresa);

        /// <summary>Desativa (ativo = false) ou reativa (ativo = true) a locadora. Lanca BusinessException para a operadora.</summary>
        Task AlterarSituacaoAsync(int idEmpresa, SituacaoLocadoraVO situacaoVO);

        /// <summary>Opcoes de locadora para o filtro das telas de alugueis e vendas, com o teto e o aviso de corte.</summary>
        Task<ReturnPlataformaLocadoraOpcoesVO> ListarOpcoesAsync();
    }
}
