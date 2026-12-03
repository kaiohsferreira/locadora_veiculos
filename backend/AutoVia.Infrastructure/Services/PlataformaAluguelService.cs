using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Regras;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Regras da consulta de alugueis da plataforma (reservas e locacoes de todas as locadoras, so leitura). Le o relogio uma vez
    /// por requisicao e usa esse mesmo agora na linha, no filtro de atrasadas e na contagem. Decide o periodo pela regra unica
    /// (RegrasPeriodoPlataforma) e devolve o periodo aplicado. Conta antes de listar e nao lista quando o total e zero. O detalhe
    /// inexistente, desativado ou da operadora responde 404 com a mensagem do registro. Todo acesso deixa um registro informativo
    /// so com identificadores e contagens.
    /// </summary>
    public class PlataformaAluguelService : IPlataformaAluguelService
    {
        private readonly IPlataformaAluguelRepository _repositorio;
        private readonly IMapper _mapper;
        private readonly ILogService _logService;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly IRelogio _relogio;

        public PlataformaAluguelService(
            IPlataformaAluguelRepository repositorio,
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

        /// <summary>Lista paginada de reservas: periodo aplicado, contagem antes da pagina, aviso de corte e registro informativo.</summary>
        public async Task<ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO>> ListarReservasAsync(FiltroPlataformaReservaVO filtro)
        {
            try
            {
                DateTime agora = _relogio.Agora;
                DateOnly hoje = DateOnly.FromDateTime(agora);
                bool emAberto = RegrasPeriodoPlataforma.EmAberto(filtro.Situacao);
                PeriodoPlataforma? periodo = RegrasPeriodoPlataforma.ResolverParaLista(filtro.De, filtro.Ate, emAberto, hoje);

                PlataformaReservaConsulta consulta = new PlataformaReservaConsulta
                {
                    IdLocadora = filtro.IdLocadora,
                    Situacao = filtro.Situacao,
                    De = periodo?.De,
                    Ate = periodo?.Ate,
                    Deslocamento = filtro.Deslocamento,
                    Quantidade = filtro.TamanhoPagina
                };

                int total = await _repositorio.ContarReservasAsync(consulta);
                List<ReturnPlataformaReservaLinhaVO> itens = new List<ReturnPlataformaReservaLinhaVO>();

                if (total > 0)
                {
                    List<PlataformaReservaLinha> linhas = await _repositorio.ListarReservasAsync(consulta);

                    foreach (PlataformaReservaLinha linha in linhas)
                    {
                        itens.Add(_mapper.Map<ReturnPlataformaReservaLinhaVO>(linha));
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
                        ConstantsMessage.LogPlataformaReservasListar,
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
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaReservas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Detalhe da reserva com a locacao originada e a situacao dela. Inexistente, desativada ou da operadora: 404 com a mesma mensagem.</summary>
        public async Task<ReturnPlataformaReservaDetalheVO> ObterReservaAsync(int idReserva)
        {
            try
            {
                DateTime agora = _relogio.Agora;
                PlataformaReservaDetalheLinha? linha = await _repositorio.ObterReservaAsync(idReserva);

                if (linha == null)
                {
                    PlataformaComprasPagina.RegistrarNaoEncontrada(_logService, _contextoEmpresa, ConstantsMessage.LogPlataformaReservaNaoEncontrada, idReserva, GetType().ToString());

                    throw new NotFoundException(ConstantsMessage.ErroReservaNaoEncontrada);
                }

                ReturnPlataformaReservaDetalheVO detalhe = _mapper.Map<ReturnPlataformaReservaDetalheVO>(linha);
                PlataformaLocacaoOriginadaLinha? originada = await _repositorio.ObterLocacaoDaReservaAsync(idReserva);

                if (originada != null)
                {
                    detalhe.IdLocacaoOriginada = originada.IdLocacao;
                    detalhe.SituacaoLocacaoOriginada = RegrasPlataformaAluguel.SituacaoExibida(originada.Situacao, originada.DataRetirada, originada.DataDevolucaoPrevista, agora);
                }

                _logService.WriteInfo(string.Format(ConstantsMessage.LogPlataformaReservaDetalhe, _contextoEmpresa.IdFuncionario, idReserva), GetType().ToString());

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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaReserva, GetType().ToString());
                throw;
            }
        }

        /// <summary>Lista paginada de locacoes: periodo aplicado, contagem antes da pagina, situacao ATRASADA calculada e registro informativo.</summary>
        public async Task<ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO>> ListarLocacoesAsync(FiltroPlataformaLocacaoVO filtro)
        {
            try
            {
                DateTime agora = _relogio.Agora;
                DateOnly hoje = DateOnly.FromDateTime(agora);
                bool emAberto = RegrasPeriodoPlataforma.EmAberto(filtro.Situacao);
                PeriodoPlataforma? periodo = RegrasPeriodoPlataforma.ResolverParaLista(filtro.De, filtro.Ate, emAberto, hoje);

                PlataformaLocacaoConsulta consulta = new PlataformaLocacaoConsulta
                {
                    IdLocadora = filtro.IdLocadora,
                    Situacao = filtro.Situacao,
                    De = periodo?.De,
                    Ate = periodo?.Ate,
                    Deslocamento = filtro.Deslocamento,
                    Quantidade = filtro.TamanhoPagina,
                    Agora = agora
                };

                int total = await _repositorio.ContarLocacoesAsync(consulta);
                List<ReturnPlataformaLocacaoLinhaVO> itens = new List<ReturnPlataformaLocacaoLinhaVO>();

                if (total > 0)
                {
                    List<PlataformaLocacaoLinha> linhas = await _repositorio.ListarLocacoesAsync(consulta);

                    foreach (PlataformaLocacaoLinha linha in linhas)
                    {
                        ReturnPlataformaLocacaoLinhaVO item = _mapper.Map<ReturnPlataformaLocacaoLinhaVO>(linha);

                        item.Situacao = RegrasPlataformaAluguel.SituacaoExibida(linha.Situacao, linha.DataRetirada, linha.DataDevolucaoPrevista, agora);
                        itens.Add(item);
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
                        ConstantsMessage.LogPlataformaLocacoesListar,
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
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaLocacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>Detalhe da locacao com a situacao ATRASADA calculada. Inexistente, desativada ou da operadora: 404 com a mesma mensagem.</summary>
        public async Task<ReturnPlataformaLocacaoDetalheVO> ObterLocacaoAsync(int idLocacao)
        {
            try
            {
                DateTime agora = _relogio.Agora;
                PlataformaLocacaoDetalheLinha? linha = await _repositorio.ObterLocacaoAsync(idLocacao);

                if (linha == null)
                {
                    PlataformaComprasPagina.RegistrarNaoEncontrada(_logService, _contextoEmpresa, ConstantsMessage.LogPlataformaLocacaoNaoEncontrada, idLocacao, GetType().ToString());

                    throw new NotFoundException(ConstantsMessage.ErroLocacaoNaoEncontrada);
                }

                ReturnPlataformaLocacaoDetalheVO detalhe = _mapper.Map<ReturnPlataformaLocacaoDetalheVO>(linha);

                detalhe.Situacao = RegrasPlataformaAluguel.SituacaoExibida(linha.Situacao, linha.DataRetirada, linha.DataDevolucaoPrevista, agora);

                _logService.WriteInfo(string.Format(ConstantsMessage.LogPlataformaLocacaoDetalhe, _contextoEmpresa.IdFuncionario, idLocacao), GetType().ToString());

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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocacao, GetType().ToString());
                throw;
            }
        }

    }
}
