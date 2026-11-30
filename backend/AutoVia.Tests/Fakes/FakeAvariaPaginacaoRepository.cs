using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;

namespace AutoVia.Tests.Fakes
{
    public sealed class FakeAvariaPaginacaoRepository : IAvariaPaginacaoRepository
    {
        public List<Vistoria> Vistorias { get; } = new List<Vistoria>();
        public List<Avaria> Avarias { get; } = new List<Avaria>();
        public int IdEmpresa { get; set; } = 1;
        public int ConsultaCount { get; private set; }
        public int PaginaCount { get; private set; }
        public CancellationToken UltimoToken { get; private set; }

        public Task<Vistoria?> FindVistoriaAtivaAsync(int idVistoria, CancellationToken cancellationToken = default)
        {
            ConsultaCount++;
            UltimoToken = cancellationToken;
            cancellationToken.ThrowIfCancellationRequested();
            Vistoria? vistoria = Vistorias.FirstOrDefault(x => x.IdVistoria == idVistoria && x.DisabledAt == null && IdEmpresa > 0 && x.Locacao.Veiculo.IdEmpresa == IdEmpresa);
            return Task.FromResult(vistoria);
        }

        public async Task<(List<Avaria> Itens, int Total)> FindPaginaAtivasByVistoriaAsync(int idVistoria, int deslocamento, int tamanhoPagina, CancellationToken cancellationToken = default)
        {
            PaginaCount++;
            Vistoria? vistoria = await FindVistoriaAtivaAsync(idVistoria, cancellationToken);
            List<Avaria> ativas = Avarias.Where(x => vistoria != null && x.IdVistoria == idVistoria && x.DisabledAt == null).OrderBy(x => x.IdAvaria).ToList();
            return (ativas.Skip(deslocamento).Take(tamanhoPagina).ToList(), ativas.Count);
        }
    }
}