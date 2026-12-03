using AutoVia.Communication.Enums;
using AutoVia.Core.RepositoriesInterface;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// Repositorio de vendas e propostas em memoria para os testes do servico. Guarda as consultas recebidas e conta as listagens,
    /// para provar que o servico nao lista quando o total e zero. A contagem de propostas por situacao conta as linhas
    /// (todas as situacoes) e a contagem de vendas por estagio devolve vazio; a visao geral usa as duas.
    /// </summary>
    public class FakePlataformaVendaRepository : IPlataformaVendaRepository
    {
        public List<PlataformaVendaLinha> Vendas { get; } = new List<PlataformaVendaLinha>();

        public List<PlataformaPropostaLinha> Propostas { get; } = new List<PlataformaPropostaLinha>();

        public Dictionary<int, PlataformaVendaDetalheLinha> DetalhesVendas { get; } = new Dictionary<int, PlataformaVendaDetalheLinha>();

        public Dictionary<int, PlataformaPropostaDetalheLinha> DetalhesPropostas { get; } = new Dictionary<int, PlataformaPropostaDetalheLinha>();

        public List<PlataformaVendaConsulta> ConsultasVendas { get; } = new List<PlataformaVendaConsulta>();

        public List<PlataformaPropostaConsulta> ConsultasPropostas { get; } = new List<PlataformaPropostaConsulta>();

        public int ListagensVendas { get; private set; }

        public int ListagensPropostas { get; private set; }

        public Task<int> ContarVendasAsync(PlataformaVendaConsulta consulta)
        {
            ConsultasVendas.Add(consulta);

            return Task.FromResult(Vendas.Count);
        }

        public Task<List<PlataformaVendaLinha>> ListarVendasAsync(PlataformaVendaConsulta consulta)
        {
            ConsultasVendas.Add(consulta);
            ListagensVendas++;

            return Task.FromResult(Vendas.ToList());
        }

        public Task<PlataformaVendaDetalheLinha?> ObterVendaAsync(int idVenda)
        {
            PlataformaVendaDetalheLinha? linha = DetalhesVendas.TryGetValue(idVenda, out PlataformaVendaDetalheLinha? achada) ? achada : null;

            return Task.FromResult(linha);
        }

        public Task<Dictionary<StatusDocumentacaoVenda, int>> ContarVendasPorEstagioAsync(PlataformaVendaConsulta consulta)
        {
            ConsultasVendas.Add(consulta);

            return Task.FromResult(new Dictionary<StatusDocumentacaoVenda, int>());
        }

        public Task<int> ContarPropostasAsync(PlataformaPropostaConsulta consulta)
        {
            ConsultasPropostas.Add(consulta);

            return Task.FromResult(Propostas.Count);
        }

        public Task<List<PlataformaPropostaLinha>> ListarPropostasAsync(PlataformaPropostaConsulta consulta)
        {
            ConsultasPropostas.Add(consulta);
            ListagensPropostas++;

            return Task.FromResult(Propostas.ToList());
        }

        public Task<PlataformaPropostaDetalheLinha?> ObterPropostaAsync(int idProposta)
        {
            PlataformaPropostaDetalheLinha? linha = DetalhesPropostas.TryGetValue(idProposta, out PlataformaPropostaDetalheLinha? achada) ? achada : null;

            return Task.FromResult(linha);
        }

        public Task<Dictionary<StatusPropostaCompra, int>> ContarPropostasPorSituacaoAsync(PlataformaPropostaConsulta consulta)
        {
            ConsultasPropostas.Add(consulta);

            Dictionary<StatusPropostaCompra, int> contagem = new Dictionary<StatusPropostaCompra, int>();

            foreach (StatusPropostaCompra situacao in Enum.GetValues<StatusPropostaCompra>())
            {
                contagem[situacao] = Propostas.Count(x => x.Situacao == situacao);
            }

            return Task.FromResult(contagem);
        }
    }
}
