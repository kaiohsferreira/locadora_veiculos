using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// ISinistroRepository em memória, com as regras do SinistroRepository real: só ativos, filtros por veículo e status,
    /// ordem da mais recente para a mais antiga, gravação do sinistro com a abertura e mudança de status que confere o
    /// status esperado. Veículos e apólices semeados simulam o Include; funcionários semeados simulam o nome do autor.
    /// </summary>
    public class FakeSinistroRepository : ISinistroRepository
    {
        private readonly List<Sinistro> _sinistros = new List<Sinistro>();
        private readonly List<SinistroHistorico> _historico = new List<SinistroHistorico>();
        private readonly List<Locacao> _locacoes = new List<Locacao>();
        private readonly Dictionary<int, Veiculo> _veiculos = new Dictionary<int, Veiculo>();
        private readonly Dictionary<int, Seguro> _seguros = new Dictionary<int, Seguro>();
        private readonly Dictionary<int, Funcionario> _funcionarios = new Dictionary<int, Funcionario>();
        private int _proximoSinistro = 1;
        private int _proximoHistorico = 1;

        public IReadOnlyList<Sinistro> Sinistros => _sinistros;

        public IReadOnlyList<SinistroHistorico> Historico => _historico;

        /// <summary>Cada chamada de UpdateProtocoloAsync, na ordem em que chegou (id e protocolo), gravada ou não.</summary>
        public List<(int IdSinistro, string Protocolo)> ChamadasUpdateProtocolo { get; } = new List<(int IdSinistro, string Protocolo)>();

        /// <summary>Quando true, a próxima UpdateStatusComHistoricoAsync devolve false (simula outra mudança no meio).</summary>
        public bool SimularStatusMudouNoMeio { get; set; }

        public void AdicionarVeiculo(Veiculo veiculo) => _veiculos[veiculo.IdVeiculo] = veiculo;

        public void AdicionarSeguro(Seguro seguro) => _seguros[seguro.IdSeguro] = seguro;

        public void AdicionarFuncionario(Funcionario funcionario) => _funcionarios[funcionario.IdFuncionario] = funcionario;

        public void AdicionarLocacao(Locacao locacao) => _locacoes.Add(locacao);

        /// <summary>Semeia um sinistro já gravado (sem passar pelo serviço). Se o id for 0, gera um.</summary>
        public Sinistro Adicionar(Sinistro sinistro)
        {
            if (sinistro.IdSinistro == 0)
            {
                sinistro.IdSinistro = _proximoSinistro;
            }

            _proximoSinistro = Math.Max(_proximoSinistro, sinistro.IdSinistro + 1);
            _sinistros.Add(sinistro);

            return sinistro;
        }

        public Task<List<Sinistro>> FindAllAsync(int? idVeiculo, StatusSinistro? status, int deslocamento, int quantidade)
        {
            List<Sinistro> pagina = Filtrar(idVeiculo, status)
                .OrderByDescending(x => x.DataOcorrencia)
                .ThenByDescending(x => x.IdSinistro)
                .Skip(deslocamento)
                .Take(quantidade)
                .Select(Copiar)
                .ToList();

            return Task.FromResult(pagina);
        }

        public Task<int> CountAsync(int? idVeiculo, StatusSinistro? status)
        {
            return Task.FromResult(Filtrar(idVeiculo, status).Count());
        }

        public Task<Sinistro?> FindByIdAsync(int idSinistro)
        {
            Sinistro? sinistro = _sinistros.FirstOrDefault(x => x.IdSinistro == idSinistro && x.DisabledAt == null);

            return Task.FromResult(sinistro == null ? null : Copiar(sinistro));
        }

        public Task<Locacao?> FindLocacaoAsync(int idLocacao)
        {
            return Task.FromResult(_locacoes.FirstOrDefault(x => x.IdLocacao == idLocacao && x.DisabledAt == null));
        }

        // O fake guarda e devolve A MESMA instancia de proposito: e assim que o EF se comporta com a entidade rastreada
        // depois do insert. O teste Abrir_ComApolice_NaoLigaVeiculoNemApoliceNaEntidadeGravada depende disso.
        public Task<Sinistro> InsertComHistoricoAsync(Sinistro sinistro, SinistroHistorico abertura)
        {
            DateTime agora = DateTime.Now;

            sinistro.IdSinistro = _proximoSinistro++;
            sinistro.CreatedAt = agora;
            sinistro.UpdatedAt = agora;
            _sinistros.Add(sinistro);

            GravarRegistro(abertura, sinistro.IdSinistro);

            return Task.FromResult(sinistro);
        }

        public Task<bool> UpdateProtocoloAsync(int idSinistro, string protocolo)
        {
            ChamadasUpdateProtocolo.Add((idSinistro, protocolo));

            Sinistro? salvo = _sinistros.FirstOrDefault(x => x.IdSinistro == idSinistro && x.DisabledAt == null);

            if (salvo == null)
            {
                return Task.FromResult(false);
            }

            salvo.ProtocoloSeguradora = protocolo;

            return Task.FromResult(true);
        }

        public Task<bool> UpdateStatusComHistoricoAsync(int idSinistro, StatusSinistro statusEsperado, StatusSinistro statusNovo, List<SinistroHistorico> registros)
        {
            Sinistro? salvo = _sinistros.FirstOrDefault(x => x.IdSinistro == idSinistro && x.DisabledAt == null);

            if (SimularStatusMudouNoMeio || salvo == null || salvo.Status != statusEsperado)
            {
                SimularStatusMudouNoMeio = false;
                return Task.FromResult(false);
            }

            salvo.Status = statusNovo;

            foreach (SinistroHistorico registro in registros)
            {
                GravarRegistro(registro, idSinistro);
            }

            return Task.FromResult(true);
        }

        public Task<List<SinistroHistorico>> FindHistoricoAsync(int idSinistro)
        {
            List<SinistroHistorico> registros = _historico
                .Where(x => x.IdSinistro == idSinistro && x.DisabledAt == null)
                .OrderBy(x => x.DataAlteracao)
                .ThenBy(x => x.IdSinistroHistorico)
                .ToList();

            foreach (SinistroHistorico registro in registros)
            {
                registro.Funcionario = registro.IdFuncionario.HasValue && _funcionarios.TryGetValue(registro.IdFuncionario.Value, out Funcionario? funcionario)
                    ? funcionario
                    : null;
            }

            return Task.FromResult(registros);
        }

        private IEnumerable<Sinistro> Filtrar(int? idVeiculo, StatusSinistro? status)
        {
            return _sinistros.Where(x => x.DisabledAt == null
                && (!idVeiculo.HasValue || x.IdVeiculo == idVeiculo.Value)
                && (!status.HasValue || x.Status == status.Value));
        }

        /// <summary>
        /// Devolve uma CÓPIA do sinistro guardado, como o banco faz: instância nova, com veículo e apólice preenchidos
        /// (simula os Includes). Assim, o que o serviço liga na cópia não aparece no que o repositório guardou.
        /// </summary>
        private Sinistro Copiar(Sinistro guardado)
        {
            Sinistro copia = new Sinistro
            {
                IdSinistro = guardado.IdSinistro,
                IdVeiculo = guardado.IdVeiculo,
                IdSeguro = guardado.IdSeguro,
                IdLocacao = guardado.IdLocacao,
                DataOcorrencia = guardado.DataOcorrencia,
                Tipo = guardado.Tipo,
                Descricao = guardado.Descricao,
                ValorPrejuizo = guardado.ValorPrejuizo,
                Status = guardado.Status,
                ProtocoloSeguradora = guardado.ProtocoloSeguradora,
                CreatedAt = guardado.CreatedAt,
                UpdatedAt = guardado.UpdatedAt,
                DisabledAt = guardado.DisabledAt
            };

            if (_veiculos.TryGetValue(guardado.IdVeiculo, out Veiculo? veiculo))
            {
                copia.Veiculo = veiculo;
            }

            copia.Seguro = guardado.IdSeguro.HasValue && _seguros.TryGetValue(guardado.IdSeguro.Value, out Seguro? seguro) ? seguro : null;
            copia.Locacao = guardado.IdLocacao.HasValue ? _locacoes.FirstOrDefault(x => x.IdLocacao == guardado.IdLocacao.Value) : null;

            return copia;
        }

        private void GravarRegistro(SinistroHistorico registro, int idSinistro)
        {
            registro.IdSinistroHistorico = _proximoHistorico++;
            registro.IdSinistro = idSinistro;
            _historico.Add(registro);
        }
    }
}
