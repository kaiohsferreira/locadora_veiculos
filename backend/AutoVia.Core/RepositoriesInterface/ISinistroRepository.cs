using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Acesso a dados do sinistro e da linha do tempo (P9-BE-02 e P9-BE-03). Todas as consultas passam pelo filtro "Empresa"
    /// (Sinistro e Locacao pelo Veiculo, SinistroHistorico pelo Sinistro): a locadora só vê os próprios.
    /// </summary>
    public interface ISinistroRepository
    {
        /// <summary>Página de sinistros ativos, do mais recente para o mais antigo, com veículo e apólice.</summary>
        Task<List<Sinistro>> FindAllAsync(int? idVeiculo, StatusSinistro? status, int deslocamento, int quantidade);

        /// <summary>Total para os mesmos filtros de FindAllAsync.</summary>
        Task<int> CountAsync(int? idVeiculo, StatusSinistro? status);

        /// <summary>Sinistro ativo pelo id, com veículo e apólice, sem rastreamento; null se não existir.</summary>
        Task<Sinistro?> FindByIdAsync(int idSinistro);

        /// <summary>Locação ativa pelo id (da locadora do contexto), sem rastreamento; null se não existir.</summary>
        Task<Locacao?> FindLocacaoAsync(int idLocacao);

        /// <summary>Grava o sinistro e o primeiro registro da linha do tempo na mesma transação. Devolve o sinistro com o id.</summary>
        Task<Sinistro> InsertComHistoricoAsync(Sinistro sinistro, SinistroHistorico abertura);

        /// <summary>Grava o protocolo devolvido pela seguradora. False se o sinistro não existir.</summary>
        Task<bool> UpdateProtocoloAsync(int idSinistro, string protocolo);

        /// <summary>
        /// Muda o status do sinistro, conferindo que ele ainda está em statusEsperado, e grava os registros da linha do
        /// tempo na mesma transação (RepeatableRead). Devolve false se o sinistro não existir ou se o status já mudou;
        /// lança BusinessException se outra mudança gravou ao mesmo tempo.
        /// </summary>
        Task<bool> UpdateStatusComHistoricoAsync(int idSinistro, StatusSinistro statusEsperado, StatusSinistro statusNovo, List<SinistroHistorico> registros);

        /// <summary>Linha do tempo do sinistro, da mais antiga para a mais nova, com o funcionário de cada registro.</summary>
        Task<List<SinistroHistorico>> FindHistoricoAsync(int idSinistro);
    }
}
