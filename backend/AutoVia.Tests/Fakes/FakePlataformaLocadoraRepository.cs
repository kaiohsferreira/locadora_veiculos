using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// IPlataformaLocadoraRepository em memoria: as locadoras e as contagens por locadora sao preenchidas pelo teste. Sequencia
    /// guarda a ordem das leituras de ids ("ids:N") e das gravacoes ("gravar:N"), para provar que os ids saem antes da gravacao.
    /// </summary>
    public class FakePlataformaLocadoraRepository : IPlataformaLocadoraRepository
    {
        /// <summary>Locadoras cadastradas (com a operadora, se houver).</summary>
        public List<Empresa> Empresas { get; } = new List<Empresa>();

        /// <summary>Veiculos ativos por locadora.</summary>
        public Dictionary<int, int> Veiculos { get; } = new Dictionary<int, int>();

        /// <summary>Funcionarios ativos por locadora.</summary>
        public Dictionary<int, int> FuncionariosAtivos { get; } = new Dictionary<int, int>();

        /// <summary>Funcionarios inativos por locadora.</summary>
        public Dictionary<int, int> FuncionariosInativos { get; } = new Dictionary<int, int>();

        /// <summary>Vinculos de cliente aprovados por locadora.</summary>
        public Dictionary<int, int> Vinculos { get; } = new Dictionary<int, int>();

        /// <summary>Locacoes em andamento por locadora.</summary>
        public Dictionary<int, int> Locacoes { get; } = new Dictionary<int, int>();

        /// <summary>Reservas em andamento por locadora.</summary>
        public Dictionary<int, int> Reservas { get; } = new Dictionary<int, int>();

        /// <summary>Ids dos funcionarios de cada locadora (uso interno, para invalidar a sessao).</summary>
        public Dictionary<int, List<int>> IdsFuncionarios { get; } = new Dictionary<int, List<int>>();

        /// <summary>Ordem das leituras de ids e das gravacoes.</summary>
        public List<string> Sequencia { get; } = new List<string>();

        public Task<int> CountAsync(string? textoBusca, string? digitosCnpj, SituacaoLocadoraFiltro situacao)
        {
            int total = Filtrar(textoBusca, digitosCnpj, situacao).Count();

            return Task.FromResult(total);
        }

        public Task<List<Empresa>> FindPaginaAsync(string? textoBusca, string? digitosCnpj, SituacaoLocadoraFiltro situacao, int deslocamento, int quantidade)
        {
            List<Empresa> pagina = Filtrar(textoBusca, digitosCnpj, situacao)
                .OrderBy(empresa => empresa.NomeFantasia)
                .ThenBy(empresa => empresa.IdEmpresa)
                .Skip(deslocamento)
                .Take(quantidade)
                .ToList();

            return Task.FromResult(pagina);
        }

        public Task<Empresa?> FindDetalheAsync(int idEmpresa)
        {
            Empresa? empresa = Empresas.FirstOrDefault(x => x.IdEmpresa == idEmpresa && x.Operadora == false && x.DisabledAt == null);

            return Task.FromResult(empresa);
        }

        public Task<Empresa?> FindParaSituacaoAsync(int idEmpresa)
        {
            Empresa? empresa = Empresas.FirstOrDefault(x => x.IdEmpresa == idEmpresa && x.DisabledAt == null);

            return Task.FromResult(empresa);
        }

        public Task<bool> SetAtivoAsync(int idEmpresa, bool ativo)
        {
            Sequencia.Add("gravar:" + idEmpresa);
            Empresa? empresa = Empresas.FirstOrDefault(x => x.IdEmpresa == idEmpresa && x.Operadora == false && x.DisabledAt == null);

            if (empresa == null)
            {
                return Task.FromResult(false);
            }

            empresa.Ativo = ativo;

            return Task.FromResult(true);
        }

        public Task<List<int>> ListarIdsFuncionariosAsync(int idEmpresa)
        {
            Sequencia.Add("ids:" + idEmpresa);
            List<int> ids = IdsFuncionarios.ContainsKey(idEmpresa) ? new List<int>(IdsFuncionarios[idEmpresa]) : new List<int>();

            return Task.FromResult(ids);
        }

        public Task<Dictionary<int, int>> ContarVeiculosAsync(List<int> idsEmpresas)
        {
            return Task.FromResult(Recortar(Veiculos, idsEmpresas));
        }

        public Task<Dictionary<int, (int Ativos, int Inativos)>> ContarFuncionariosAsync(List<int> idsEmpresas)
        {
            Dictionary<int, (int Ativos, int Inativos)> contagens = new Dictionary<int, (int Ativos, int Inativos)>();

            foreach (int id in idsEmpresas.Distinct())
            {
                if (FuncionariosAtivos.ContainsKey(id) || FuncionariosInativos.ContainsKey(id))
                {
                    int ativos = FuncionariosAtivos.ContainsKey(id) ? FuncionariosAtivos[id] : 0;
                    int inativos = FuncionariosInativos.ContainsKey(id) ? FuncionariosInativos[id] : 0;
                    contagens[id] = (ativos, inativos);
                }
            }

            return Task.FromResult(contagens);
        }

        public Task<Dictionary<int, int>> ContarVinculosAprovadosAsync(List<int> idsEmpresas)
        {
            return Task.FromResult(Recortar(Vinculos, idsEmpresas));
        }

        public Task<Dictionary<int, int>> ContarLocacoesAbertasAsync(List<int> idsEmpresas)
        {
            return Task.FromResult(Recortar(Locacoes, idsEmpresas));
        }

        public Task<Dictionary<int, int>> ContarReservasAbertasAsync(List<int> idsEmpresas)
        {
            return Task.FromResult(Recortar(Reservas, idsEmpresas));
        }

        public Task<List<PlataformaLocadoraOpcaoLinha>> ListarOpcoesAsync(int quantidade)
        {
            List<PlataformaLocadoraOpcaoLinha> linhas = Filtrar(null, null, SituacaoLocadoraFiltro.TODAS)
                .OrderBy(empresa => empresa.NomeFantasia)
                .ThenBy(empresa => empresa.IdEmpresa)
                .Take(quantidade)
                .Select(empresa => new PlataformaLocadoraOpcaoLinha
                {
                    IdLocadora = empresa.IdEmpresa,
                    NomeFantasia = empresa.NomeFantasia,
                    Cidade = empresa.Cidade,
                    Uf = empresa.Uf,
                    Ativo = empresa.Ativo
                })
                .ToList();

            return Task.FromResult(linhas);
        }

        /// <summary>Locadoras da lista: sem operadora e sem exclusao logica, com a busca e a situacao aplicadas.</summary>
        private IEnumerable<Empresa> Filtrar(string? textoBusca, string? digitosCnpj, SituacaoLocadoraFiltro situacao)
        {
            IEnumerable<Empresa> consulta = Empresas.Where(x => x.Operadora == false && x.DisabledAt == null);

            if (situacao == SituacaoLocadoraFiltro.ATIVAS)
            {
                consulta = consulta.Where(x => x.Ativo);
            }
            else if (situacao == SituacaoLocadoraFiltro.DESATIVADAS)
            {
                consulta = consulta.Where(x => x.Ativo == false);
            }

            if (!string.IsNullOrEmpty(textoBusca) || !string.IsNullOrEmpty(digitosCnpj))
            {
                consulta = consulta.Where(x => (!string.IsNullOrEmpty(textoBusca)
                        && (x.NomeFantasia.ToLowerInvariant().Contains(textoBusca!) || x.RazaoSocial.ToLowerInvariant().Contains(textoBusca!)))
                    || (!string.IsNullOrEmpty(digitosCnpj) && x.Cnpj.Contains(digitosCnpj!)));
            }

            return consulta;
        }

        /// <summary>Contagens das locadoras pedidas (locadora sem linha fica de fora, como na consulta agrupada).</summary>
        private static Dictionary<int, int> Recortar(Dictionary<int, int> contagens, List<int> idsEmpresas)
        {
            return contagens.Where(par => idsEmpresas.Contains(par.Key)).ToDictionary(par => par.Key, par => par.Value);
        }
    }
}
