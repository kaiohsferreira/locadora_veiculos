using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Core.RepositoriesInterface
{
    public interface ICategoriaRepository
    {
        Task<List<Categoria>> FindAllAsync(int deslocamento, int quantidade);
        Task<int> CountAsync();
        Task<Categoria?> FindByIdAsync(int idCategoria);
        Task<bool> ExistsByNomeAsync(string nome, int? idCategoriaIgnorada);
        Task<Categoria> InsertAsync(Categoria categoria);
        Task<bool> UpdateAsync(Categoria categoria);

        // Area da plataforma (administrador da operadora): inclui as desativadas conforme a situacao pedida.
        Task<List<Categoria>> FindAllWithDisabledsAsync(SituacaoCategoriaFiltro situacao, int deslocamento, int quantidade);
        Task<int> CountWithDisabledsAsync(SituacaoCategoriaFiltro situacao);
        Task<Categoria?> FindByIdWithDisabledsAsync(int idCategoria);
        Task<List<string>> FindNomesAtivosAsync(int? idCategoriaIgnorada);
        Task<bool> DesativarAsync(int idCategoria);
        Task<bool> ReativarAsync(int idCategoria);

        // Contagem de veiculos ativos (DisabledAt nulo) de TODAS as locadoras; so numeros.
        Task<int> ContarVeiculosAtivosAsync(int idCategoria);
        Task<Dictionary<int, ContagemVeiculosAtivosCategoriaRegistro>> ContarVeiculosAtivosPorCategoriaAsync(List<int> idsCategorias);

        // Foto da categoria (uma por categoria): grava a chave nova so se a chave atual for a esperada (nulo = sem foto).
        // Devolve true somente quando alterou a linha da categoria ativa.
        Task<bool> AtualizarChaveFotoSeIgualAsync(int idCategoria, string? chaveEsperada, string? chaveNova);

        // Zeragem da foto removida: so o id e a chave removida (nao exige categoria ativa). Devolve true se alterou 1 linha.
        Task<bool> ZerarChaveFotoSeIgualWithDisabledsAsync(int idCategoria, string chaveRemovida);
    }

    /// <summary>Contagem de veiculos ativos de uma categoria e de locadoras distintas com veiculo ativo nela; so numeros.</summary>
    public sealed record ContagemVeiculosAtivosCategoriaRegistro(int IdCategoria, int TotalVeiculos, int TotalLocadoras);
}
