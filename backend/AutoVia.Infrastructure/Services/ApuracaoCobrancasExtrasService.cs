using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.Validators.CobrancasExtras;
using AutoVia.Communication.ViewObjects.CobrancasExtras;
using AutoVia.Communication.ViewObjects.Pagamento;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using FluentValidation;
using System.Globalization;
using System.Text.Json;

namespace AutoVia.Infrastructure.Services;

public sealed class ApuracaoCobrancasExtrasService : IApuracaoCobrancasExtrasService
{
    private const int VersaoSnapshot = 1;
    private readonly ICobrancasExtrasRepository _repository;
    private readonly ILocacaoRepository _locacoes;
    private readonly ICobrancasExtrasService _calculadora;
    private readonly IContextoEmpresa _contexto;
    private readonly IRelogio _relogio;
    private readonly IMapper _mapper;
    private readonly ILogService _logService;
    private readonly IPagamentoService _pagamentos;
    private readonly IContratoLocacaoRepository _contratos;

    public ApuracaoCobrancasExtrasService(ICobrancasExtrasRepository repository, ILocacaoRepository locacoes,
        ICobrancasExtrasService calculadora, IContextoEmpresa contexto, IRelogio relogio, IMapper mapper, ILogService logService,
        IPagamentoService pagamentos, IContratoLocacaoRepository contratos)
    {
        _repository = repository; _locacoes = locacoes; _calculadora = calculadora;
        _contexto = contexto; _relogio = relogio; _mapper = mapper; _logService = logService; _pagamentos = pagamentos; _contratos = contratos;
    }

