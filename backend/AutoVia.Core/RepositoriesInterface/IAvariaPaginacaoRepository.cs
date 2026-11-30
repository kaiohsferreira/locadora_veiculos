using AutoVia.Core.Entities.PgSql;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>Leitura paginada das avarias, preservando o contrato de leitura legado.</summary>
    public interface IAvariaPaginacaoRepository
    {
        Task<Vistoria?> FindVistoriaAtivaAsync(int idVistoria, CancellationToken cancellationToken = default);
        Task<(List<Avaria> Itens, int Total)> FindPaginaAtivasByVistoriaAsync(int idVistoria, int deslocamento, int tamanhoPagina, CancellationToken cancellationToken = default);
    }
}