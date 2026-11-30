using AutoVia.Core.Entities.PgSql;

namespace AutoVia.Core.RepositoriesInterface;

public interface IMultasLocacaoRepository
{
    Task<Locacao?> BuscarLocacaoAsync(int idLocacao);
    Task<T> ComLocacaoBloqueadaAsync<T>(int idLocacao, int idVeiculo, Func<Task<T>> operacao);
    Task<List<CobrancaExtra>> ListarTodasAsync(int idLocacao);
    Task<List<CobrancaExtra>> ListarPaginaAsync(int idLocacao, int deslocamento, int tamanho);
    Task<int> ContarAsync(int idLocacao);
    Task InserirLoteAsync(IReadOnlyList<CobrancaExtra> cobrancas);
}
