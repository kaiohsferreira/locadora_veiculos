using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Repositories
{
    /// <summary>
    /// Seminovo a venda pelo id (P6-BE-02 e P6-FE-02). Arquivo parcial do VeiculoRepository: o detalhe publico, a simulacao e
    /// a proposta leem o veiculo por aqui. Reaproveita ConsultaCatalogo (VeiculoRepository.Catalogo.cs) sem filtros: o recorte
    /// publico e o mesmo e este arquivo nao tem bypass proprio do filtro de locadora.
    /// </summary>
    public partial class VeiculoRepository
    {
        /// <summary>
        /// Busca um veiculo do catalogo pelo id, sem rastreamento, com a categoria, a locadora e a capa (fotos ativas, primeira por
        /// ordem), como a pagina do catalogo. Nulo quando o veiculo nao esta a venda.
        /// </summary>
        public async Task<Veiculo?> FindAVendaByIdAsync(int idVeiculo)
        {
            try
            {
                Veiculo? veiculo = await ConsultaAVendaPorId(idVeiculo).FirstOrDefaultAsync();

                return veiculo;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroPropostaBuscarVeiculo, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Detalhe publico do seminovo com a galeria: mesmo recorte do catalogo, com a categoria, a locadora e as fotos ativas
        /// (ate ConstantsValues.MaximoFotosPorVeiculo, por ordem e id). Nulo quando o veiculo nao esta a venda.
        /// </summary>
        public async Task<Veiculo?> FindAVendaComGaleriaByIdAsync(int idVeiculo)
        {
            try
            {
                Veiculo? veiculo = await ConsultaAVendaComGaleria(idVeiculo).FirstOrDefaultAsync();

                return veiculo;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroPropostaBuscarVeiculo, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta da capa do seminovo pelo id (uma foto por veiculo): base de FindAVendaByIdAsync, usada pela simulacao e pela proposta.
        /// Publica para o teste de SQL; nao faz parte da interface.
        /// </summary>
        public IQueryable<Veiculo> ConsultaAVendaPorId(int idVeiculo)
        {
            try
            {
                IQueryable<Veiculo> consulta = ConsultaCatalogo(null, null, null, null, null, null)
                    .Where(x => x.IdVeiculo == idVeiculo)
                    .Include(x => x.Categoria)
                    .Include(x => x.Empresa)
                    .Include(x => x.Fotos.Where(foto => foto.DisabledAt == null).OrderBy(foto => foto.Ordem).ThenBy(foto => foto.IdVeiculoFoto).Take(ConstantsValues.QuantidadeFotoCapaPorVeiculo));

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroPropostaBuscarVeiculo, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta do detalhe do seminovo com a galeria: as fotos ativas por ordem e id, ate ConstantsValues.MaximoFotosPorVeiculo
        /// por veiculo. Publica para o teste de SQL; nao faz parte da interface.
        /// </summary>
        public IQueryable<Veiculo> ConsultaAVendaComGaleria(int idVeiculo)
        {
            try
            {
                IQueryable<Veiculo> consulta = ConsultaCatalogo(null, null, null, null, null, null)
                    .Where(x => x.IdVeiculo == idVeiculo)
                    .Include(x => x.Categoria)
                    .Include(x => x.Empresa)
                    .Include(x => x.Fotos.Where(foto => foto.DisabledAt == null).OrderBy(foto => foto.Ordem).ThenBy(foto => foto.IdVeiculoFoto).Take(ConstantsValues.MaximoFotosPorVeiculo));

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroPropostaBuscarVeiculo, GetType().ToString());
                throw;
            }
        }
    }
}
