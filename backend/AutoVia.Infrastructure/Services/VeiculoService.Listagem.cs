using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Listagem de veiculos (P1-BE-03). Arquivo parcial do VeiculoService: normaliza a placa
    /// do filtro (vazia ou so espacos = sem filtro), conta e pagina com os mesmos filtros e
    /// devolve PaginaVO.
    /// </summary>
    public partial class VeiculoService
    {
        /// <summary>
        /// Lista os veiculos ativos, paginados e ordenados por placa, com filtros opcionais por categoria, status, placa e busca.
        /// </summary>
        public async Task<PaginaVO<ReturnVeiculoVO>> GetAllAsync(FiltroVeiculoVO filtro)
        {
            try
            {
                string placaNormalizada = StaticMethods.NormalizePlaca(filtro.Placa);
                string? placaBusca = placaNormalizada.Length > 0 ? placaNormalizada : null;
                string buscaAparada = (filtro.Busca ?? string.Empty).Trim();
                string? termoBusca = buscaAparada.Length > 0 ? buscaAparada : null;

                int total = await _veiculoRepository.CountAsync(filtro.IdCategoria, filtro.Status, placaBusca, termoBusca);
                List<Veiculo> veiculos = await _veiculoRepository.FindAllAsync(filtro.IdCategoria, filtro.Status, placaBusca, termoBusca, filtro.Deslocamento, filtro.TamanhoPagina);
                List<ReturnVeiculoVO> itens = _mapper.Map<List<ReturnVeiculoVO>>(veiculos);
                PreencherLocadoraDaVisao(veiculos, itens);
                await _fotoCapaVeiculoService.PreencherAsync(veiculos, itens);
                PaginaVO<ReturnVeiculoVO> pagina = new PaginaVO<ReturnVeiculoVO>(itens, total, filtro.Pagina, filtro.TamanhoPagina);

                return pagina;
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarVeiculos, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Na visao da equipe da plataforma, preenche o id da locadora de cada item. A lista do mapeamento tem os mesmos
        /// veiculos e na mesma ordem. Fora da visao nao faz nada: o campo sai omitido no JSON.
        /// </summary>
        private void PreencherLocadoraDaVisao(List<Veiculo> veiculos, List<ReturnVeiculoVO> itens)
        {
            if (!_contextoEmpresa.VisaoPlataforma)
            {
                return;
            }

            for (int indice = 0; indice < itens.Count; indice++)
            {
                itens[indice].IdLocadora = veiculos[indice].IdEmpresa;
            }
        }
    }
}
