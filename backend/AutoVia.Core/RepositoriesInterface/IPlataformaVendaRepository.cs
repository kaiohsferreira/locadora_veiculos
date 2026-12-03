using AutoVia.Communication.Enums;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Consultas de vendas de seminovos e de propostas de compra de todas as locadoras para a area do administrador geral (so
    /// leitura). Cada metodo projeta no banco o tipo fechado da linha; nenhum devolve entidade, cliente, vendedor ou pagamento.
    /// </summary>
    public interface IPlataformaVendaRepository
    {
        /// <summary>Quantas vendas atendem a consulta (o total real, sem o corte de pagina).</summary>
        Task<int> ContarVendasAsync(PlataformaVendaConsulta consulta);

        /// <summary>Pagina das vendas, ordenada por data da venda decrescente e id decrescente.</summary>
        Task<List<PlataformaVendaLinha>> ListarVendasAsync(PlataformaVendaConsulta consulta);

        /// <summary>Detalhe de uma venda (nunca da operadora, nunca com exclusao logica). Nulo quando nao existe.</summary>
        Task<PlataformaVendaDetalheLinha?> ObterVendaAsync(int idVenda);

        /// <summary>Quantas vendas ha por estagio da documentacao, com a mesma consulta (o estagio da consulta nao entra no agrupamento).</summary>
        Task<Dictionary<StatusDocumentacaoVenda, int>> ContarVendasPorEstagioAsync(PlataformaVendaConsulta consulta);

        /// <summary>Quantas propostas atendem a consulta (o total real, sem o corte de pagina).</summary>
        Task<int> ContarPropostasAsync(PlataformaPropostaConsulta consulta);

        /// <summary>Pagina das propostas, ordenada por data de criacao decrescente e id decrescente.</summary>
        Task<List<PlataformaPropostaLinha>> ListarPropostasAsync(PlataformaPropostaConsulta consulta);

        /// <summary>Detalhe de uma proposta (nunca da operadora, nunca com exclusao logica). Nulo quando nao existe.</summary>
        Task<PlataformaPropostaDetalheLinha?> ObterPropostaAsync(int idProposta);

        /// <summary>Quantas propostas ha por situacao, com a mesma consulta (a situacao da consulta nao entra no agrupamento).</summary>
        Task<Dictionary<StatusPropostaCompra, int>> ContarPropostasPorSituacaoAsync(PlataformaPropostaConsulta consulta);
    }
}
