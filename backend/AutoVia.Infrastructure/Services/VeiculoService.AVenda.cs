using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Vendas;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Detalhe publico do seminovo a venda (P6-FE-02). Arquivo parcial do VeiculoService: mesmo recorte e mesmo VO do
    /// catalogo de seminovos, com a capa (IFotoCapaVeiculoService.PreencherAsync) e a galeria (PreencherGaleriaAsync)
    /// preenchidas; a falha do armazenamento vira erroFotoCapa e erroFotos, sem derrubar a resposta.
    /// </summary>
    public partial class VeiculoService
    {
        public async Task<ReturnVeiculoAVendaVO> GetAVendaByIdAsync(int idVeiculo)
        {
            try
            {
                Veiculo? veiculo = await _veiculoRepository.FindAVendaComGaleriaByIdAsync(idVeiculo);

                if (veiculo == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroPropostaVeiculoNaoDisponivel);
                }

                ReturnVeiculoAVendaVO retorno = _mapper.Map<ReturnVeiculoAVendaVO>(veiculo);
                await _fotoCapaVeiculoService.PreencherAsync(new List<Veiculo?> { veiculo }, new List<ReturnVeiculoAVendaVO> { retorno });
                await _fotoCapaVeiculoService.PreencherGaleriaAsync(veiculo, retorno);

                return retorno;
            }
            catch (NotFoundException ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroPropostaBuscarVeiculo, GetType().ToString());
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroPropostaBuscarVeiculo, GetType().ToString());
                throw;
            }
        }
    }
}
