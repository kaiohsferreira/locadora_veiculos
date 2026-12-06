using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Seguros;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Seguradora;
using AutoVia.Integrations.Helpers.Seguradora;
using AutoVia.Integrations.Interfaces;
using FluentValidation;
using FluentValidation.Results;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Regras do sinistro. Abertura (P9-BE-02, RF-42): veículo da locadora do contexto, data não futura, apólice do mesmo
    /// veículo e vigente na data da ocorrência, locação do mesmo veículo em curso na data; com apólice, o sinistro é aberto
    /// na seguradora e o protocolo fica gravado. Acompanhamento (P9-BE-03, RF-43): o status só anda pelos caminhos de
    /// TransicoesSinistro e cada mudança vira um registro da linha do tempo, com o autor (funcionário ou seguradora) e a data.
    /// </summary>
    public class SinistroService : ISinistroService
    {
        private readonly ISinistroRepository _sinistroRepository;
        private readonly IVeiculoRepository _veiculoRepository;
        private readonly ISeguroRepository _seguroRepository;
        private readonly ISeguradoraGateway _seguradoraGateway;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly IRelogio _relogio;
        private readonly IMapper _mapper;
        private readonly ILogService _logService;

        public SinistroService(
            ISinistroRepository sinistroRepository,
            IVeiculoRepository veiculoRepository,
            ISeguroRepository seguroRepository,
            ISeguradoraGateway seguradoraGateway,
            IContextoEmpresa contextoEmpresa,
            IRelogio relogio,
            IMapper mapper,
            ILogService logService)
        {
            _sinistroRepository = sinistroRepository;
            _veiculoRepository = veiculoRepository;
            _seguroRepository = seguroRepository;
            _seguradoraGateway = seguradoraGateway;
            _contextoEmpresa = contextoEmpresa;
            _relogio = relogio;
            _mapper = mapper;
            _logService = logService;
        }

        public async Task<PaginaVO<ReturnSinistroVO>> GetAllAsync(FiltroSinistroVO filtro)
        {
            try
            {
                int total = await _sinistroRepository.CountAsync(filtro.IdVeiculo, filtro.Status);
                List<Sinistro> sinistros = await _sinistroRepository.FindAllAsync(filtro.IdVeiculo, filtro.Status, filtro.Deslocamento, filtro.TamanhoPagina);
                List<ReturnSinistroVO> itens = _mapper.Map<List<ReturnSinistroVO>>(sinistros);

                for (int indice = 0; indice < itens.Count; indice++)
                {
                    PreencherLocadora(itens[indice], sinistros[indice]);
                }

                return new PaginaVO<ReturnSinistroVO>(itens, total, filtro.Pagina, filtro.TamanhoPagina);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarSinistros, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Locadora do veiculo do sinistro, so no modo consulta da equipe da plataforma (IContextoEmpresa.VisaoPlataforma).
        /// Fora dele, os campos ficam nulos e nao saem no JSON.
        /// </summary>
        private void PreencherLocadora(ReturnSinistroVO retorno, Sinistro sinistro)
        {
            if (!_contextoEmpresa.VisaoPlataforma)
            {
                return;
            }

            retorno.IdLocadora = sinistro.Veiculo?.IdEmpresa;
            retorno.NomeLocadora = sinistro.Veiculo?.Empresa?.NomeFantasia;
        }

        public async Task<ReturnSinistroVO> GetByIdAsync(int idSinistro)
        {
            try
            {
                Sinistro sinistro = await BuscarSinistroAsync(idSinistro);
                ReturnSinistroVO retorno = _mapper.Map<ReturnSinistroVO>(sinistro);
                PreencherLocadora(retorno, sinistro);

                return retorno;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarSinistro, GetType().ToString());
                throw;
            }
        }

        public async Task<ReturnSinistroVO> InsertAsync(SinistroVO sinistroVO)
        {
            try
            {
                DateOnly hoje = DateOnly.FromDateTime(_relogio.Agora);

                if (sinistroVO.DataOcorrencia > hoje)
                {
                    throw new ValidationException(new List<ValidationFailure>
                    {
                        new ValidationFailure(nameof(SinistroVO.DataOcorrencia), ConstantsMessage.ErroSinistroDataFutura)
                    });
                }

                Veiculo? veiculo = await _veiculoRepository.FindByIdAsync(sinistroVO.IdVeiculo);

                if (veiculo == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroVeiculoNaoEncontrado);
                }

                Seguro? seguro = await ValidarApoliceAsync(sinistroVO.IdSeguro, veiculo.IdVeiculo, sinistroVO.DataOcorrencia);
                await ValidarLocacaoAsync(sinistroVO.IdLocacao, veiculo.IdVeiculo, sinistroVO.DataOcorrencia);

                Sinistro sinistro = new Sinistro
                {
                    IdVeiculo = veiculo.IdVeiculo,
                    IdSeguro = seguro?.IdSeguro,
                    IdLocacao = sinistroVO.IdLocacao,
                    DataOcorrencia = sinistroVO.DataOcorrencia,
                    Tipo = sinistroVO.Tipo!.Value,
                    Descricao = TextoOuNulo(sinistroVO.Descricao),
                    ValorPrejuizo = sinistroVO.ValorPrejuizo,
                    Status = StatusSinistro.ABERTO
                };

                SinistroHistorico abertura = new SinistroHistorico
                {
                    StatusAnterior = null,
                    StatusNovo = StatusSinistro.ABERTO,
                    Origem = OrigemHistoricoSinistro.FUNCIONARIO,
                    IdFuncionario = _contextoEmpresa.IdFuncionario,
                    DataAlteracao = _relogio.Agora
                };

                Sinistro gravado = await _sinistroRepository.InsertComHistoricoAsync(sinistro, abertura);

                string? aviso = null;

                if (seguro != null)
                {
                    string? protocolo = await TentarAbrirNaSeguradoraAsync(gravado.IdSinistro, veiculo.Placa, seguro.NumeroApolice, gravado);

                    if (protocolo == null)
                    {
                        aviso = ConstantsMessage.ErroAbrirSinistroNaSeguradora;
                    }
                }

                // Relê pelo caminho sem rastreamento (com veículo e apólice): a entidade gravada não recebe navegações.
                Sinistro relido = await BuscarSinistroAsync(gravado.IdSinistro);
                ReturnSinistroVO retorno = _mapper.Map<ReturnSinistroVO>(relido);
                retorno.AvisoSeguradora = aviso;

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
            catch (ValidationException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAbrirSinistro, GetType().ToString());
                throw;
            }
        }

        public async Task<ReturnSinistroVO> AlterarStatusAsync(int idSinistro, AlteracaoStatusSinistroVO alteracaoVO)
        {
            try
            {
                Sinistro sinistro = await BuscarSinistroAsync(idSinistro);
                StatusSinistro atual = sinistro.Status;
                StatusSinistro novo = alteracaoVO.Status!.Value;

                if (!TransicoesSinistro.Permitida(atual, novo))
                {
                    throw new BusinessException(string.Format(ConstantsMessage.ErroSinistroTransicaoInvalida, atual, novo));
                }

                SinistroHistorico registro = new SinistroHistorico
                {
                    StatusAnterior = atual,
                    StatusNovo = novo,
                    Origem = OrigemHistoricoSinistro.FUNCIONARIO,
                    IdFuncionario = _contextoEmpresa.IdFuncionario,
                    Observacao = TextoOuNulo(alteracaoVO.Observacao),
                    DataAlteracao = _relogio.Agora
                };

                await GravarMudancaAsync(idSinistro, atual, novo, new List<SinistroHistorico> { registro });

                return await GetByIdAsync(idSinistro);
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
                _logService.Write(ex, ConstantsMessage.ErroAlterarStatusSinistro, GetType().ToString());
                throw;
            }
        }

        public async Task<ReturnSinistroVO> SincronizarAsync(int idSinistro)
        {
            try
            {
                Sinistro sinistro = await BuscarSinistroAsync(idSinistro);

                if (sinistro.IdSeguro == null || sinistro.Seguro == null)
                {
                    throw new BusinessException(ConstantsMessage.ErroSinistroSemApolice);
                }

                if (string.IsNullOrWhiteSpace(sinistro.ProtocoloSeguradora))
                {
                    // A abertura na seguradora falhou antes: pede de novo (a mesma referência devolve o mesmo protocolo).
                    SinistroSeguradoraResultado aberto = await _seguradoraGateway.AbrirSinistroAsync(MontarSolicitacao(sinistro, sinistro.Veiculo.Placa, sinistro.Seguro.NumeroApolice));
                    await _sinistroRepository.UpdateProtocoloAsync(idSinistro, aberto.Protocolo);

                    return await GetByIdAsync(idSinistro);
                }

                SinistroSeguradoraResultado resultado = await _seguradoraGateway.ConsultarSinistroAsync(sinistro.ProtocoloSeguradora);
                List<SinistroHistorico> registros = RegistrosNovosDaSeguradora(sinistro.Status, resultado.Eventos);

                if (registros.Count > 0)
                {
                    await GravarMudancaAsync(idSinistro, sinistro.Status, registros[registros.Count - 1].StatusNovo, registros);
                }

                return await GetByIdAsync(idSinistro);
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (IntegrationException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSincronizarSinistro, GetType().ToString());
                throw;
            }
        }

        public async Task<List<ReturnSinistroHistoricoVO>> GetHistoricoAsync(int idSinistro)
        {
            try
            {
                await BuscarSinistroAsync(idSinistro);
                List<SinistroHistorico> historico = await _sinistroRepository.FindHistoricoAsync(idSinistro);

                return _mapper.Map<List<ReturnSinistroHistoricoVO>>(historico);
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarHistoricoSinistro, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Mudanças informadas pela seguradora que ainda não estão no sinistro: anda a partir do status atual, pela ordem das
        /// datas, aceitando só o evento que sai do status atual por um caminho permitido. Eventos já aplicados (inclusive os
        /// que o funcionário registrou antes) ficam de fora. Função pura.
        /// </summary>
        public static List<SinistroHistorico> RegistrosNovosDaSeguradora(StatusSinistro statusAtual, IEnumerable<SinistroEventoSeguradora> eventos)
        {
            List<SinistroHistorico> registros = new List<SinistroHistorico>();
            StatusSinistro atual = statusAtual;

            foreach (SinistroEventoSeguradora evento in eventos.OrderBy(x => x.DataAlteracao))
            {
                bool saiDoAtual = !evento.StatusAnterior.HasValue || evento.StatusAnterior.Value == atual;

                if (!saiDoAtual || !TransicoesSinistro.Permitida(atual, evento.StatusNovo))
                {
                    continue;
                }

                registros.Add(new SinistroHistorico
                {
                    StatusAnterior = atual,
                    StatusNovo = evento.StatusNovo,
                    Origem = OrigemHistoricoSinistro.SEGURADORA,
                    IdFuncionario = null,
                    Observacao = CortarObservacao(evento.Observacao),
                    DataAlteracao = evento.DataAlteracao
                });
                atual = evento.StatusNovo;
            }

            return registros;
        }

        /// <summary>Sinistro ativo da locadora do contexto; NotFoundException se não existir.</summary>
        private async Task<Sinistro> BuscarSinistroAsync(int idSinistro)
        {
            Sinistro? sinistro = await _sinistroRepository.FindByIdAsync(idSinistro);

            if (sinistro == null)
            {
                throw new NotFoundException(ConstantsMessage.ErroSinistroNaoEncontrado);
            }

            return sinistro;
        }

        /// <summary>Apólice informada: existe na locadora (404), é do veículo (409) e cobre a data da ocorrência (409).</summary>
        private async Task<Seguro?> ValidarApoliceAsync(int? idSeguro, int idVeiculo, DateOnly dataOcorrencia)
        {
            if (!idSeguro.HasValue)
            {
                return null;
            }

            Seguro? seguro = await _seguroRepository.FindByIdAsync(idSeguro.Value);

            if (seguro == null)
            {
                throw new NotFoundException(ConstantsMessage.ErroSinistroApoliceNaoEncontrada);
            }

            if (seguro.IdVeiculo != idVeiculo)
            {
                throw new BusinessException(ConstantsMessage.ErroSinistroApoliceOutroVeiculo);
            }

            if (!RegrasSinistro.ApoliceCobreData(seguro.DataInicio, seguro.DataFim, dataOcorrencia))
            {
                throw new BusinessException(string.Format(
                    ConstantsMessage.ErroSinistroApoliceForaDaVigencia,
                    seguro.NumeroApolice,
                    StaticMethods.FormateDateToPTBR(seguro.DataInicio),
                    StaticMethods.FormateDateToPTBR(seguro.DataFim)));
            }

            return seguro;
        }

        /// <summary>Locação informada: existe na locadora (404), é do veículo (409) e estava em curso na data (409).</summary>
        private async Task ValidarLocacaoAsync(int? idLocacao, int idVeiculo, DateOnly dataOcorrencia)
        {
            if (!idLocacao.HasValue)
            {
                return;
            }

            Locacao? locacao = await _sinistroRepository.FindLocacaoAsync(idLocacao.Value);

            if (locacao == null)
            {
                throw new NotFoundException(ConstantsMessage.ErroSinistroLocacaoNaoEncontrada);
            }

            if (locacao.IdVeiculo != idVeiculo)
            {
                throw new BusinessException(ConstantsMessage.ErroSinistroLocacaoOutroVeiculo);
            }

            if (!RegrasSinistro.LocacaoEmCursoNaData(locacao, dataOcorrencia))
            {
                throw new BusinessException(ConstantsMessage.ErroSinistroLocacaoForaDoPeriodo);
            }
        }

        /// <summary>
        /// Abre o sinistro na seguradora logo depois de gravar. O sinistro já existe na AutoVia: se a seguradora falhar, o
        /// erro vai para o log, o protocolo fica nulo e a sincronização pede a abertura de novo. Devolve o protocolo ou null.
        /// </summary>
        private async Task<string?> TentarAbrirNaSeguradoraAsync(int idSinistro, string placa, string numeroApolice, Sinistro sinistro)
        {
            try
            {
                SinistroSeguradoraResultado resultado = await _seguradoraGateway.AbrirSinistroAsync(MontarSolicitacao(sinistro, placa, numeroApolice));
                await _sinistroRepository.UpdateProtocoloAsync(idSinistro, resultado.Protocolo);

                return resultado.Protocolo;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAbrirSinistroNaSeguradora, GetType().ToString());

                return null;
            }
        }

        /// <summary>Pedido de abertura para a seguradora, com a referência "SIN-{id}".</summary>
        private static SinistroAberturaSolicitacao MontarSolicitacao(Sinistro sinistro, string placa, string numeroApolice)
        {
            return new SinistroAberturaSolicitacao
            {
                ReferenciaExterna = RegrasSinistro.ReferenciaExterna(sinistro.IdSinistro),
                NumeroApolice = numeroApolice,
                Placa = placa,
                DataOcorrencia = sinistro.DataOcorrencia,
                Tipo = sinistro.Tipo,
                Descricao = sinistro.Descricao,
                ValorPrejuizo = sinistro.ValorPrejuizo
            };
        }

        /// <summary>Grava a mudança; se o status já mudou desde a leitura, responde 409 (ou 404 se o sinistro sumiu).</summary>
        private async Task GravarMudancaAsync(int idSinistro, StatusSinistro atual, StatusSinistro novo, List<SinistroHistorico> registros)
        {
            bool gravou = await _sinistroRepository.UpdateStatusComHistoricoAsync(idSinistro, atual, novo, registros);

            if (!gravou)
            {
                Sinistro? agora = await _sinistroRepository.FindByIdAsync(idSinistro);

                if (agora == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroSinistroNaoEncontrado);
                }

                throw new BusinessException(ConstantsMessage.ErroSinistroAlteradoAoMesmoTempo);
            }
        }

        /// <summary>Texto aparado; vazio vira nulo.</summary>
        private static string? TextoOuNulo(string? texto)
        {
            string? aparado = texto?.Trim();

            return string.IsNullOrEmpty(aparado) ? null : aparado;
        }

        /// <summary>Observação da seguradora aparada e cortada no tamanho da coluna (500).</summary>
        private static string? CortarObservacao(string? observacao)
        {
            string? aparada = TextoOuNulo(observacao);

            if (aparada == null || aparada.Length <= ConstantsValues.TamanhoMaximoObservacaoSinistro)
            {
                return aparada;
            }

            return aparada.Substring(0, ConstantsValues.TamanhoMaximoObservacaoSinistro);
        }
    }
}
