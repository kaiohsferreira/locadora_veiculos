using AutoVia.Communication.Enums;
using AutoVia.Core.RepositoriesInterface;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// IPlataformaAluguelRepository em memoria para os testes do servico. Guarda as linhas que o banco devolveria e as consultas
    /// recebidas, para o teste conferir o que o servico pediu (periodo aplicado, agora, locadora, paginacao). Nao filtra: o filtro
    /// e o SQL sao cobertos pelos testes de SQL e de PostgreSQL.
    /// </summary>
    public class FakePlataformaAluguelRepository : IPlataformaAluguelRepository
    {
        /// <summary>Linhas de reserva que a listagem devolve (sem filtro).</summary>
        public List<PlataformaReservaLinha> Reservas { get; } = new List<PlataformaReservaLinha>();

        /// <summary>Linhas de locacao que a listagem devolve (sem filtro).</summary>
        public List<PlataformaLocacaoLinha> Locacoes { get; } = new List<PlataformaLocacaoLinha>();

        /// <summary>Detalhes de reserva por id (ausente = nulo, 404 no servico).</summary>
        public Dictionary<int, PlataformaReservaDetalheLinha> DetalhesReservas { get; } = new Dictionary<int, PlataformaReservaDetalheLinha>();

        /// <summary>Detalhes de locacao por id (ausente = nulo, 404 no servico).</summary>
        public Dictionary<int, PlataformaLocacaoDetalheLinha> DetalhesLocacoes { get; } = new Dictionary<int, PlataformaLocacaoDetalheLinha>();

        /// <summary>Locacao originada por id da reserva (ausente = a reserva nao tem locacao).</summary>
        public Dictionary<int, PlataformaLocacaoOriginadaLinha> OriginadasPorReserva { get; } = new Dictionary<int, PlataformaLocacaoOriginadaLinha>();

        /// <summary>Consultas de reserva recebidas, na ordem (contagem e listagem).</summary>
        public List<PlataformaReservaConsulta> ConsultasReservas { get; } = new List<PlataformaReservaConsulta>();

        /// <summary>Consultas de locacao recebidas, na ordem (contagem e listagem).</summary>
        public List<PlataformaLocacaoConsulta> ConsultasLocacoes { get; } = new List<PlataformaLocacaoConsulta>();

        /// <summary>Quantas vezes a listagem de reservas foi chamada (zero quando o total e zero).</summary>
        public int ListagensReservas { get; private set; }

        /// <summary>Quantas vezes a listagem de locacoes foi chamada (zero quando o total e zero).</summary>
        public int ListagensLocacoes { get; private set; }

        public Task<int> ContarReservasAsync(PlataformaReservaConsulta consulta)
        {
            ConsultasReservas.Add(consulta);

            return Task.FromResult(Reservas.Count);
        }

        public Task<List<PlataformaReservaLinha>> ListarReservasAsync(PlataformaReservaConsulta consulta)
        {
            ConsultasReservas.Add(consulta);
            ListagensReservas++;

            return Task.FromResult(Reservas.ToList());
        }

        public Task<PlataformaReservaDetalheLinha?> ObterReservaAsync(int idReserva)
        {
            PlataformaReservaDetalheLinha? linha = DetalhesReservas.TryGetValue(idReserva, out PlataformaReservaDetalheLinha? achado) ? achado : null;

            return Task.FromResult(linha);
        }

        public Task<Dictionary<StatusReserva, int>> ContarReservasPorSituacaoAsync(PlataformaReservaConsulta consulta)
        {
            ConsultasReservas.Add(consulta);

            Dictionary<StatusReserva, int> contagem = new Dictionary<StatusReserva, int>();

            foreach (StatusReserva situacao in Enum.GetValues<StatusReserva>())
            {
                contagem[situacao] = Reservas.Count(x => x.Situacao == situacao);
            }

            return Task.FromResult(contagem);
        }

        /// <summary>Conta as locacoes da consulta: com situacao, EM_ANDAMENTO inclui as ATRASADA (como a consulta real); sem situacao, todas.</summary>
        public Task<int> ContarLocacoesAsync(PlataformaLocacaoConsulta consulta)
        {
            ConsultasLocacoes.Add(consulta);

            IEnumerable<PlataformaLocacaoLinha> filtradas = Locacoes;

            if (consulta.Situacao == StatusLocacao.EM_ANDAMENTO)
            {
                filtradas = filtradas.Where(x => x.Situacao == StatusLocacao.EM_ANDAMENTO || x.Situacao == StatusLocacao.ATRASADA);
            }
            else if (consulta.Situacao.HasValue)
            {
                filtradas = filtradas.Where(x => x.Situacao == consulta.Situacao.Value);
            }

            return Task.FromResult(filtradas.Count());
        }

        public Task<List<PlataformaLocacaoLinha>> ListarLocacoesAsync(PlataformaLocacaoConsulta consulta)
        {
            ConsultasLocacoes.Add(consulta);
            ListagensLocacoes++;

            return Task.FromResult(Locacoes.ToList());
        }

        public Task<PlataformaLocacaoDetalheLinha?> ObterLocacaoAsync(int idLocacao)
        {
            PlataformaLocacaoDetalheLinha? linha = DetalhesLocacoes.TryGetValue(idLocacao, out PlataformaLocacaoDetalheLinha? achado) ? achado : null;

            return Task.FromResult(linha);
        }

        public Task<PlataformaLocacaoOriginadaLinha?> ObterLocacaoDaReservaAsync(int idReserva)
        {
            PlataformaLocacaoOriginadaLinha? linha = OriginadasPorReserva.TryGetValue(idReserva, out PlataformaLocacaoOriginadaLinha? achado) ? achado : null;

            return Task.FromResult(linha);
        }
    }
}