    public async Task<ReturnSimulacaoCobrancasExtrasVO> SimularAsync(int idLocacao)
    {
        try
        {
            return await _repository.ComLocacaoBloqueadaAsync(idLocacao, async () =>
            {
                Locacao locacao = await ObterLocacaoAsync(idLocacao);
                ApuracaoCobrancaExtra? anterior = await _repository.BuscarApuracaoAsync(idLocacao);
                if (anterior != null) return LerSnapshot(anterior).Calculo;
                FonteConfiguracao fonte = await ObterConfiguracaoAsync(locacao, true);
                return Calcular(locacao, fonte.Configuracao);
            });
        }
        catch (BusinessException) { throw; }
        catch (NotFoundException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroSimularCobrancasExtras, GetType().ToString()); throw; }
    }

    public async Task<ReturnApuracaoCobrancasExtrasVO> BuscarAsync(int idLocacao)
    {
        try
        {
            await ObterLocacaoAsync(idLocacao);
            ApuracaoCobrancaExtra apuracao = await _repository.BuscarApuracaoAsync(idLocacao)
                ?? throw new NotFoundException(ConstantsMessage.ErroApuracaoCobrancasExtrasNaoEncontrada);
            return LerSnapshot(apuracao);
        }
        catch (BusinessException) { throw; }
        catch (NotFoundException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    public async Task<ResultadoRegistroApuracaoVO> RegistrarAsync(int idLocacao, ApurarCobrancasExtrasVO model)
    {
        try
        {
            ApurarCobrancasExtrasVOValidator validator = new ApurarCobrancasExtrasVOValidator();
            await validator.ValidateAndThrowAsync(model);
            return await _repository.ComLocacaoBloqueadaAsync(idLocacao, async () =>
            {
                ApuracaoCobrancaExtra? anterior = await _repository.BuscarApuracaoAsync(idLocacao);
                if (anterior != null)
                    return new ResultadoRegistroApuracaoVO { Criada = false, Apuracao = LerSnapshot(anterior) };
                Locacao locacao = await ObterLocacaoAsync(idLocacao);
                (FonteConfiguracao fonte, ReturnSimulacaoCobrancasExtrasVO calculo) = await ConferirNovaApuracaoAsync(idLocacao, locacao, model.IdConfiguracao ?? 0, model.VersaoEsperada ?? 0);
                ConfiguracaoCobrancaExtra configuracao = fonte.Configuracao;
                calculo.Simulacao = false; calculo.Provisorio = false; calculo.Aviso = ConstantsMessage.AvisoCobrancasExtrasApuradas;
                DateTime agora = _relogio.Agora;
                ApuracaoCobrancaExtra apuracao = new ApuracaoCobrancaExtra
                {
                    IdLocacao = idLocacao, IdConfiguracao = configuracao.IdConfiguracao, VersaoConfiguracao = configuracao.Versao,
                    IdVistoriaEntrada = calculo.IdVistoriaEntrada, IdVistoriaSaida = calculo.IdVistoriaSaida,
                    IdFuncionario = _contexto.IdFuncionario, DataHora = agora, VersaoSnapshot = VersaoSnapshot,
                    Total = calculo.Total, CreatedAt = agora, UpdatedAt = agora
                };
                AdicionarCobranca(apuracao, TipoCobrancaExtra.KM_EXCEDENTE, calculo.Quilometragem.Valor, ConstantsMessage.DescricaoCobrancaKm, agora);
                AdicionarCobranca(apuracao, TipoCobrancaExtra.COMBUSTIVEL, calculo.Combustivel.Valor, ConstantsMessage.DescricaoCobrancaCombustivel, agora);
                AdicionarCobranca(apuracao, TipoCobrancaExtra.ATRASO, calculo.Atraso.Valor, ConstantsMessage.DescricaoCobrancaAtraso, agora);
                AdicionarCobranca(apuracao, TipoCobrancaExtra.AVARIA, calculo.Avarias.Valor, ConstantsMessage.DescricaoCobrancaAvaria, agora);
                SnapshotApuracao snapshot = CriarSnapshot(locacao, calculo);
                bool daTabelaDoContrato = fonte.Origem == ConstantsMessage.OrigemCobrancasContrato;
                snapshot.Origem = fonte.Origem;
                snapshot.IdContratoLocacao = daTabelaDoContrato ? fonte.Contrato?.IdContratoLocacao : null;
                snapshot.HashSha256 = daTabelaDoContrato ? fonte.Contrato?.HashSha256 : null;
                apuracao.SnapshotJson = JsonSerializer.Serialize(snapshot);
                await _repository.InserirApuracaoAsync(apuracao);
                if (calculo.Total > 0m)
                {
                    ReturnPagamentoVO pagamento = await _pagamentos.LancarAsync(new LancarPagamentoVO
                    {
                        IdLocacao = idLocacao, Tipo = nameof(TipoPagamento.COBRANCA_EXTRA), Valor = calculo.Total, DataVencimento = DateOnly.FromDateTime(agora)
                    });
                    snapshot.Resultado.IdPagamentoLancado = pagamento.IdPagamento;
                }
                ReturnApuracaoCobrancasExtrasVO resultado = snapshot.Resultado;
                resultado.IdApuracao = apuracao.IdApuracao; resultado.IdLocacao = idLocacao;
                resultado.IdConfiguracao = configuracao.IdConfiguracao; resultado.VersaoConfiguracao = configuracao.Versao;
                resultado.DataApuracaoStr = StaticMethods.FormateDateTimeToPTBR(agora);
                resultado.Configuracao = calculo.Configuracao; resultado.Total = calculo.Total;
                resultado.Cobrancas = apuracao.Cobrancas.OrderBy(x => x.Tipo).Select(x => new ReturnCobrancaApuradaVO
                {
                    IdCobranca = x.IdCobranca, Tipo = x.Tipo.ToString(), Descricao = x.Descricao ?? string.Empty,
                    Valor = x.Valor, DataLancamentoStr = StaticMethods.FormateDateToPTBR(x.DataLancamento)
                }).ToList();
                apuracao.SnapshotJson = JsonSerializer.Serialize(snapshot);
                await _repository.SalvarSnapshotAsync(apuracao);
                return new ResultadoRegistroApuracaoVO { Criada = true, Apuracao = resultado };
            });
        }
        catch (BusinessException) { throw; }
        catch (NotFoundException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    public async Task<PreValidacaoEncerramentoRegistro> TotalParaEncerramentoAsync(int idLocacao, int idConfiguracao, int versaoEsperada)
    {
        try
        {
            PreValidacaoEncerramentoRegistro pre = await _repository.ComLocacaoBloqueadaAsync<PreValidacaoEncerramentoRegistro>(idLocacao, async () =>
            {
                ApuracaoCobrancaExtra? anterior = await _repository.BuscarApuracaoAsync(idLocacao);
                Locacao locacao = await ObterLocacaoAsync(idLocacao);
                int quantidadePendentes = await ContarCobrancasPendentesAsync(idLocacao);
                if (anterior != null)
                {
                    ReturnApuracaoCobrancasExtrasVO snapshot = LerSnapshot(anterior);
                    PreValidacaoEncerramentoRegistro existente = new PreValidacaoEncerramentoRegistro
                    {
                        Total = snapshot.Total, ApuracaoExistente = true,
                        IdPagamentoLancado = snapshot.IdPagamentoLancado, QuantidadeCobrancasPendentes = quantidadePendentes
                    };
                    return existente;
                }
                (FonteConfiguracao fonte, ReturnSimulacaoCobrancasExtrasVO calculo) = await ConferirNovaApuracaoAsync(idLocacao, locacao, idConfiguracao, versaoEsperada);
                PreValidacaoEncerramentoRegistro nova = new PreValidacaoEncerramentoRegistro
                {
                    Total = calculo.Total, ApuracaoExistente = false, IdPagamentoLancado = null, QuantidadeCobrancasPendentes = quantidadePendentes
                };
                return nova;
            });
            return pre;
        }
        catch (BusinessException) { throw; }
        catch (NotFoundException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    public async Task<TotaisContextoApuracaoRegistro> TotaisDoContextoAsync(int idLocacao)
    {
        try
        {
            TotaisContextoApuracaoRegistro totais = new TotaisContextoApuracaoRegistro();
            Locacao locacao = await ObterLocacaoAsync(idLocacao);
            ApuracaoCobrancaExtra? anterior = await _repository.BuscarApuracaoAsync(idLocacao);
            if (anterior != null)
            {
                ReturnApuracaoCobrancasExtrasVO snapshot = LerSnapshot(anterior);
                totais.TotalExtras = snapshot.Total;
                totais.IdConfiguracao = snapshot.IdConfiguracao;
                totais.VersaoEsperada = snapshot.VersaoConfiguracao;
                return totais;
            }
            // Visao da equipe da plataforma: so o snapshot. Sem ele, os totais ficam nulos; nunca calcula nem le a configuracao.
            if (_contexto.VisaoPlataforma)
            {
                return totais;
            }
            try
            {
                FonteConfiguracao fonte = await ObterConfiguracaoAsync(locacao, false);
                totais.IdConfiguracao = fonte.Configuracao.IdConfiguracao;
                totais.VersaoEsperada = fonte.Configuracao.Versao;
                ReturnSimulacaoCobrancasExtrasVO calculo = Calcular(locacao, fonte.Configuracao);
                totais.TotalExtras = calculo.Total;
            }
            catch (BusinessException)
            {
                _logService.WriteInfo(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogDevolucaoTotaisSemCalculo, idLocacao), GetType().ToString());
            }
            return totais;
        }
        catch (BusinessException) { throw; }
        catch (NotFoundException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    /// <summary>
    /// Conferencias da apuracao nova, na mesma ordem para o registro e para a pre-validacao do encerramento (uma regra so):
    /// funcionario ativo, status, politica e versao, conflitos de cobrancas soltas e recusas do calculo. Sem gravar.
    /// </summary>
    private async Task<(FonteConfiguracao Fonte, ReturnSimulacaoCobrancasExtrasVO Calculo)> ConferirNovaApuracaoAsync(int idLocacao, Locacao locacao, int idConfiguracao, int versaoEsperada)
    {
        try
        {
            Funcionario? funcionario = await _locacoes.FindActiveFuncionarioByIdAsync(_contexto.IdFuncionario);
            if (funcionario == null || _contexto.IdFuncionario <= 0 || _contexto.IdEmpresa <= 0)
                throw new BusinessException(ConstantsMessage.ErroVistoriaFuncionarioInativo);
            if (!RegrasVistoria.LocacaoAceitaVistoria(locacao.Status))
                throw new BusinessException(ConstantsMessage.ErroApuracaoCobrancasExtrasStatus);
            FonteConfiguracao fonte = await ObterConfiguracaoAsync(locacao, true);
            ConfiguracaoCobrancaExtra configuracao = fonte.Configuracao;
            if (configuracao.IdConfiguracao != idConfiguracao || configuracao.Versao != versaoEsperada)
                throw new BusinessException(ConstantsMessage.ErroConfiguracaoCobrancasExtrasVersao);
            if (await _repository.ExistemCobrancasConflitantesAsync(idLocacao))
                throw new BusinessException(ConstantsMessage.ErroApuracaoCobrancasExtrasConflito);
            ReturnSimulacaoCobrancasExtrasVO calculo = Calcular(locacao, configuracao);
            return (fonte, calculo);
        }
        catch (BusinessException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    /// <summary>Quantidade de COBRANCA_EXTRA PENDENTE ativas da locacao (conta a regra do encerramento).</summary>
    private async Task<int> ContarCobrancasPendentesAsync(int idLocacao)
    {
        try
        {
            List<Pagamento> pagamentos = await _locacoes.ListarPagamentosAtivosDaLocacaoAsync(idLocacao);
            int quantidade = pagamentos.Count(x => x.Tipo == TipoPagamento.COBRANCA_EXTRA && x.Status == StatusPagamento.PENDENTE);
            return quantidade;
        }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    private async Task<Locacao> ObterLocacaoAsync(int idLocacao)
    {
        try { return await _repository.BuscarLocacaoAsync(idLocacao) ?? throw new NotFoundException(ConstantsMessage.ErroLocacaoNaoEncontrada); }
        catch (NotFoundException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    private sealed record FonteConfiguracao(ConfiguracaoCobrancaExtra Configuracao, ContratoLocacao? Contrato, string Origem);

    /// <summary>Fonte dos valores. Com bloquear = true so pode ser chamada dentro de ComLocacaoBloqueadaAsync (ha transacao); leitura sem trava usa false.</summary>
    private async Task<FonteConfiguracao> ObterConfiguracaoAsync(Locacao locacao, bool bloquear)
    {
        try
        {
            ContratoLocacao? contrato = await _contratos.FindAtivoByLocacaoAsync(locacao.IdLocacao);
            if (contrato != null)
            {
                ConfiguracaoCobrancaExtra? assinada = LerTabelaAssinada(contrato, locacao);
                if (assinada != null)
                {
                    List<ConfiguracaoCobrancaExtra> referencias = await _repository.ListarConfiguracoesCategoriaWithDisabledsAsync(locacao.Veiculo.IdCategoria);
                    List<ConfiguracaoCobrancaExtra> daLocadoraECategoria = referencias.Where(x => x.IdEmpresa == _contexto.IdEmpresa
                        && x.IdCategoria == locacao.Veiculo.IdCategoria).ToList();
                    ConfiguracaoCobrancaExtra? referencia = RegrasTabelaCobrancasContrato.EscolherReferencia(assinada, daLocadoraECategoria);

                    if (referencia == null)
                    {
                        // Versao 2 com identificador inexistente na locadora e na categoria: 409. Versao 1 sem nenhuma politica: 409 de configuracao obrigatoria.
                        if (assinada.IdConfiguracao > 0)
                        {
                            throw new BusinessException(ConstantsMessage.ErroTabelaCobrancasContrato);
                        }

                        throw new BusinessException(ConstantsMessage.ErroConfiguracaoCobrancasExtrasObrigatoria);
                    }

                    // Valores e versao vem SEMPRE da tabela assinada; a politica atual entra so como referencia (identificador e categoria).
                    assinada.IdConfiguracao = referencia.IdConfiguracao;
                    assinada.Categoria = referencia.Categoria;
                    assinada.UpdatedAt = referencia.UpdatedAt;

                    return new FonteConfiguracao(assinada, contrato, ConstantsMessage.OrigemCobrancasContrato);
                }
            }
            ConfiguracaoCobrancaExtra? configuracao = await _repository.BuscarConfiguracaoCategoriaAsync(locacao.Veiculo.IdCategoria, bloquear);
            if (configuracao == null || configuracao.IdEmpresa != _contexto.IdEmpresa || configuracao.DisabledAt != null)
                throw new BusinessException(ConstantsMessage.ErroConfiguracaoCobrancasExtrasObrigatoria);
            return new FonteConfiguracao(configuracao, null, ConstantsMessage.OrigemCobrancasConfiguracaoAtual);
        }
        catch (BusinessException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    /// <summary>
    /// Tabela do contrato assinado, ou nulo quando o documento nao tem tabela de cobrancas (a locadora ainda nao tinha politica):
    /// nesse caso vale a configuracao atual. Hash conferido antes; texto ilegivel ou adulterado e 409.
    /// </summary>
    private ConfiguracaoCobrancaExtra? LerTabelaAssinada(ContratoLocacao contrato, Locacao locacao)
    {
        try
        {
            if (RegrasTabelaCobrancasContrato.SemTabela(contrato))
            {
                return null;
            }

            return RegrasTabelaCobrancasContrato.Ler(contrato, locacao);
        }
        catch (BusinessException) { throw; }
        catch (JsonException) { throw new BusinessException(ConstantsMessage.ErroTabelaCobrancasContrato); }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    private ReturnSimulacaoCobrancasExtrasVO Calcular(Locacao locacao, ConfiguracaoCobrancaExtra configuracao)
    {
        try
        {
            List<Vistoria> entradas = locacao.Vistorias.Where(x => x.DisabledAt == null && x.Tipo == TipoVistoria.ENTRADA).ToList();
            List<Vistoria> saidas = locacao.Vistorias.Where(x => x.DisabledAt == null && x.Tipo == TipoVistoria.SAIDA).ToList();
            DateTime previsaoEfetiva = RegrasCobrancasExtras.DevolucaoPrevistaEfetiva(locacao.DataRetirada, locacao.DataDevolucaoPrevista);
            if (entradas.Count != 1 || saidas.Count != 1 || previsaoEfetiva <= locacao.DataRetirada)
                throw new BusinessException(ConstantsMessage.ErroCobrancasExtrasVistorias);
            int diarias = checked((int)decimal.Ceiling((previsaoEfetiva - locacao.DataRetirada).Ticks / (decimal)TimeSpan.TicksPerDay));
            SimularCobrancasExtrasVO parametros = new SimularCobrancasExtrasVO
            {
                PacoteKmTotal = configuracao.BaseFranquia == ConstantsMessage.CobrancasExtrasPorDiaria ? (long)configuracao.FranquiaKm * diarias : configuracao.FranquiaKm,
                ValorKmExcedente = configuracao.ValorKmExcedente, ValorTanqueCompleto = configuracao.ValorTanqueCompleto,
                ToleranciaAtrasoMinutos = configuracao.ToleranciaAtrasoMinutos, UnidadeAtraso = configuracao.UnidadeAtraso,
                FracionamentoAtraso = configuracao.FracionamentoAtraso, ValorUnidadeAtraso = configuracao.ValorUnidadeAtraso
            };
            ReturnSimulacaoCobrancasExtrasVO resultado = _calculadora.Calcular(locacao, entradas[0], saidas[0],
                saidas[0].Avarias.Where(x => x.DisabledAt == null).ToList(), parametros);
            resultado.Configuracao = _mapper.Map<ReturnConfiguracaoCobrancaExtraVO>(configuracao);
            resultado.DiariasPrevistas = diarias;
            return resultado;
        }
        catch (BusinessException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroSimularCobrancasExtras, GetType().ToString()); throw; }
    }

    private void AdicionarCobranca(ApuracaoCobrancaExtra apuracao, TipoCobrancaExtra tipo, decimal valor, string descricao, DateTime agora)
    {
        try
        {
            if (valor <= 0m) return;
            apuracao.Cobrancas.Add(new CobrancaExtra
            {
                IdLocacao = apuracao.IdLocacao, Tipo = tipo, Valor = valor, Descricao = descricao,
                DataLancamento = DateOnly.FromDateTime(agora), CreatedAt = agora, UpdatedAt = agora
            });
        }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    private ReturnApuracaoCobrancasExtrasVO LerSnapshot(ApuracaoCobrancaExtra apuracao)
    {
        try
        {
            if (apuracao.VersaoSnapshot != VersaoSnapshot) throw new BusinessException(ConstantsMessage.ErroApuracaoCobrancasExtras);
            SnapshotApuracao snapshot = JsonSerializer.Deserialize<SnapshotApuracao>(apuracao.SnapshotJson)
                ?? throw new BusinessException(ConstantsMessage.ErroApuracaoCobrancasExtras);
            return snapshot.Resultado;
        }
        catch (BusinessException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    private SnapshotApuracao CriarSnapshot(Locacao locacao, ReturnSimulacaoCobrancasExtrasVO calculo)
    {
        try
        {
            return new SnapshotApuracao
            {
                Resultado = new ReturnApuracaoCobrancasExtrasVO { Calculo = calculo },
                DataRetirada = locacao.DataRetirada, DataPrevista = locacao.DataDevolucaoPrevista,
                Vistorias = locacao.Vistorias.Where(x => x.DisabledAt == null).Select(x => new FatoVistoria
                {
                    IdVistoria = x.IdVistoria, DataHora = x.DataHora, Km = x.KmRegistrado, Nivel = x.NivelCombustivel,
                    ComparacaoRealizada = x.ComparacaoRealizada,
                    Avarias = x.Avarias.Where(a => a.DisabledAt == null).Select(a => new FatoAvaria
                    { IdAvaria = a.IdAvaria, IdAvariaEntrada = a.IdAvariaEntrada, Descricao = a.Descricao, ValorEstimado = a.ValorEstimado }).ToList()
                }).ToList()
            };
        }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroApuracaoCobrancasExtras, GetType().ToString()); throw; }
    }

    public sealed class SnapshotApuracao
    {
        public string? Origem { get; set; }
        public int? IdContratoLocacao { get; set; }
        public string? HashSha256 { get; set; }
        public ReturnApuracaoCobrancasExtrasVO Resultado { get; set; } = new ReturnApuracaoCobrancasExtrasVO();
        public DateTime DataRetirada { get; set; }
        public DateTime DataPrevista { get; set; }
        public List<FatoVistoria> Vistorias { get; set; } = new List<FatoVistoria>();
    }
    public sealed class FatoVistoria
    {
        public int IdVistoria { get; set; }
        public DateTime DataHora { get; set; }
        public int Km { get; set; }
        public decimal? Nivel { get; set; }
        public bool ComparacaoRealizada { get; set; }
        public List<FatoAvaria> Avarias { get; set; } = new List<FatoAvaria>();
    }
    public sealed class FatoAvaria
    {
        public int IdAvaria { get; set; }
        public int? IdAvariaEntrada { get; set; }
        public string Descricao { get; set; } = string.Empty;
        public decimal? ValorEstimado { get; set; }
    }
}
