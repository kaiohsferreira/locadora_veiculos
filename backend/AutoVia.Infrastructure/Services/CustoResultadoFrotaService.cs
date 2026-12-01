using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.CustoResultadoFrota;
using AutoVia.Communication.ViewObjects.PainelFinanceiro;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Monta a tela 10 (lote 4 de 30/11/2026). Valores em reais (faturamento, variacao, composicao, ticket e percentual de custo)
    /// so quando IContextoEmpresa.PodeVerValores e verdadeiro; sem permissao o repositorio financeiro nao e consultado. Custo,
    /// frota, ordens abertas e tempo medio saem para todos os cargos da rota. Hoje vem de IRelogio. Os *Str sao formatados aqui
    /// com StaticMethods (os VOs de retorno nao nascem de entidade).
    /// </summary>
    public class CustoResultadoFrotaService : ICustoResultadoFrotaService
    {
        private readonly IResultadoFrotaRepository _resultadoFrotaRepository;
        private readonly IPainelFinanceiroRepository _painelFinanceiroRepository;
        private readonly IPainelRepository _painelRepository;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly IRelogio _relogio;
        private readonly ILogService _logService;

        public CustoResultadoFrotaService(
            IResultadoFrotaRepository resultadoFrotaRepository,
            IPainelFinanceiroRepository painelFinanceiroRepository,
            IPainelRepository painelRepository,
            IContextoEmpresa contextoEmpresa,
            IRelogio relogio,
            ILogService logService)
        {
            _resultadoFrotaRepository = resultadoFrotaRepository;
            _painelFinanceiroRepository = painelFinanceiroRepository;
            _painelRepository = painelRepository;
            _contextoEmpresa = contextoEmpresa;
            _relogio = relogio;
            _logService = logService;
        }

        /// <summary>
        /// Periodo (informado ou padrao) e periodo anterior de mesma duracao; custo por tipo, ordens encerradas e abertas, frota e
        /// tempo medio; e, so com permissao, o recebido por origem nos dois periodos e a duracao media das locacoes recebidas no
        /// periodo atual. Falha de consulta vira 500 (detalhe so no log).
        /// </summary>
        public async Task<ReturnCustoResultadoFrotaVO> ObterCustoResultadoAsync(FiltroPainelFinanceiroVO filtro)
        {
            try
            {
                bool valoresVisiveis = _contextoEmpresa.PodeVerValores;
                DateOnly hoje = DateOnly.FromDateTime(_relogio.Agora);
                (DateOnly De, DateOnly Ate) periodo = RegrasCustoResultadoFrota.ResolverPeriodo(filtro.De, filtro.Ate, hoje);
                (DateOnly De, DateOnly Ate) anterior = RegrasCustoResultadoFrota.PeriodoAnterior(periodo.De, periodo.Ate);

                List<CustoManutencaoTipoRegistro> custos = await _resultadoFrotaRepository.SomarCustoEncerradasPorTipoAsync(periodo.De, periodo.Ate);
                decimal custoPreventiva = RegrasCustoResultadoFrota.SomarCustoDoTipo(custos, TipoManutencao.PREVENTIVA);
                decimal custoCorretiva = RegrasCustoResultadoFrota.SomarCustoDoTipo(custos, TipoManutencao.CORRETIVA);
                decimal custoTotal = custoPreventiva + custoCorretiva;

                List<PeriodoOrdemRegistro> ordens = await _resultadoFrotaRepository.ListarPeriodosOrdensEncerradasAsync(periodo.De, periodo.Ate);
                List<(DateOnly Entrada, DateOnly Saida)> periodosDasOrdens = ordens.Select(x => (x.DataEntrada, x.DataSaida)).ToList();
                decimal? tempoMedio = RegrasCustoResultadoFrota.TempoMedioEmDias(periodosDasOrdens);

                List<OrdensAbertasTipoRegistro> abertas = await _resultadoFrotaRepository.ContarOrdensAbertasPorTipoAsync();

                List<FrotaSituacaoContagem> contagens = await _painelRepository.ContarVeiculosPorSituacaoAsync();
                int veiculosEmManutencao = contagens.Where(x => x.Situacao == StatusVeiculo.MANUTENCAO).Sum(x => x.Quantidade);
                int totalVeiculosEmOperacao = contagens.Where(x => RegrasOcupacaoFrota.EmOperacao(x.Situacao)).Sum(x => x.Quantidade);
                decimal percentualFrotaEmManutencao = RegrasCustoResultadoFrota.PercentualSobre(veiculosEmManutencao, totalVeiculosEmOperacao) ?? 0m;

                decimal? faturamento = null;
                decimal? faturamentoAnterior = null;
                decimal? variacao = null;
                decimal? faturamentoLocacoes = null;
                decimal? faturamentoSeminovos = null;
                decimal? percentualLocacoes = null;
                decimal? percentualSeminovos = null;
                decimal? ticketMedio = null;
                int? quantidadeLocacoes = null;
                decimal? percentualCusto = null;
                decimal? duracaoMediaDiarias = null;

                if (valoresVisiveis)
                {
                    RecebidoPorOrigemRegistro atual = await _painelFinanceiroRepository.ObterRecebidoPorOrigemAsync(periodo.De, periodo.Ate);
                    RecebidoPorOrigemRegistro recebidoAnterior = await _painelFinanceiroRepository.ObterRecebidoPorOrigemAsync(anterior.De, anterior.Ate);

                    faturamentoLocacoes = atual.ValorLocacoes;
                    faturamentoSeminovos = atual.ValorSeminovos;
                    faturamento = atual.ValorLocacoes + atual.ValorSeminovos;
                    faturamentoAnterior = recebidoAnterior.ValorLocacoes + recebidoAnterior.ValorSeminovos;
                    variacao = RegrasCustoResultadoFrota.CalcularVariacaoPercentual(faturamento.Value, faturamentoAnterior.Value);
                    percentualLocacoes = RegrasCustoResultadoFrota.PercentualSobre(atual.ValorLocacoes, faturamento.Value);
                    percentualSeminovos = RegrasCustoResultadoFrota.PercentualComplementar(percentualLocacoes);
                    quantidadeLocacoes = atual.QuantidadeLocacoesDistintas;

                    if (atual.QuantidadeLocacoesDistintas > 0)
                    {
                        ticketMedio = RegrasPainelFinanceiro.CalcularTicketMedio(atual.ValorLocacoes, atual.QuantidadeLocacoesDistintas);
                    }

                    percentualCusto = RegrasCustoResultadoFrota.PercentualSobre(custoTotal, faturamento.Value);

                    List<PeriodoLocacaoRegistro> periodosLocacoes = await _painelFinanceiroRepository.ListarPeriodosLocacoesRecebidasAsync(periodo.De, periodo.Ate);
                    List<int> diariasPorLocacao = periodosLocacoes.Select(x => RegrasDevolucao.CalcularDiarias(x.DataRetirada, x.DataDevolucaoPrevista)).ToList();
                    duracaoMediaDiarias = RegrasCustoResultadoFrota.DuracaoMediaEmDiarias(diariasPorLocacao);
                }

                ReturnCustoResultadoFrotaVO retorno = new ReturnCustoResultadoFrotaVO
                {
                    De = periodo.De,
                    Ate = periodo.Ate,
                    DeStr = StaticMethods.FormateDateToPTBR(periodo.De),
                    AteStr = StaticMethods.FormateDateToPTBR(periodo.Ate),
                    DiasPeriodo = RegrasCustoResultadoFrota.DiasDoPeriodo(periodo.De, periodo.Ate),
                    DeAnterior = anterior.De,
                    AteAnterior = anterior.Ate,
                    DeAnteriorStr = StaticMethods.FormateDateToPTBR(anterior.De),
                    AteAnteriorStr = StaticMethods.FormateDateToPTBR(anterior.Ate),
                    ValoresVisiveis = valoresVisiveis,
                    Faturamento = faturamento,
                    FaturamentoStr = StaticMethods.FormateToMonetary(faturamento),
                    FaturamentoAnterior = faturamentoAnterior,
                    FaturamentoAnteriorStr = StaticMethods.FormateToMonetary(faturamentoAnterior),
                    VariacaoFaturamentoPercentual = variacao,
                    FaturamentoLocacoes = faturamentoLocacoes,
                    FaturamentoLocacoesStr = StaticMethods.FormateToMonetary(faturamentoLocacoes),
                    FaturamentoSeminovos = faturamentoSeminovos,
                    FaturamentoSeminovosStr = StaticMethods.FormateToMonetary(faturamentoSeminovos),
                    PercentualLocacoes = percentualLocacoes,
                    PercentualSeminovos = percentualSeminovos,
                    TicketMedioLocacao = ticketMedio,
                    TicketMedioLocacaoStr = StaticMethods.FormateToMonetary(ticketMedio),
                    QuantidadeLocacoesFaturadas = quantidadeLocacoes,
                    DuracaoMediaDiarias = duracaoMediaDiarias,
                    DuracaoMediaDiariasStr = RegrasCustoResultadoFrota.FormatarDuracaoMedia(duracaoMediaDiarias),
                    CustoTotal = custoTotal,
                    CustoTotalStr = StaticMethods.FormateToMonetary(custoTotal),
                    CustoPreventiva = custoPreventiva,
                    CustoPreventivaStr = StaticMethods.FormateToMonetary(custoPreventiva),
                    CustoCorretiva = custoCorretiva,
                    CustoCorretivaStr = StaticMethods.FormateToMonetary(custoCorretiva),
                    QuantidadeOrdensEncerradas = ordens.Count,
                    PercentualCustoSobreFaturamento = percentualCusto,
                    VeiculosEmManutencao = veiculosEmManutencao,
                    TotalVeiculosEmOperacao = totalVeiculosEmOperacao,
                    PercentualFrotaEmManutencao = percentualFrotaEmManutencao,
                    OrdensAbertas = abertas.Sum(x => x.Quantidade),
                    OrdensAbertasPreventivas = RegrasCustoResultadoFrota.ContarAbertasDoTipo(abertas, TipoManutencao.PREVENTIVA),
                    OrdensAbertasCorretivas = RegrasCustoResultadoFrota.ContarAbertasDoTipo(abertas, TipoManutencao.CORRETIVA),
                    TempoMedioOficinaDias = tempoMedio,
                    TempoMedioOficinaStr = RegrasCustoResultadoFrota.FormatarTempoMedio(tempoMedio)
                };

                return retorno;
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
                _logService.Write(ex, ConstantsMessage.ErroConsultarCustoResultadoFrota, GetType().ToString());
                throw;
            }
        }
    }
}
