using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.Regras;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Regras da visao geral da plataforma (so quantidades, so consulta). Le o relogio UMA vez por requisicao e passa esse mesmo
    /// agora para as contagens de locacoes (atrasadas). Cada numero sai dos mesmos metodos de contagem que as listas usam, com o
    /// mesmo filtro; nenhum predicado novo. O periodo vem da regra unica (RegrasPeriodoPlataforma.ResolverParaVisao). Deixa um
    /// registro informativo so com operador, datas e totais.
    /// </summary>
    public class PlataformaVisaoGeralService : IPlataformaVisaoGeralService
    {
        private readonly IPlataformaVisaoGeralRepository _visaoRepositorio;
        private readonly IPlataformaLocadoraRepository _locadoraRepositorio;
        private readonly IPlataformaAluguelRepository _aluguelRepositorio;
        private readonly IPlataformaVendaRepository _vendaRepositorio;
        private readonly ILogService _logService;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly IRelogio _relogio;

        public PlataformaVisaoGeralService(
            IPlataformaVisaoGeralRepository visaoRepositorio,
            IPlataformaLocadoraRepository locadoraRepositorio,
            IPlataformaAluguelRepository aluguelRepositorio,
            IPlataformaVendaRepository vendaRepositorio,
            ILogService logService,
            IContextoEmpresa contextoEmpresa,
            IRelogio relogio)
        {
            _visaoRepositorio = visaoRepositorio;
            _locadoraRepositorio = locadoraRepositorio;
            _aluguelRepositorio = aluguelRepositorio;
            _vendaRepositorio = vendaRepositorio;
            _logService = logService;
            _contextoEmpresa = contextoEmpresa;
            _relogio = relogio;
        }

        /// <summary>Monta a visao: bloco agora (sem datas) e bloco do periodo (com de e ate aplicados), todos com zeros completos.</summary>
        public async Task<ReturnPlataformaVisaoGeralVO> ConsultarAsync(FiltroPlataformaVisaoGeralVO filtro)
        {
            try
            {
                DateTime agora = _relogio.Agora;
                DateOnly hoje = DateOnly.FromDateTime(agora);
                PeriodoPlataforma periodo = RegrasPeriodoPlataforma.ResolverParaVisao(filtro.De, filtro.Ate, hoje);

                ReturnPlataformaVisaoAgoraVO agoraVO = await MontarAgoraAsync(agora);
                ReturnPlataformaVisaoPeriodoVO periodoVO = await MontarPeriodoAsync(periodo, agora);

                ReturnPlataformaVisaoGeralVO visao = new ReturnPlataformaVisaoGeralVO
                {
                    De = periodo.De,
                    Ate = periodo.Ate,
                    DeStr = StaticMethods.FormateDateToPTBR(periodo.De),
                    AteStr = StaticMethods.FormateDateToPTBR(periodo.Ate),
                    Agora = agoraVO,
                    NoPeriodo = periodoVO
                };

                _logService.WriteInfo(
                    string.Format(
                        ConstantsMessage.LogPlataformaVisaoGeralConsultar,
                        _contextoEmpresa.IdFuncionario,
                        visao.DeStr,
                        visao.AteStr,
                        periodoVO.ReservasTotal,
                        periodoVO.Locacoes.Total,
                        periodoVO.VendasTotal,
                        periodoVO.PropostasTotal),
                    GetType().ToString());

                return visao;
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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaVisaoGeral, GetType().ToString());
                throw;
            }
        }

        /// <summary>Bloco agora: locadoras, veiculos, reservas ativas e confirmadas, locacoes em andamento e atrasadas, propostas enviadas. Sem datas.</summary>
        private async Task<ReturnPlataformaVisaoAgoraVO> MontarAgoraAsync(DateTime agora)
        {
            int locadorasAtivas = await _locadoraRepositorio.CountAsync(null, null, SituacaoLocadoraFiltro.ATIVAS);
            int locadorasDesativadas = await _locadoraRepositorio.CountAsync(null, null, SituacaoLocadoraFiltro.DESATIVADAS);
            Dictionary<StatusVeiculo, int> veiculos = await _visaoRepositorio.ContarVeiculosPorSituacaoAsync();

            Dictionary<StatusReserva, int> reservas = await _aluguelRepositorio.ContarReservasPorSituacaoAsync(new PlataformaReservaConsulta());
            int locacoesEmAndamento = await _aluguelRepositorio.ContarLocacoesAsync(new PlataformaLocacaoConsulta { Situacao = StatusLocacao.EM_ANDAMENTO, Agora = agora });
            int locacoesAtrasadas = await _aluguelRepositorio.ContarLocacoesAsync(new PlataformaLocacaoConsulta { Situacao = StatusLocacao.ATRASADA, Agora = agora });
            Dictionary<StatusPropostaCompra, int> propostas = await _vendaRepositorio.ContarPropostasPorSituacaoAsync(new PlataformaPropostaConsulta());

            int reservasAtivas = ValorOuZero(reservas, StatusReserva.ATIVA);
            int reservasConfirmadas = ValorOuZero(reservas, StatusReserva.CONFIRMADA);

            ReturnPlataformaVisaoAgoraVO agoraVO = new ReturnPlataformaVisaoAgoraVO
            {
                LocadorasAtivas = locadorasAtivas,
                LocadorasDesativadas = locadorasDesativadas,
                Veiculos = MontarContagens(veiculos),
                ReservasAtivas = reservasAtivas,
                ReservasConfirmadas = reservasConfirmadas,
                ReservasEmAndamento = reservasAtivas + reservasConfirmadas,
                LocacoesEmAndamento = locacoesEmAndamento,
                LocacoesAtrasadas = locacoesAtrasadas,
                PropostasAguardando = ValorOuZero(propostas, StatusPropostaCompra.ENVIADA)
            };

            return agoraVO;
        }

        /// <summary>Bloco do periodo: reservas por situacao, locacoes (quatro contagens com o mesmo predicado da lista), vendas por estagio e propostas por situacao.</summary>
        private async Task<ReturnPlataformaVisaoPeriodoVO> MontarPeriodoAsync(PeriodoPlataforma periodo, DateTime agora)
        {
            Dictionary<StatusReserva, int> reservas = await _aluguelRepositorio.ContarReservasPorSituacaoAsync(new PlataformaReservaConsulta { De = periodo.De, Ate = periodo.Ate });

            ReturnPlataformaVisaoLocacoesVO locacoes = new ReturnPlataformaVisaoLocacoesVO
            {
                EmAndamento = await ContarLocacoesNoPeriodoAsync(periodo, agora, StatusLocacao.EM_ANDAMENTO),
                DasQuaisAtrasadas = await ContarLocacoesNoPeriodoAsync(periodo, agora, StatusLocacao.ATRASADA),
                Finalizadas = await ContarLocacoesNoPeriodoAsync(periodo, agora, StatusLocacao.FINALIZADA),
                Canceladas = await ContarLocacoesNoPeriodoAsync(periodo, agora, StatusLocacao.CANCELADA)
            };
            locacoes.Total = locacoes.EmAndamento + locacoes.Finalizadas + locacoes.Canceladas;

            Dictionary<StatusDocumentacaoVenda, int> vendas = await _vendaRepositorio.ContarVendasPorEstagioAsync(new PlataformaVendaConsulta { De = periodo.De, Ate = periodo.Ate });
            Dictionary<StatusPropostaCompra, int> propostas = await _vendaRepositorio.ContarPropostasPorSituacaoAsync(new PlataformaPropostaConsulta { De = periodo.De, Ate = periodo.Ate });

            List<ReturnPlataformaContagemVO<StatusReserva>> reservasLista = MontarContagens(reservas);
            List<ReturnPlataformaContagemVO<StatusDocumentacaoVenda>> vendasLista = MontarContagens(vendas);
            List<ReturnPlataformaContagemVO<StatusPropostaCompra>> propostasLista = MontarContagens(propostas);

            ReturnPlataformaVisaoPeriodoVO periodoVO = new ReturnPlataformaVisaoPeriodoVO
            {
                Reservas = reservasLista,
                ReservasTotal = SomarContagens(reservasLista),
                Locacoes = locacoes,
                Vendas = vendasLista,
                VendasTotal = SomarContagens(vendasLista),
                Propostas = propostasLista,
                PropostasTotal = SomarContagens(propostasLista)
            };

            return periodoVO;
        }

        /// <summary>Uma contagem de locacoes no periodo, com a situacao pedida (a mesma consulta da lista, com o mesmo agora).</summary>
        private async Task<int> ContarLocacoesNoPeriodoAsync(PeriodoPlataforma periodo, DateTime agora, StatusLocacao situacao)
        {
            int quantidade = await _aluguelRepositorio.ContarLocacoesAsync(new PlataformaLocacaoConsulta
            {
                De = periodo.De,
                Ate = periodo.Ate,
                Situacao = situacao,
                Agora = agora
            });

            return quantidade;
        }

        /// <summary>Lista completa, na ordem do enum, com zero nas situacoes que nao aparecem na contagem.</summary>
        private static List<ReturnPlataformaContagemVO<T>> MontarContagens<T>(Dictionary<T, int> contagens) where T : struct, Enum
        {
            List<ReturnPlataformaContagemVO<T>> lista = new List<ReturnPlataformaContagemVO<T>>();

            foreach (T situacao in Enum.GetValues<T>())
            {
                lista.Add(new ReturnPlataformaContagemVO<T>
                {
                    Situacao = situacao,
                    Quantidade = ValorOuZero(contagens, situacao)
                });
            }

            return lista;
        }

        /// <summary>Soma das quantidades de uma lista de contagens (o total do bloco).</summary>
        private static int SomarContagens<T>(List<ReturnPlataformaContagemVO<T>> lista)
        {
            int total = 0;

            foreach (ReturnPlataformaContagemVO<T> contagem in lista)
            {
                total += contagem.Quantidade;
            }

            return total;
        }

        /// <summary>Valor da contagem da situacao, ou zero quando a situacao nao tem linha.</summary>
        private static int ValorOuZero<T>(Dictionary<T, int> contagens, T situacao) where T : struct, Enum
        {
            int valor;

            if (contagens.TryGetValue(situacao, out valor))
            {
                return valor;
            }

            return 0;
        }
    }
}
