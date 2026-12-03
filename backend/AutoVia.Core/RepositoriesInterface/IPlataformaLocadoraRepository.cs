using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Leituras e gravacao da situacao das locadoras para a area da plataforma. A operadora fica fora das listas e do detalhe;
    /// as contagens entre locadoras saem so como numero (e os ids de funcionario, de uso interno, para invalidar a sessao).
    /// </summary>
    public interface IPlataformaLocadoraRepository
    {
        /// <summary>Conta as locadoras da lista (sem a operadora e sem as desativadas por exclusao logica) que atendem a busca e a situacao.</summary>
        Task<int> CountAsync(string? textoBusca, string? digitosCnpj, SituacaoLocadoraFiltro situacao);

        /// <summary>Pagina da lista, ordenada por nome fantasia e depois por id.</summary>
        Task<List<Empresa>> FindPaginaAsync(string? textoBusca, string? digitosCnpj, SituacaoLocadoraFiltro situacao, int deslocamento, int quantidade);

        /// <summary>Locadora para o detalhe (nunca a operadora, nunca com exclusao logica). Nulo quando nao existe.</summary>
        Task<Empresa?> FindDetalheAsync(int idEmpresa);

        /// <summary>Locadora para a troca de situacao, com o campo Operadora lido do banco. Nulo quando nao existe ou tem exclusao logica.</summary>
        Task<Empresa?> FindParaSituacaoAsync(int idEmpresa);

        /// <summary>Grava Ativo e UpdatedAt por entidade rastreada. Devolve falso quando a locadora nao e uma locadora comum.</summary>
        Task<bool> SetAtivoAsync(int idEmpresa, bool ativo);

        /// <summary>Ids de todos os funcionarios (sem exclusao logica) da locadora. Uso interno: invalidar a sessao.</summary>
        Task<List<int>> ListarIdsFuncionariosAsync(int idEmpresa);

        /// <summary>Veiculos ativos por locadora, para os ids informados.</summary>
        Task<Dictionary<int, int>> ContarVeiculosAsync(List<int> idsEmpresas);

        /// <summary>Funcionarios ativos e inativos por locadora, numa so consulta agrupada por Ativo, para os ids informados.</summary>
        Task<Dictionary<int, (int Ativos, int Inativos)>> ContarFuncionariosAsync(List<int> idsEmpresas);

        /// <summary>Vinculos de cliente aprovados por locadora, para os ids informados.</summary>
        Task<Dictionary<int, int>> ContarVinculosAprovadosAsync(List<int> idsEmpresas);

        /// <summary>Locacoes em andamento (EM_ANDAMENTO ou ATRASADA) por locadora, para os ids informados.</summary>
        Task<Dictionary<int, int>> ContarLocacoesAbertasAsync(List<int> idsEmpresas);

        /// <summary>Reservas em andamento (ATIVA ou CONFIRMADA) por locadora, para os ids informados.</summary>
        Task<Dictionary<int, int>> ContarReservasAbertasAsync(List<int> idsEmpresas);

        /// <summary>Opcoes de locadora para o filtro (sem busca, todas as situacoes, sem a operadora), por nome fantasia e id, ate a quantidade pedida.</summary>
        Task<List<PlataformaLocadoraOpcaoLinha>> ListarOpcoesAsync(int quantidade);
    }
}
