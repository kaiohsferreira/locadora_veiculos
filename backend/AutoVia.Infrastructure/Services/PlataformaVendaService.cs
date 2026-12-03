using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Regras;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.Regras;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Regras da consulta de vendas de seminovos e de propostas de compra da plataforma (so leitura). Le o relogio uma vez por
    /// requisicao e usa esse agora para o hoje do periodo. Venda nunca esta em aberto: sem datas, valem os ultimos 30 dias. Proposta
    /// so esta em aberto com a situacao ENVIADA (sem datas, sem limite). O detalhe inexistente, desativado ou da operadora responde
    /// 404 com a mensagem do registro. Todo acesso deixa um registro informativo so com identificadores, filtros fixos e contagens.
    /// </summary>
    public class PlataformaVendaService : IPlataformaVendaService
    {
        private readonly IPlataformaVendaRepository _repositorio;
        private readonly IMapper _mapper;
        private readonly ILogService _logService;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly IRelogio _relogio;

        public PlataformaVendaService(
            IPlataformaVendaRepository repositorio,
            IMapper mapper,
            ILogService logService,
            IContextoEmpresa contextoEmpresa,
            IRelogio relogio)
        {
            _repositorio = repositorio;
            _mapper = mapper;
            _logService = logService;
            _contextoEmpresa = contextoEmpresa;
            _relogio = relogio;
        }

        /// <summary>Lista paginada de vendas: periodo aplicado (sem datas, os ultimos 30 dias), contagem antes da pagina e registro informativo.</summary>
        public async Task<ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO>> ListarVendasAsync(FiltroPlataformaVendaVO filtro)
        {
            try
            {
                DateTime agora = _relogio.Agora;
                DateOnly hoje = DateOnly.FromDateTime(agora);
                PeriodoPlataforma? periodo = RegrasPeriodoPlataforma.ResolverParaLista(filtro.De, filtro.Ate, false, hoje);

                PlataformaVendaConsulta consulta = new PlataformaVendaConsulta
                {
                    IdLocadora = filtro.IdLocadora,
                    Estagio = filtro.Estagio,
                    Forma = filtro.Forma,
                    De = periodo?.De,
                    Ate = periodo?.Ate,
                    Deslocamento = filtro.Deslocamento,
                    Quantidade = filtro.TamanhoPagina
                };

                int total = await _repositorio.ContarVendasAsync(consulta);
                List<ReturnPlataformaVendaLinhaVO> itens = new List<ReturnPlataformaVendaLinhaVO>();

                if (total > 0)
                {
                    List<PlataformaVendaLinha> linhas = await _repositorio.ListarVendasAsync(consulta);

                    foreach (PlataformaVendaLinha linha in linhas)
                    {
                        itens.Add(_mapper.Map<ReturnPlataformaVendaLinhaVO>(linha));
                    }
                }

                List<string> filtrosAplicados = new List<string>();

                if (filtro.Estagio.HasValue)
                {
                    filtrosAplicados.Add(ConstantsValues.FiltroRegistroEstagio);
                }

                if (filtro.Forma.HasValue)
                {
                    filtrosAplicados.Add(ConstantsValues.FiltroRegistroForma);
                }

                if (filtro.De.HasValue && filtro.Ate.HasValue)
                {
                    filtrosAplicados.Add(ConstantsValues.FiltroRegistroPeriodo);
                }

                _logService.WriteInfo(
                    string.Format(
                        ConstantsMessage.LogPlataformaVendasListar,
                        _contextoEmpresa.IdFuncionario,
                        PlataformaComprasPagina.RotuloLocadora(filtro.IdLocadora),
                        PlataformaComprasPagina.DescreverFiltros(filtrosAplicados),
                        filtro.Pagina,
                        itens.Count,
                        total),
                    GetType().ToString());

                return PlataformaComprasPagina.CriarPagina(itens, total, filtro.Pagina, filtro.TamanhoPagina, periodo);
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
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaVendas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Detalhe da venda, com a placa, a cor e a situacao atual do veiculo. Inexistente, desativada ou da operadora: 404 com a mesma mensagem.</summary>
        public async Task<ReturnPlataformaVendaDetalheVO> ObterVendaAsync(int idVenda)
        {
            try
            {
                PlataformaVendaDetalheLinha? linha = await _repositorio.ObterVendaAsync(idVenda);

                if (linha == null)
                {
                    PlataformaComprasPagina.RegistrarNaoEncontrada(_logService, _contextoEmpresa, ConstantsMessage.LogPlataformaVendaNaoEncontrada, idVenda, GetType().ToString());

                    throw new NotFoundException(ConstantsMessage.ErroVendaNaoEncontrada);
                }

                ReturnPlataformaVendaDetalheVO detalhe = _mapper.Map<ReturnPlataformaVendaDetalheVO>(linha);

                _logService.WriteInfo(string.Format(ConstantsMessage.LogPlataformaVendaDetalhe, _contextoEmpresa.IdFuncionario, idVenda), GetType().ToString());

                return detalhe;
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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaVenda, GetType().ToString());
                throw;
            }
        }

        /// <summary>Lista paginada de propostas: periodo aplicado (ENVIADA sem datas sem limite; outra situacao sem datas, 30 dias), contagem antes da pagina e registro informativo.</summary>
        public async Task<ReturnPlataformaPaginaVO<ReturnPlataformaPropostaLinhaVO>> ListarPropostasAsync(FiltroPlataformaPropostaVO filtro)
        {
            try
            {
                DateTime agora = _relogio.Agora;
                DateOnly hoje = DateOnly.FromDateTime(agora);
                bool emAberto = RegrasPeriodoPlataforma.EmAberto(filtro.Situacao);
                PeriodoPlataforma? periodo = RegrasPeriodoPlataforma.ResolverParaLista(filtro.De, filtro.Ate, emAberto, hoje);

                PlataformaPropostaConsulta consulta = new PlataformaPropostaConsulta
                {
                    IdLocadora = filtro.IdLocadora,
                    Situacao = filtro.Situacao,
                    De = periodo?.De,
                    Ate = periodo?.Ate,
                    Deslocamento = filtro.Deslocamento,
                    Quantidade = filtro.TamanhoPagina
                };

                int total = await _repositorio.ContarPropostasAsync(consulta);
                List<ReturnPlataformaPropostaLinhaVO> itens = new List<ReturnPlataformaPropostaLinhaVO>();

                if (total > 0)
                {
                    List<PlataformaPropostaLinha> linhas = await _repositorio.ListarPropostasAsync(consulta);

                    foreach (PlataformaPropostaLinha linha in linhas)
                    {
                        itens.Add(_mapper.Map<ReturnPlataformaPropostaLinhaVO>(linha));
                    }
                }

                List<string> filtrosAplicados = new List<string>();

                if (filtro.Situacao.HasValue)
                {
                    filtrosAplicados.Add(ConstantsValues.FiltroRegistroSituacao);
                }

                if (filtro.De.HasValue && filtro.Ate.HasValue)
                {
                    filtrosAplicados.Add(ConstantsValues.FiltroRegistroPeriodo);
                }

                _logService.WriteInfo(
                    string.Format(
                        ConstantsMessage.LogPlataformaPropostasListar,
                        _contextoEmpresa.IdFuncionario,
                        PlataformaComprasPagina.RotuloLocadora(filtro.IdLocadora),
                        PlataformaComprasPagina.DescreverFiltros(filtrosAplicados),
                        filtro.Pagina,
                        itens.Count,
                        total),
                    GetType().ToString());

                return PlataformaComprasPagina.CriarPagina(itens, total, filtro.Pagina, filtro.TamanhoPagina, periodo);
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
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaPropostas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Detalhe da proposta, com a placa, a cor, a ultima parcela e a situacao atual do veiculo. Inexistente, desativada ou da operadora: 404 com a mesma mensagem.</summary>
        public async Task<ReturnPlataformaPropostaDetalheVO> ObterPropostaAsync(int idProposta)
        {
            try
            {
                PlataformaPropostaDetalheLinha? linha = await _repositorio.ObterPropostaAsync(idProposta);

                if (linha == null)
                {
                    PlataformaComprasPagina.RegistrarNaoEncontrada(_logService, _contextoEmpresa, ConstantsMessage.LogPlataformaPropostaNaoEncontrada, idProposta, GetType().ToString());

                    throw new NotFoundException(ConstantsMessage.ErroPropostaNaoEncontrada);
                }

                ReturnPlataformaPropostaDetalheVO detalhe = _mapper.Map<ReturnPlataformaPropostaDetalheVO>(linha);

                _logService.WriteInfo(string.Format(ConstantsMessage.LogPlataformaPropostaDetalhe, _contextoEmpresa.IdFuncionario, idProposta), GetType().ToString());

                return detalhe;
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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaProposta, GetType().ToString());
                throw;
            }
        }
    }
}
