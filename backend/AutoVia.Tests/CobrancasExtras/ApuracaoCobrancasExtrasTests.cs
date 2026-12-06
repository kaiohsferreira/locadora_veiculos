using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.CobrancasExtras;
using AutoVia.Communication.ViewObjects.Pagamento;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Core.Regras;
using AutoVia.Core.ServicesInterface;
using AutoVia.Communication.ViewObjects.Contratos;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace AutoVia.Tests.CobrancasExtras;

public sealed class ApuracaoCobrancasExtrasTests
{
    private static readonly DateTime Inicio = new DateTime(2026, 11, 18, 8, 0, 0);
    private readonly FakeLogService _log = new FakeLogService();
    private readonly ContextoEmpresa _contexto;
    private readonly FakeCobrancasExtrasRepository _repository;
    private readonly FakeLocacaoRepository _locacoes = new FakeLocacaoRepository();
    private readonly ApuracaoCobrancasExtrasService _service;
    private readonly ConfiguracoesCobrancasExtrasService _configService;
    private readonly Locacao _locacao;
    private readonly ConfiguracaoCobrancaExtra _config;
    private readonly FakeContratoLocacaoRepository _contratos = new FakeContratoLocacaoRepository(() => 1);
    private readonly FakePagamentoService _pagamentos = new FakePagamentoService();
    public ApuracaoCobrancasExtrasTests()
    {
        _contexto = new ContextoEmpresa(_log); _contexto.Definir(1, 20, CargoFuncionario.ADMINISTRADOR, false);
        _repository = new FakeCobrancasExtrasRepository(_contexto);
        _locacoes.Adicionar(new Funcionario { IdFuncionario = 20, IdEmpresa = 1, Ativo = true });
        _locacao = new Locacao { IdLocacao = 10, DataRetirada = Inicio, DataDevolucaoPrevista = Inicio.Date.AddDays(1), KmSaida = 100,
            Status = StatusLocacao.EM_ANDAMENTO, Veiculo = new Veiculo { IdVeiculo = 1, IdEmpresa = 1, IdCategoria = 1 } };
        _locacao.Vistorias.Add(new Vistoria { IdVistoria = 1, IdLocacao = 10, Tipo = TipoVistoria.ENTRADA, DataHora = Inicio, KmRegistrado = 100, NivelCombustivel = 1m });
        _locacao.Vistorias.Add(new Vistoria { IdVistoria = 2, IdLocacao = 10, Tipo = TipoVistoria.SAIDA, DataHora = Inicio.Date.AddDays(1).AddHours(10), KmRegistrado = 200, NivelCombustivel = 0.5m, ComparacaoRealizada = true });
        _repository.Locacoes.Add(_locacao);
        _contratos.Locacoes.Add(_locacao);
        _config = new ConfiguracaoCobrancaExtra
        {
            IdConfiguracao = 1, IdCategoria = 1, IdEmpresa = 1, Versao = 1, Categoria = new Categoria { IdCategoria = 1, Nome = "Compacto" },
            BaseFranquia = ConstantsMessage.CobrancasExtrasTotal, FranquiaKm = 50, ValorKmExcedente = 2m,
            ValorTanqueCompleto = 200m, ToleranciaAtrasoMinutos = 30, UnidadeAtraso = ConstantsMessage.CobrancasExtrasHora,
            FracionamentoAtraso = ConstantsMessage.CobrancasExtrasProporcional, ValorUnidadeAtraso = 20m,
            BaseAvarias = ConstantsMessage.CobrancasExtrasEstimativaVistoria, UpdatedAt = Inicio
        };
        _repository.Configuracoes.Add(_config);
        MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<CobrancasExtrasProfile>(), NullLoggerFactory.Instance);
        CobrancasExtrasService calculadora = new CobrancasExtrasService(_locacoes, new FakeVistoriaRepository(), new FakeVistoriaSaidaRepository(), _log);
        FakeRelogio relogio = new FakeRelogio(Inicio.AddDays(1).AddHours(5));
        _service = new ApuracaoCobrancasExtrasService(_repository, _locacoes, calculadora, _contexto, relogio, configuracao.CreateMapper(), _log, _pagamentos, _contratos);
        FakeCategoriaRepository categorias = new FakeCategoriaRepository(); categorias.Adicionar(_config.Categoria);
        _configService = new ConfiguracoesCobrancasExtrasService(_repository, categorias, _contexto, relogio, configuracao.CreateMapper(), _log);
    }
    private static ApurarCobrancasExtrasVO Pedido() => new ApurarCobrancasExtrasVO { IdConfiguracao = 1, VersaoEsperada = 1 };
    private static ConfiguracaoCobrancaExtraVO Valores() => new ConfiguracaoCobrancaExtraVO
    {
        IdCategoria = 1, BaseFranquia = ConstantsMessage.CobrancasExtrasTotal, FranquiaKm = 50, ValorKmExcedente = 2m,
        ValorTanqueCompleto = 200m, ToleranciaAtrasoMinutos = 30, UnidadeAtraso = ConstantsMessage.CobrancasExtrasHora,
        FracionamentoAtraso = ConstantsMessage.CobrancasExtrasProporcional, ValorUnidadeAtraso = 20m,
        BaseAvarias = ConstantsMessage.CobrancasExtrasEstimativaVistoria, VersaoEsperada = 1
    };

    [Fact]
    public async Task AtrasoCombustivelEKmGeramExatamenteTresLancamentosSemTotalManual()
    {
        ReturnSimulacaoCobrancasExtrasVO previa = await _service.SimularAsync(10);
        Assert.Empty(_repository.Apuracoes);
        ResultadoRegistroApuracaoVO registro = await _service.RegistrarAsync(10, Pedido());
        Assert.True(registro.Criada); Assert.Equal(230m, registro.Apuracao.Total);
        Assert.Equal(previa.Total, registro.Apuracao.Total); Assert.Equal(3, registro.Apuracao.Cobrancas.Count);
        Assert.Equal(new[] { "KM_EXCEDENTE", "COMBUSTIVEL", "ATRASO" }.Order(), registro.Apuracao.Cobrancas.Select(x => x.Tipo).Order());
        Assert.All(registro.Apuracao.Cobrancas, x => { Assert.True(x.IdCobranca > 0); Assert.True(x.Valor > 0); });
        Assert.Equal(registro.Apuracao.Total, registro.Apuracao.Cobrancas.Sum(x => x.Valor));
        Assert.False(registro.Apuracao.Calculo.Provisorio); Assert.False(registro.Apuracao.Simulacao);
        Assert.Null(_locacao.ValorTotal); Assert.Null(_locacao.DataDevolucaoEfetiva); Assert.Null(_locacao.KmChegada);
        Assert.Equal(StatusLocacao.EM_ANDAMENTO, _locacao.Status);
        Assert.Equal(0, _locacoes.ChamadasStartFromReserva);
        Assert.Equal(new DateTime(2026, 11, 19, 8, 0, 0), registro.Apuracao.Calculo.Atraso.DataPrevista);
        Assert.Equal("19/11/2026 08:00", registro.Apuracao.Calculo.Atraso.DataPrevistaStr);
        Assert.Equal(1, _pagamentos.Chamadas);
        LancarPagamentoVO lancamento = _pagamentos.Lancamentos.Single();
        Assert.Equal(10, lancamento.IdLocacao);
        Assert.Equal(TipoPagamento.COBRANCA_EXTRA.ToString(), lancamento.Tipo);
        Assert.Equal(230m, lancamento.Valor);
        Assert.Equal(new DateOnly(2026, 11, 19), lancamento.DataVencimento);
        Assert.Equal(1, registro.Apuracao.IdPagamentoLancado);
    }

    [Fact]
    public async Task ComAvariaNovaGeraQuatroEReplayPermaneceImutavelAposAlteracoes()
    {
        _locacao.Vistorias[1].Avarias.Add(new Avaria { IdAvaria = 4, IdVistoria = 2, Descricao = "Nova avaria", ValorEstimado = 30m });
        ResultadoRegistroApuracaoVO primeira = await _service.RegistrarAsync(10, Pedido());
        Assert.Equal(4, primeira.Apuracao.Cobrancas.Count); Assert.Equal(260m, primeira.Apuracao.Total);
        Assert.Equal(260m, _pagamentos.Lancamentos.Single().Valor); Assert.Equal(1, primeira.Apuracao.IdPagamentoLancado);
        string esperado = JsonSerializer.Serialize(primeira.Apuracao);
        _config.DisabledAt = Inicio; _config.ValorKmExcedente = 99m;
        _locacao.Status = StatusLocacao.FINALIZADA; _locacao.Vistorias[1].Avarias[0].ValorEstimado = 800m;
        ResultadoRegistroApuracaoVO repetida = await _service.RegistrarAsync(10, Pedido());
        Assert.False(repetida.Criada); Assert.Equal(esperado, JsonSerializer.Serialize(repetida.Apuracao));
        Assert.Equal(1, _pagamentos.Chamadas); Assert.Equal(1, repetida.Apuracao.IdPagamentoLancado);
        Assert.Equal(esperado, JsonSerializer.Serialize(await _service.BuscarAsync(10)));
        Assert.Equal(1, _repository.Insercoes);
        Assert.Contains("DataRetirada", _repository.Apuracoes[0].SnapshotJson);
        Assert.Equal(1, _pagamentos.Chamadas);
        Assert.Contains("ComparacaoRealizada", _repository.Apuracoes[0].SnapshotJson);
    }

    [Fact]
    public async Task ZeroPersisteApuracaoSemCobrancasEReplayNaoRecalcula()
    {
        _config.FranquiaKm = 1000; _config.ToleranciaAtrasoMinutos = 999; _locacao.Vistorias[1].NivelCombustivel = 1m;
        ResultadoRegistroApuracaoVO primeira = await _service.RegistrarAsync(10, Pedido());
        Assert.Equal(0m, primeira.Apuracao.Total); Assert.Empty(primeira.Apuracao.Cobrancas); Assert.Single(_repository.Apuracoes);
        Assert.Null(primeira.Apuracao.IdPagamentoLancado); Assert.Empty(_pagamentos.Lancamentos);
        _locacao.Vistorias.Clear(); _config.DisabledAt = Inicio;
        ResultadoRegistroApuracaoVO repetida = await _service.RegistrarAsync(10, Pedido());
        Assert.False(repetida.Criada); Assert.Equal(0m, repetida.Apuracao.Total); Assert.Empty(repetida.Apuracao.Cobrancas);
    }

    [Fact]
    public async Task VersaoObsoletaEConflitoManualNaoPersistem()
    {
        _config.Versao = 2;
        await Assert.ThrowsAsync<BusinessException>(() => _service.RegistrarAsync(10, Pedido()));
        _config.Versao = 1; _repository.ConflitoManual = true;
        await Assert.ThrowsAsync<BusinessException>(() => _service.RegistrarAsync(10, Pedido()));
        Assert.Empty(_repository.Apuracoes); Assert.Equal(0, _repository.Insercoes); Assert.Equal(0, _pagamentos.Chamadas);
    }

    [Fact]
    public async Task SemConfiguracaoOuFuncionarioOuStatusValidoNaoPersiste()
    {
        _config.DisabledAt = Inicio;
        await Assert.ThrowsAsync<BusinessException>(() => _service.SimularAsync(10));
        _config.DisabledAt = null; _locacao.Status = StatusLocacao.FINALIZADA;
        await Assert.ThrowsAsync<BusinessException>(() => _service.RegistrarAsync(10, Pedido()));
        _locacao.Status = StatusLocacao.EM_ANDAMENTO; _contexto.Definir(1, 999, CargoFuncionario.ATENDENTE, false);
        await Assert.ThrowsAsync<BusinessException>(() => _service.RegistrarAsync(10, Pedido()));
        Assert.Empty(_repository.Apuracoes);
    }

    [Fact]
    public async Task StatusAtrasadaAceitaApuracao()
    {
        _locacao.Status = StatusLocacao.ATRASADA;
        ResultadoRegistroApuracaoVO registro = await _service.RegistrarAsync(10, Pedido());
        Assert.True(registro.Criada);
        Assert.Equal(StatusLocacao.ATRASADA, _locacao.Status);
    }

    [Fact]
    public async Task FalhaNaSegundaGravacaoReverteApuracaoECobrancasNoContratoDoFake()
    {
        _repository.FalharSnapshot = true;
        await Assert.ThrowsAsync<InvalidOperationException>(() => _service.RegistrarAsync(10, Pedido()));
        Assert.Empty(_repository.Apuracoes); Assert.NotEmpty(_log.Entries);
        Assert.Null(_locacao.ValorTotal); Assert.Equal(StatusLocacao.EM_ANDAMENTO, _locacao.Status);
    }

    [Fact]
    public async Task RequisicoesConcorrentesGeramUmRegistro()
    {
        ResultadoRegistroApuracaoVO[] resultados = await Task.WhenAll(_service.RegistrarAsync(10, Pedido()), _service.RegistrarAsync(10, Pedido()));
        Assert.Single(resultados, x => x.Criada); Assert.Single(_repository.Apuracoes); Assert.Equal(1, _repository.Insercoes);
        Assert.Equal(1, _pagamentos.Chamadas); Assert.Single(_pagamentos.Lancamentos);
    }

    [Fact]
    public async Task EmpresaDiferenteNaoConsultaNemRegistraHistorico()
    {
        await _service.RegistrarAsync(10, Pedido()); _contexto.Definir(2, 20, CargoFuncionario.ADMINISTRADOR, false);
        await Assert.ThrowsAsync<NotFoundException>(() => _service.BuscarAsync(10));
        await Assert.ThrowsAsync<NotFoundException>(() => _service.RegistrarAsync(10, Pedido()));
        await Assert.ThrowsAsync<NotFoundException>(() => _configService.BuscarAsync(1));
        Assert.Equal(1, _pagamentos.Chamadas);
        Assert.Equal(1, _repository.Insercoes);
    }

    [Fact]
    public async Task FalhaNoLancamentoDoPagamentoDesfazAApuracao()
    {
        _pagamentos.FalharLancamento = true;
        await Assert.ThrowsAsync<InvalidOperationException>(() => _service.RegistrarAsync(10, Pedido()));
        Assert.Empty(_repository.Apuracoes); Assert.Equal(1, _pagamentos.Chamadas); Assert.Empty(_pagamentos.Lancamentos);
        Assert.Null(_locacao.ValorTotal); Assert.Equal(StatusLocacao.EM_ANDAMENTO, _locacao.Status);
    }

    [Fact]
    public async Task ApuracaoGravadaAntesDaMudancaLeSemPagamentoNemPrevisaoERepeticaoNaoLanca()
    {
        await _service.RegistrarAsync(10, Pedido());
        JsonObject snapshot = (JsonObject)JsonNode.Parse(_repository.Apuracoes[0].SnapshotJson)!;
        JsonObject resultado = snapshot["Resultado"]!.AsObject();
        resultado.Remove("IdPagamentoLancado");
        JsonObject atraso = resultado["Calculo"]!["Atraso"]!.AsObject();
        atraso.Remove("DataPrevista");
        atraso["DataPrevistaStr"] = "19/11/2026 00:00";
        _repository.Apuracoes[0].SnapshotJson = snapshot.ToJsonString();
        ReturnApuracaoCobrancasExtrasVO lida = await _service.BuscarAsync(10);
        Assert.Null(lida.IdPagamentoLancado); Assert.Null(lida.Calculo.Atraso.DataPrevista);
        Assert.Equal("19/11/2026 00:00", lida.Calculo.Atraso.DataPrevistaStr);
        ResultadoRegistroApuracaoVO repetida = await _service.RegistrarAsync(10, Pedido());
        Assert.False(repetida.Criada); Assert.Null(repetida.Apuracao.IdPagamentoLancado);
        Assert.Equal(1, _pagamentos.Chamadas); Assert.Empty(_log.Entries);
    }

    [Fact]
    public async Task FranquiaPorDiariaUsaSomentePrazoPrevistoESuportaLong()
    {
        _config.BaseFranquia = ConstantsMessage.CobrancasExtrasPorDiaria; _config.FranquiaKm = int.MaxValue;
        _locacao.DataDevolucaoPrevista = Inicio.Date.AddDays(2); _locacao.Vistorias[1].DataHora = Inicio.AddHours(80);
        ReturnSimulacaoCobrancasExtrasVO resultado = await _service.SimularAsync(10);
        Assert.Equal(2, resultado.DiariasPrevistas); Assert.Equal((long)int.MaxValue * 2, resultado.Quilometragem.PacoteKmTotal);
    }

    [Fact]
    public async Task CadastroDuplicadoVersaoEExclusaoLogica()
    {
        await Assert.ThrowsAsync<BusinessException>(() => _configService.InserirAsync(Valores()));
        ConfiguracaoCobrancaExtraVO valores = Valores(); valores.VersaoEsperada = 99;
        await Assert.ThrowsAsync<BusinessException>(() => _configService.AtualizarAsync(1, valores));
        Assert.Equal(1, _config.Versao); valores.VersaoEsperada = 1; valores.ValorKmExcedente = 3m;
        await _configService.AtualizarAsync(1, valores); Assert.Equal(2, _config.Versao); Assert.Equal(3m, _config.ValorKmExcedente);
        await _configService.DesativarAsync(1); Assert.NotNull(_config.DisabledAt); Assert.Single(_repository.Configuracoes);
        ReturnConfiguracaoCobrancaExtraVO nova = await _configService.InserirAsync(Valores());
        Assert.Equal(1, nova.Versao); Assert.Equal(2, _repository.Configuracoes.Count);
    }

    private ContratoLocacao AssinarTabela(int versaoDocumento = 2, bool semTabela = false)
    {
        ContratoDocumentoVO documento = RegrasContratoLocacao.MontarDocumento(new Empresa(), _locacao, new Cliente(),
            _locacao.Veiculo, _locacao.Vistorias[0], semTabela ? null : _config);
        documento.VersaoDocumento = versaoDocumento;
        if (versaoDocumento == 1) documento.TabelaCobrancas!.IdConfiguracao = null;
        string json = JsonSerializer.Serialize(documento, ConstantsValues.ContratoOpcoesJson);
        ContratoLocacao contrato = new ContratoLocacao
        {
            IdContratoLocacao = 42, IdLocacao = 10, DocumentoJson = json, HashSha256 = RegrasContratoLocacao.CalcularHashSha256(json)
        };
        _contratos.Contratos.Add(contrato);
        return contrato;
    }

    [Fact]
    public async Task ContratoV2PreservaTodasTarifasEVersaoAposAlteracaoEDesativacaoEmTodosCaminhos()
    {
        ContratoLocacao contrato = AssinarTabela();
        string original = contrato.DocumentoJson;
        _config.ValorKmExcedente = 99m; _config.ValorTanqueCompleto = 999m; _config.ValorUnidadeAtraso = 999m;
        _config.FranquiaKm = 999; _config.ToleranciaAtrasoMinutos = 999; _config.Versao = 2; _config.Disable();
        ReturnSimulacaoCobrancasExtrasVO simulacao = await _service.SimularAsync(10);
        Assert.Equal(230m, simulacao.Total);
        Assert.Equal(2m, simulacao.Configuracao.ValorKmExcedente);
        Assert.Equal(1, simulacao.Configuracao.Versao);
        TotaisContextoApuracaoRegistro contexto = await _service.TotaisDoContextoAsync(10);
        Assert.Equal(simulacao.Total, contexto.TotalExtras);
        Assert.Equal(1, contexto.IdConfiguracao); Assert.Equal(1, contexto.VersaoEsperada);
        PreValidacaoEncerramentoRegistro pre = await _service.TotalParaEncerramentoAsync(10, 1, 1);
        Assert.Equal(simulacao.Total, pre.Total);
        ResultadoRegistroApuracaoVO gravada = await _service.RegistrarAsync(10, Pedido());
        Assert.Equal(simulacao.Total, gravada.Apuracao.Total);
        Assert.Equal(original, contrato.DocumentoJson);
        using JsonDocument snapshot = JsonDocument.Parse(_repository.Apuracoes[0].SnapshotJson);
        Assert.Equal(ConstantsMessage.OrigemCobrancasContrato, snapshot.RootElement.GetProperty("Origem").GetString());
        Assert.Equal(42, snapshot.RootElement.GetProperty("IdContratoLocacao").GetInt32());
        Assert.Equal(contrato.HashSha256, snapshot.RootElement.GetProperty("HashSha256").GetString());
    }

    [Fact]
    public async Task LegadoV1UnicoExatoIncluiDesativada()
    {
        AssinarTabela(1); _config.Disable();
        Assert.Equal(230m, (await _service.SimularAsync(10)).Total);
    }

    [Fact]
    public async Task ContratoV1ComDuasCandidatasUsaAAtivaEOsValoresAssinados()
    {
        AssinarTabela(1);
        ConfiguracaoCobrancaExtra duplicada = JsonSerializer.Deserialize<ConfiguracaoCobrancaExtra>(JsonSerializer.Serialize(_config))!;
        duplicada.IdConfiguracao = 2; duplicada.DisabledAt = Inicio; _repository.Configuracoes.Add(duplicada);
        ReturnSimulacaoCobrancasExtrasVO simulacao = await _service.SimularAsync(10);
        Assert.Equal(230m, simulacao.Total);
        Assert.Equal(1, simulacao.Configuracao.IdConfiguracao);
    }

    [Fact]
    public async Task ContratoV1ComPoliticaEditadaNoLugarUsaOsValoresAssinadosNosQuatroCaminhos()
    {
        ContratoLocacao contrato = AssinarTabela(1);
        _config.ValorKmExcedente = 99m; _config.Versao = 2;
        ReturnSimulacaoCobrancasExtrasVO simulacao = await _service.SimularAsync(10);
        Assert.Equal(230m, simulacao.Total);
        Assert.Equal(2m, simulacao.Configuracao.ValorKmExcedente);
        Assert.Equal(1, simulacao.Configuracao.Versao);
        Assert.Equal(1, simulacao.Configuracao.IdConfiguracao);
        Assert.Equal(StaticMethods.FormateDateTimeToPTBR(Inicio), simulacao.Configuracao.UpdatedAtStr);
        TotaisContextoApuracaoRegistro contexto = await _service.TotaisDoContextoAsync(10);
        Assert.Equal(230m, contexto.TotalExtras); Assert.Equal(1, contexto.IdConfiguracao); Assert.Equal(1, contexto.VersaoEsperada);
        Assert.Equal(230m, (await _service.TotalParaEncerramentoAsync(10, 1, 1)).Total);
        ResultadoRegistroApuracaoVO gravada = await _service.RegistrarAsync(10, Pedido());
        Assert.True(gravada.Criada);
        Assert.Equal(230m, gravada.Apuracao.Total);
        using JsonDocument snapshot = JsonDocument.Parse(_repository.Apuracoes[0].SnapshotJson);
        Assert.Equal(ConstantsMessage.OrigemCobrancasContrato, snapshot.RootElement.GetProperty("Origem").GetString());
        Assert.Equal(42, snapshot.RootElement.GetProperty("IdContratoLocacao").GetInt32());
        Assert.Equal(contrato.HashSha256, snapshot.RootElement.GetProperty("HashSha256").GetString());
    }

    [Fact]
    public async Task ContratoV1ComPoliticaAntigaDesativadaSemEdicaoEOutraAtivaDepoisUsaAAntigaPelaCorrespondenciaUnica()
    {
        AssinarTabela(1);
        _config.Disable();
        ConfiguracaoCobrancaExtra nova = JsonSerializer.Deserialize<ConfiguracaoCobrancaExtra>(JsonSerializer.Serialize(_config))!;
        nova.IdConfiguracao = 2; nova.DisabledAt = null; nova.ValorKmExcedente = 3m; _repository.Configuracoes.Add(nova);
        ReturnSimulacaoCobrancasExtrasVO simulacao = await _service.SimularAsync(10);
        Assert.Equal(230m, simulacao.Total);
        Assert.Equal(2m, simulacao.Configuracao.ValorKmExcedente);
        Assert.Equal(1, simulacao.Configuracao.IdConfiguracao);
        Assert.Equal(1, simulacao.Configuracao.Versao);
    }

    [Fact]
    public async Task ContratoV1ComPoliticaEditadaDepoisDesativadaEOutraAtivaDepoisUsaAAtivaEOsValoresAssinados()
    {
        AssinarTabela(1);
        _config.ValorKmExcedente = 99m; _config.Versao = 2; _config.Disable();
        ConfiguracaoCobrancaExtra nova = JsonSerializer.Deserialize<ConfiguracaoCobrancaExtra>(JsonSerializer.Serialize(_config))!;
        nova.IdConfiguracao = 2; nova.DisabledAt = null; nova.ValorKmExcedente = 3m; nova.Versao = 1; _repository.Configuracoes.Add(nova);
        ReturnSimulacaoCobrancasExtrasVO simulacao = await _service.SimularAsync(10);
        Assert.Equal(230m, simulacao.Total);
        Assert.Equal(2m, simulacao.Configuracao.ValorKmExcedente);
        Assert.Equal(2, simulacao.Configuracao.IdConfiguracao);
        Assert.Equal(1, simulacao.Configuracao.Versao);
    }

    [Fact]
    public async Task ContratoV1SoComLinhasDesativadasSemCorrespondenciaUsaAMaisRecenteEOsValoresAssinados()
    {
        AssinarTabela(1);
        _config.ValorKmExcedente = 99m; _config.Versao = 2; _config.Disable();
        ConfiguracaoCobrancaExtra nova = JsonSerializer.Deserialize<ConfiguracaoCobrancaExtra>(JsonSerializer.Serialize(_config))!;
        nova.IdConfiguracao = 2; nova.ValorKmExcedente = 3m; nova.Versao = 1; _repository.Configuracoes.Add(nova);
        ReturnSimulacaoCobrancasExtrasVO simulacao = await _service.SimularAsync(10);
        Assert.Equal(230m, simulacao.Total);
        Assert.Equal(2m, simulacao.Configuracao.ValorKmExcedente);
        Assert.Equal(2, simulacao.Configuracao.IdConfiguracao);
    }

    [Fact]
    public async Task LegadoV1SemCorrespondenciaESemConfiguracaoAtualRecusaComoSempre()
    {
        AssinarTabela(1);
        _repository.Configuracoes.Clear();
        BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => _service.SimularAsync(10));
        Assert.Equal(ConstantsMessage.ErroConfiguracaoCobrancasExtrasObrigatoria, erro.Message);
    }

    /// <summary>Refaz o hash do texto alterado de proposito: estes testes miram a regra de leitura, nao a conferencia de adulteracao.</summary>
    private static void RecalcularHash(ContratoLocacao contrato)
    {
        contrato.HashSha256 = RegrasContratoLocacao.CalcularHashSha256(contrato.DocumentoJson);
    }

    [Theory]
    [InlineData("franquiaKm")]
    [InlineData("valorKmExcedenteStr")]
    [InlineData("idConfiguracao")]
    [InlineData("baseFranquia")]
    public async Task CampoObrigatorioAusenteComHashConferidoRecusaComErroDeTabela(string campo)
    {
        ContratoLocacao contrato = AssinarTabela();
        JsonObject documento = JsonNode.Parse(contrato.DocumentoJson)!.AsObject();
        documento["tabelaCobrancas"]!.AsObject().Remove(campo);
        contrato.DocumentoJson = documento.ToJsonString();
        RecalcularHash(contrato);
        await ConferirRecusaTabelaEmTodosCaminhosAsync();
    }

    [Fact]
    public async Task TabelaAusenteComHashConferidoUsaConfiguracaoAtualSemRecusar()
    {
        AssinarTabela(semTabela: true);
        ReturnSimulacaoCobrancasExtrasVO simulacao = await _service.SimularAsync(10);
        Assert.Equal(230m, simulacao.Total);
        Assert.Equal(2m, simulacao.Configuracao.ValorKmExcedente);
        ResultadoRegistroApuracaoVO gravada = await _service.RegistrarAsync(10, Pedido());
        Assert.Equal(230m, gravada.Apuracao.Total);
        using JsonDocument snapshot = JsonDocument.Parse(_repository.Apuracoes[0].SnapshotJson);
        Assert.Equal(ConstantsMessage.OrigemCobrancasConfiguracaoAtual, snapshot.RootElement.GetProperty("Origem").GetString());
        Assert.Equal(JsonValueKind.Null, snapshot.RootElement.GetProperty("IdContratoLocacao").ValueKind);
        Assert.Equal(JsonValueKind.Null, snapshot.RootElement.GetProperty("HashSha256").ValueKind);
    }

    [Fact]
    public async Task SemTabelaSemConfiguracaoAtualRecusaComoSempre()
    {
        AssinarTabela(semTabela: true);
        _repository.Configuracoes.Clear();
        BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => _service.SimularAsync(10));
        Assert.Equal(ConstantsMessage.ErroConfiguracaoCobrancasExtrasObrigatoria, erro.Message);
    }

    [Fact]
    public async Task TabelaRemovidaSemRecalcularHashEhDocumentoAdulteradoERecusa()
    {
        ContratoLocacao contrato = AssinarTabela();
        JsonObject documento = JsonNode.Parse(contrato.DocumentoJson)!.AsObject();
        documento.Remove("tabelaCobrancas");
        contrato.DocumentoJson = documento.ToJsonString();
        await ConferirRecusaTabelaEmTodosCaminhosAsync();
    }

    [Theory]
    [InlineData("texto sem numero")]
    [InlineData("R$ 0,00")]
    [InlineData("-R$ 1,00")]
    [InlineData("R$ 100.000.000,00")]
    public async Task TarifaInvalidaNaoInventaPreco(string tarifa)
    {
        ContratoLocacao contrato = AssinarTabela();
        JsonObject documento = JsonNode.Parse(contrato.DocumentoJson)!.AsObject();
        documento["tabelaCobrancas"]!["valorKmExcedenteStr"] = tarifa;
        contrato.DocumentoJson = documento.ToJsonString();
        RecalcularHash(contrato);
        await ConferirRecusaTabelaEmTodosCaminhosAsync();
    }

    [Fact]
    public async Task TarifaComOutraFormatacaoDoMesmoNumeroEhLida()
    {
        ContratoLocacao contrato = AssinarTabela();
        JsonObject documento = JsonNode.Parse(contrato.DocumentoJson)!.AsObject();
        documento["tabelaCobrancas"]!["valorKmExcedenteStr"] = "R$1,5";
        contrato.DocumentoJson = documento.ToJsonString();
        RecalcularHash(contrato);
        ReturnSimulacaoCobrancasExtrasVO simulacao = await _service.SimularAsync(10);
        Assert.Equal(1.5m, simulacao.Configuracao.ValorKmExcedente);
    }

    private async Task ConferirRecusaTabelaEmTodosCaminhosAsync()
    {
        BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => _service.SimularAsync(10));
        Assert.Equal(ConstantsMessage.ErroTabelaCobrancasContrato, erro.Message);
        await Assert.ThrowsAsync<BusinessException>(() => _service.TotalParaEncerramentoAsync(10, 1, 1));
        await Assert.ThrowsAsync<BusinessException>(() => _service.RegistrarAsync(10, Pedido()));
        TotaisContextoApuracaoRegistro contexto = await _service.TotaisDoContextoAsync(10);
        Assert.Null(contexto.TotalExtras); Assert.Null(contexto.IdConfiguracao); Assert.Null(contexto.VersaoEsperada);
        Assert.Empty(_repository.Apuracoes); Assert.Equal(0, _pagamentos.Chamadas);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ApuracaoGravadaInclusiveZeroVenceContratoInvalidoESemConfiguracao(bool zero)
    {
        if (zero) { _config.FranquiaKm = 1000; _config.ToleranciaAtrasoMinutos = 999; _locacao.Vistorias[1].NivelCombustivel = 1m; }
        ResultadoRegistroApuracaoVO primeira = await _service.RegistrarAsync(10, Pedido());
        string snapshotOriginal = _repository.Apuracoes[0].SnapshotJson;
        ContratoLocacao contrato = AssinarTabela(); contrato.DocumentoJson = "{}";
        _repository.Configuracoes.Clear(); _locacao.Vistorias.Clear();
        Assert.Equal(primeira.Apuracao.Total, (await _service.SimularAsync(10)).Total);
        TotaisContextoApuracaoRegistro contexto = await _service.TotaisDoContextoAsync(10);
        Assert.Equal(primeira.Apuracao.Total, contexto.TotalExtras); Assert.Equal(1, contexto.IdConfiguracao);
        Assert.Equal(primeira.Apuracao.Total, (await _service.TotalParaEncerramentoAsync(10, 99, 99)).Total);
        Assert.False((await _service.RegistrarAsync(10, Pedido())).Criada);
        Assert.Equal(snapshotOriginal, _repository.Apuracoes[0].SnapshotJson);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(2)]
    public async Task ContratoV2ReferenciaInexistenteOuForaDoEscopoRecusaSemFallback(int caso)
    {
        ContratoLocacao contrato = AssinarTabela();
        if (caso == 0)
        {
            JsonObject documento = JsonNode.Parse(contrato.DocumentoJson)!.AsObject();
            documento["tabelaCobrancas"]!["idConfiguracao"] = 999;
            contrato.DocumentoJson = documento.ToJsonString();
            RecalcularHash(contrato);
        }
        else if (caso == 1) _config.IdEmpresa = 2;
        else _config.IdCategoria = 2;

        await ConferirRecusaTabelaEmTodosCaminhosAsync();
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ContratoVersaoNaoSuportadaOuTipoJsonIncorretoRecusaSemFallback(bool tipoIncorreto)
    {
        ContratoLocacao contrato = AssinarTabela();
        JsonObject documento = JsonNode.Parse(contrato.DocumentoJson)!.AsObject();
        if (tipoIncorreto) documento["tabelaCobrancas"]!["franquiaKm"] = "50";
        else documento["versaoDocumento"] = 99;
        contrato.DocumentoJson = documento.ToJsonString();
        RecalcularHash(contrato);

        await ConferirRecusaTabelaEmTodosCaminhosAsync();
    }

    [Fact]
    public async Task DocumentoReordenadoPeloBancoNaoConfereHashERecusaComErroDeTabela()
    {
        ContratoLocacao contrato = AssinarTabela();
        string hashAssinado = contrato.HashSha256;
        JsonObject documento = JsonNode.Parse(contrato.DocumentoJson)!.AsObject();
        JsonObject tabelaReordenada = new JsonObject();
        foreach (KeyValuePair<string, JsonNode?> campo in documento["tabelaCobrancas"]!.AsObject().Reverse())
            tabelaReordenada.Add(campo.Key, campo.Value?.DeepClone());
        documento["tabelaCobrancas"] = tabelaReordenada;
        JsonObject documentoReordenado = new JsonObject();
        foreach (KeyValuePair<string, JsonNode?> campo in documento.Reverse())
            documentoReordenado.Add(campo.Key, campo.Value?.DeepClone());
        string textoAlterado = documentoReordenado.ToJsonString(new JsonSerializerOptions { WriteIndented = true });
        Assert.NotEqual(hashAssinado, RegrasContratoLocacao.CalcularHashSha256(textoAlterado));
        contrato.DocumentoJson = textoAlterado;

        ContratoLocacaoService contratos = new ContratoLocacaoService(_contratos, new FakeVistoriaRepository(), _repository,
            _contexto, new FakeRelogio(Inicio.AddDays(1)), _log);
        ReturnContratoLocacaoVO assinado = await contratos.ObterAsync(10);
        Assert.Equal(hashAssinado, assinado.HashSha256);
        Assert.Null(assinado.HashDocumentoPendenteSha256);
        await ConferirRecusaTabelaEmTodosCaminhosAsync();
        Assert.Equal(textoAlterado, contrato.DocumentoJson);
        Assert.Equal(hashAssinado, contrato.HashSha256);
    }

    [Fact]
    public async Task LigacaoLidaDoSnapshotRealEhOIdentificadorLancadoPelaApuracao()
    {
        ResultadoRegistroApuracaoVO registro = await _service.RegistrarAsync(10, Pedido());
        Assert.NotNull(registro.Apuracao.IdPagamentoLancado);
        Assert.Equal(registro.Apuracao.IdPagamentoLancado, LigacaoApuracaoSnapshot.LerIdPagamentoLancado(_repository.Apuracoes[0].SnapshotJson));
    }

    [Fact]
    public async Task LigacaoGravadaEmSnapshotRealSemLigacaoEIdentificadoLidoEServicoContinuaLendoOSnapshotInteiro()
    {
        await _service.RegistrarAsync(10, Pedido());
        JsonObject snapshot = (JsonObject)JsonNode.Parse(_repository.Apuracoes[0].SnapshotJson)!;
        snapshot["Resultado"]!.AsObject().Remove("IdPagamentoLancado");
        _repository.Apuracoes[0].SnapshotJson = snapshot.ToJsonString();
        Assert.Null(LigacaoApuracaoSnapshot.LerIdPagamentoLancado(_repository.Apuracoes[0].SnapshotJson));

        string? gravado = LigacaoApuracaoSnapshot.GravarIdPagamentoLancado(_repository.Apuracoes[0].SnapshotJson, 77);
        Assert.NotNull(gravado);
        _repository.Apuracoes[0].SnapshotJson = gravado!;

        Assert.Equal(77, LigacaoApuracaoSnapshot.LerIdPagamentoLancado(gravado!));
        ReturnApuracaoCobrancasExtrasVO lida = await _service.BuscarAsync(10);
        Assert.Equal(77, lida.IdPagamentoLancado);
        Assert.Equal(230m, lida.Total);
        Assert.Equal(3, lida.Cobrancas.Count);
    }

    [Fact]
    public void SnapshotSemObjetoResultadoNaoRecebeLigacaoERetornaNulo()
    {
        Assert.Null(LigacaoApuracaoSnapshot.GravarIdPagamentoLancado("{}", 5));
        Assert.Null(LigacaoApuracaoSnapshot.LerIdPagamentoLancado("{}"));
        Assert.Null(LigacaoApuracaoSnapshot.GravarIdPagamentoLancado("null", 5));
        Assert.Null(LigacaoApuracaoSnapshot.LerIdPagamentoLancado("null"));
    }
}
