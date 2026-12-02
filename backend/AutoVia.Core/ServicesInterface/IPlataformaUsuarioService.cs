using AutoVia.Communication.ViewObjects.Equipe;
using AutoVia.Communication.ViewObjects.Plataforma;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Regras da area da plataforma para usuarios: busca de funcionarios (com teto de paginas) e de clientes (so com termo, teto de 20),
    /// e desativar ou reativar o acesso de um funcionario de locadora. A operadora e a equipe dela ficam fora do alcance. Toda leitura
    /// e toda acao deixam registro informativo sem o termo nem dado pessoal.
    /// </summary>
    public interface IPlataformaUsuarioService
    {
        /// <summary>Busca de funcionarios das locadoras. Termo invalido lanca ValidationException (400); sem termo, a lista e aberta.</summary>
        Task<ReturnBuscaPlataformaFuncionarioVO> BuscarFuncionariosAsync(BuscaPlataformaFuncionarioVO busca);

        /// <summary>Busca de clientes so por CPF completo ou e-mail completo: nome e qualquer outro termo lancam ValidationException (400, sem repetir o termo). Devolve no maximo 20.</summary>
        Task<ReturnBuscaPlataformaClienteVO> BuscarClientesAsync(BuscaPlataformaClienteVO busca);

        /// <summary>Desativa (ativo = false) ou reativa (ativo = true) o acesso do funcionario. Funcionario fora do alcance lanca NotFoundException.</summary>
        Task AlterarSituacaoFuncionarioAsync(int idFuncionario, SituacaoFuncionarioVO situacaoVO);
    }
}
