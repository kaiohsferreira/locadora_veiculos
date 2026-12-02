using AutoVia.Communication.Enums;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Leituras e gravacao de situacao de usuarios para a area da plataforma. Funcionarios de todas as locadoras, sem a operadora;
    /// clientes sem filtro de locadora. As consultas devolvem so as colunas da lista (sem senha, token, CNH nem contato).
    /// </summary>
    public interface IPlataformaUsuarioRepository
    {
        /// <summary>Conta os funcionarios (das locadoras, sem a operadora) que atendem ao termo e aos filtros.</summary>
        Task<int> ContarFuncionariosAsync(TipoBuscaPessoa tipo, string? valor, int? idLocadora, CargoFuncionario? cargo, bool? ativo);

        /// <summary>Pagina de funcionarios, ordenada por nome e depois por id.</summary>
        Task<List<FuncionarioGestaoLinha>> ListarFuncionariosAsync(TipoBuscaPessoa tipo, string? valor, int? idLocadora, CargoFuncionario? cargo, bool? ativo, int deslocamento, int quantidade);

        /// <summary>Funcionario de uma locadora (nunca da operadora, nunca com exclusao logica). Nulo quando nao existe.</summary>
        Task<FuncionarioGestaoLinha?> FindFuncionarioAsync(int idFuncionario);

        /// <summary>Conta os administradores ativos da locadora, sem o funcionario informado.</summary>
        Task<int> ContarAdministradoresAtivosDaLocadoraAsync(int idEmpresa, int idFuncionarioIgnorado);

        /// <summary>Grava Ativo e UpdatedAt do funcionario (entidade rastreada). Devolve falso quando nao e um funcionario de locadora.</summary>
        Task<bool> SetSituacaoFuncionarioAsync(int idFuncionario, bool ativo);

        /// <summary>Clientes que atendem ao termo, ordenados por nome e depois por id, limitados a quantidade informada.</summary>
        Task<List<ClienteGestaoLinha>> ListarClientesAsync(TipoBuscaPessoa tipo, string? valor, int quantidade);

        /// <summary>Vinculos de cliente (sem exclusao logica) agrupados por cliente e situacao, para os ids informados.</summary>
        Task<List<(int IdCliente, StatusCadastroCliente Status, int Total)>> ContarVinculosDosClientesAsync(List<int> idsClientes);
    }
}
