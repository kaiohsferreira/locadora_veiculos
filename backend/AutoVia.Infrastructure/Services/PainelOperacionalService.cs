using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.PainelOperacional;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoMapper;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Painel operacional do dia (tela 15). Lista de retiradas e devolucoes previstas do dia local e, no lote 4 de 30/11/2026,
    /// os campos extras: ocupacao da frota (a mesma regra da visao geral), devolucoes concluidas hoje, vistorias pendentes e,
    /// por item, categoria, CPF mascarado e vistoria pendente. Nao muda a janela do dia, quem entra nas listas nem a ordem.
    /// Na visao da equipe da plataforma (consulta da plataforma), cada item traz a locadora e cada lista para no teto de itens,
    /// com os totais de retirada e de devolucao (de locacao) antes do corte.
    /// </summary>
    public class PainelOperacionalService : IPainelOperacionalService
    {
        private readonly IPainelOperacionalRepository _painelRepository;
        private readonly IPainelRepository _painelFrotaRepository;
        private readonly IRelogio _relogio;
        private readonly IMapper _mapper;
        private readonly ILogService _logService;
        private readonly IContextoEmpresa _contextoEmpresa;

        public PainelOperacionalService(IPainelOperacionalRepository painelRepository, IPainelRepository painelFrotaRepository, IRelogio relogio, IMapper mapper, ILogService logService, IContextoEmpresa contextoEmpresa)
        {
            _painelRepository = painelRepository;
            _painelFrotaRepository = painelFrotaRepository;
            _relogio = relogio;
            _mapper = mapper;
            _logService = logService;
            _contextoEmpresa = contextoEmpresa;
        }

        public async Task<ReturnPainelDiarioVO> GetPainelDiarioAsync()
        {
            try
            {
                DateTime inicioDoDia = _relogio.Agora.Date;
                DateTime inicioDoProximoDia = inicioDoDia.AddDays(1);
                List<Reserva> reservas = await _painelRepository.FindReservasDoDiaAsync(inicioDoDia, inicioDoProximoDia);
                List<Locacao> locacoes = await _painelRepository.FindLocacoesDoDiaAsync(inicioDoDia, inicioDoProximoDia);

                // Uma consulta so, sobre as locacoes ja carregadas do dia: quais nao tem vistoria ENTRADA ativa.
                List<int> idsLocacoes = locacoes.Select(locacao => locacao.IdLocacao).Distinct().ToList();
                HashSet<int> semVistoriaEntrada = new HashSet<int>(await _painelRepository.FindIdsLocacoesSemVistoriaEntradaAsync(idsLocacoes));

                List<(DateTime DataHora, int IdRegistro, ItemPainelOperacionalVO Item)> retiradas = new List<(DateTime, int, ItemPainelOperacionalVO)>();
                List<(DateTime DataHora, int IdRegistro, ItemPainelOperacionalVO Item)> devolucoes = new List<(DateTime, int, ItemPainelOperacionalVO)>();

                foreach (Reserva reserva in reservas)
                {
                    if (reserva.DataRetiradaPrevista >= inicioDoDia && reserva.DataRetiradaPrevista < inicioDoProximoDia)
                    {
                        ItemPainelOperacionalVO itemRetirada = _mapper.Map<Reserva, ItemPainelOperacionalVO>(reserva,
                            opcoes => opcoes.Items[nameof(ItemPainelOperacionalVO.DataHora)] = reserva.DataRetiradaPrevista);
                        PreencherLocadora(itemRetirada, reserva.Veiculo);
                        retiradas.Add((reserva.DataRetiradaPrevista, reserva.IdReserva, itemRetirada));
                    }

                    if (reserva.DataDevolucaoPrevista >= inicioDoDia && reserva.DataDevolucaoPrevista < inicioDoProximoDia)
                    {
                        ItemPainelOperacionalVO itemDevolucao = _mapper.Map<Reserva, ItemPainelOperacionalVO>(reserva,
                            opcoes => opcoes.Items[nameof(ItemPainelOperacionalVO.DataHora)] = reserva.DataDevolucaoPrevista);
                        PreencherLocadora(itemDevolucao, reserva.Veiculo);
                        devolucoes.Add((reserva.DataDevolucaoPrevista, reserva.IdReserva, itemDevolucao));
                    }
                }

                foreach (Locacao locacao in locacoes)
                {
                    if (locacao.DataRetirada >= inicioDoDia && locacao.DataRetirada < inicioDoProximoDia)
                    {
                        ItemPainelOperacionalVO itemRetirada = _mapper.Map<Locacao, ItemPainelOperacionalVO>(locacao,
                            opcoes => opcoes.Items[nameof(ItemPainelOperacionalVO.DataHora)] = locacao.DataRetirada);
                        itemRetirada.VistoriaPendente = semVistoriaEntrada.Contains(locacao.IdLocacao);
                        PreencherLocadora(itemRetirada, locacao.Veiculo);
                        retiradas.Add((locacao.DataRetirada, locacao.IdLocacao, itemRetirada));
                    }

                    if (locacao.DataDevolucaoPrevista >= inicioDoDia && locacao.DataDevolucaoPrevista < inicioDoProximoDia)
                    {
                        ItemPainelOperacionalVO itemDevolucao = _mapper.Map<Locacao, ItemPainelOperacionalVO>(locacao,
                            opcoes => opcoes.Items[nameof(ItemPainelOperacionalVO.DataHora)] = locacao.DataDevolucaoPrevista);
                        itemDevolucao.VistoriaPendente = semVistoriaEntrada.Contains(locacao.IdLocacao);
                        PreencherLocadora(itemDevolucao, locacao.Veiculo);
                        devolucoes.Add((locacao.DataDevolucaoPrevista, locacao.IdLocacao, itemDevolucao));
                    }
                }

                List<ItemPainelOperacionalVO> itensRetirada = retiradas
                    .OrderBy(item => item.DataHora)
                    .ThenBy(item => item.IdRegistro)
                    .Select(item => item.Item)
                    .ToList();
                List<ItemPainelOperacionalVO> itensDevolucao = devolucoes
                    .OrderBy(item => item.DataHora)
                    .ThenBy(item => item.IdRegistro)
                    .Select(item => item.Item)
                    .ToList();

                // Vistorias pendentes: locacoes com retirada hoje e sem vistoria ENTRADA ativa (sem repetir a locacao).
                int vistoriasPendentes = locacoes.Count(locacao => locacao.DataRetirada >= inicioDoDia
                    && locacao.DataRetirada < inicioDoProximoDia
                    && semVistoriaEntrada.Contains(locacao.IdLocacao));

                int devolucoesConcluidasHoje = await _painelRepository.ContarDevolucoesConcluidasAsync(inicioDoDia, inicioDoProximoDia);

                // Ocupacao da frota: a mesma regra da visao geral (RegrasOcupacaoFrota), sobre as mesmas contagens.
                List<FrotaSituacaoContagem> contagens = await _painelFrotaRepository.ContarVeiculosPorSituacaoAsync();
                int totalVeiculos = contagens.Where(contagem => RegrasOcupacaoFrota.EmOperacao(contagem.Situacao)).Sum(contagem => contagem.Quantidade);
                int veiculosLocados = contagens.Where(contagem => contagem.Situacao == StatusVeiculo.LOCADO).Sum(contagem => contagem.Quantidade);
                decimal taxaOcupacao = RegrasOcupacaoFrota.CalcularTaxaOcupacao(veiculosLocados, totalVeiculos);

                DateOnly dataDoDia = DateOnly.FromDateTime(inicioDoDia);
                ReturnPainelDiarioVO retorno = new ReturnPainelDiarioVO
                {
                    Data = dataDoDia,
                    DataStr = StaticMethods.FormateDateToPTBR(dataDoDia),
                    Retiradas = itensRetirada,
                    Devolucoes = itensDevolucao,
                    TaxaOcupacaoPercentual = taxaOcupacao,
                    VeiculosLocados = veiculosLocados,
                    TotalVeiculos = totalVeiculos,
                    DevolucoesConcluidasHoje = devolucoesConcluidasHoje,
                    VistoriasPendentes = vistoriasPendentes
                };

                if (_contextoEmpresa.VisaoPlataforma)
                {
                    AplicarTetoDaVisao(retorno);
                }

                return retorno;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPainelOperacional, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Na visao da equipe, preenche a locadora do item com a do veiculo. Fora da visao nao faz nada: os campos saem omitidos no JSON.
        /// </summary>
        private void PreencherLocadora(ItemPainelOperacionalVO item, Veiculo veiculo)
        {
            if (!_contextoEmpresa.VisaoPlataforma)
            {
                return;
            }

            item.IdLocadora = veiculo.IdEmpresa;
            item.NomeLocadora = veiculo.Empresa.NomeFantasia;
        }

        /// <summary>
        /// Na visao da equipe, grava os dois totais antes do corte (retiradas: todos os itens; devolucoes: so os de locacao) e
        /// corta cada lista no teto. A ordem nao muda: o corte vem depois da ordenacao. ListasCortadas diz se alguma lista passou do teto.
        /// </summary>
        private static void AplicarTetoDaVisao(ReturnPainelDiarioVO retorno)
        {
            int teto = ConstantsValues.TetoItensPainelDiarioConsulta;

            retorno.RetiradasTotal = retorno.Retiradas.Count;
            retorno.DevolucoesTotal = retorno.Devolucoes.Count(item => item.Origem == ConstantsValues.OrigemPainelLocacao);
            retorno.ListasCortadas = retorno.Retiradas.Count > teto || retorno.Devolucoes.Count > teto;
            retorno.Retiradas = retorno.Retiradas.Take(teto).ToList();
            retorno.Devolucoes = retorno.Devolucoes.Take(teto).ToList();
        }
    }
}
