using AutoVia.Communication.Enums;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Consultas de reservas e locacoes de todas as locadoras para a area do administrador geral (so leitura). Cada metodo
    /// projeta no banco o tipo fechado da linha; nenhum devolve entidade, cliente, funcionario ou pagamento.
    /// </summary>
    public interface IPlataformaAluguelRepository
    {
        /// <summary>Quantas reservas atendem a consulta (o total real, sem o corte de pagina).</summary>
        Task<int> ContarReservasAsync(PlataformaReservaConsulta consulta);

        /// <summary>Pagina das reservas, ordenada por data da reserva decrescente e id decrescente.</summary>
        Task<List<PlataformaReservaLinha>> ListarReservasAsync(PlataformaReservaConsulta consulta);

        /// <summary>Detalhe de uma reserva (nunca da operadora, nunca com exclusao logica). Nulo quando nao existe.</summary>
        Task<PlataformaReservaDetalheLinha?> ObterReservaAsync(int idReserva);

        /// <summary>Quantas reservas ha por situacao, com a mesma consulta (a situacao da consulta nao entra no agrupamento).</summary>
        Task<Dictionary<StatusReserva, int>> ContarReservasPorSituacaoAsync(PlataformaReservaConsulta consulta);

        /// <summary>Quantas locacoes atendem a consulta (o total real, sem o corte de pagina).</summary>
        Task<int> ContarLocacoesAsync(PlataformaLocacaoConsulta consulta);

        /// <summary>Pagina das locacoes, ordenada por data de retirada decrescente e id decrescente.</summary>
        Task<List<PlataformaLocacaoLinha>> ListarLocacoesAsync(PlataformaLocacaoConsulta consulta);

        /// <summary>Detalhe de uma locacao (nunca da operadora, nunca com exclusao logica). Nulo quando nao existe.</summary>
        Task<PlataformaLocacaoDetalheLinha?> ObterLocacaoAsync(int idLocacao);

        /// <summary>Locacao originada da reserva: a de maior id entre as de exclusao logica nula. Nulo quando a reserva nao tem locacao.</summary>
        Task<PlataformaLocacaoOriginadaLinha?> ObterLocacaoDaReservaAsync(int idReserva);
    }
}
