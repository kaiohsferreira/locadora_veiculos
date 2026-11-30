using AutoVia.Communication.ViewObjects.Seguros;
using AutoVia.Communication.ViewObjects.Utils;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Sinistros da locadora do contexto: abertura com apólice vigente na data (P9-BE-02, RF-42) e acompanhamento com a
    /// linha do tempo (P9-BE-03, RF-43).
    /// </summary>
    public interface ISinistroService
    {
        Task<PaginaVO<ReturnSinistroVO>> GetAllAsync(FiltroSinistroVO filtro);

        /// <summary>Sinistro pelo id; NotFoundException se não existir.</summary>
        Task<ReturnSinistroVO> GetByIdAsync(int idSinistro);

        /// <summary>
        /// Abre o sinistro: veículo da locadora (404), data não futura (400), apólice do mesmo veículo e vigente na data
        /// (404/409), locação do mesmo veículo em curso na data (404/409). Grava o primeiro registro da linha do tempo e, com
        /// apólice, abre o sinistro na seguradora e guarda o protocolo.
        /// </summary>
        Task<ReturnSinistroVO> InsertAsync(SinistroVO sinistroVO);

        /// <summary>Muda o status pelos caminhos permitidos (409 fora deles) e registra autor, data e observação.</summary>
        Task<ReturnSinistroVO> AlterarStatusAsync(int idSinistro, AlteracaoStatusSinistroVO alteracaoVO);

        /// <summary>
        /// Atualiza o sinistro com a seguradora: sem protocolo, pede a abertura de novo; com protocolo, grava na linha do
        /// tempo as mudanças novas informadas por ela (origem SEGURADORA, com a data dela).
        /// </summary>
        Task<ReturnSinistroVO> SincronizarAsync(int idSinistro);

        /// <summary>Linha do tempo do sinistro; NotFoundException se o sinistro não existir.</summary>
        Task<List<ReturnSinistroHistoricoVO>> GetHistoricoAsync(int idSinistro);
    }
}
