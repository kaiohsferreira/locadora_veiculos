using AutoMapper;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.CobrancasExtras;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace AutoVia.Tests.CobrancasExtras;

/// <summary>
/// Totais do contexto da devolucao (TotaisDoContextoAsync) na visao da equipe da plataforma: so o snapshot da apuracao, ou nulos,
/// sem calcular e sem ler a configuracao. Fora da visao, o comportamento de hoje (calcula com a configuracao da locadora).
/// </summary>
public sealed class TotaisDoContextoVisaoTests
{
    private const int IdOperadora = 1;
    private const int IdLocacao = 10;
    private static readonly DateTime Inicio = new DateTime(2026, 11, 18, 8, 0, 0);
    private readonly FakeLogService _log = new FakeLogService();
    private readonly ContextoEmpresa _contexto;
    private readonly FakeCobrancasExtrasRepository _repository;
    private readonly FakeLocacaoRepository _locacoes = new FakeLocacaoRepository();
    private readonly ApuracaoCobrancasExtrasService _service;

    public TotaisDoContextoVisaoTests()
    {
        _contexto = new ContextoEmpresa(_log);
        _contexto.Definir(IdOperadora, 20, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);
        _repository = new FakeCobrancasExtrasRepository(_contexto);
        _locacoes.Adicionar(new Funcionario { IdFuncionario = 20, IdEmpresa = IdOperadora, Ativo = true });

        Locacao locacao = new Locacao
        {
            IdLocacao = IdLocacao, DataRetirada = Inicio, DataDevolucaoPrevista = Inicio.Date.AddDays(1), KmSaida = 100,
            Status = StatusLocacao.EM_ANDAMENTO, Veiculo = new Veiculo { IdVeiculo = 1, IdEmpresa = IdOperadora, IdCategoria = 1 }
        };
        locacao.Vistorias.Add(new Vistoria { IdVistoria = 1, IdLocacao = IdLocacao, Tipo = TipoVistoria.ENTRADA, DataHora = Inicio, KmRegistrado = 100, NivelCombustivel = 1m });
        locacao.Vistorias.Add(new Vistoria { IdVistoria = 2, IdLocacao = IdLocacao, Tipo = TipoVistoria.SAIDA, DataHora = Inicio.Date.AddDays(1).AddHours(10), KmRegistrado = 200, NivelCombustivel = 0.5m, ComparacaoRealizada = true });
        _repository.Locacoes.Add(locacao);

        ConfiguracaoCobrancaExtra config = new ConfiguracaoCobrancaExtra
        {
            IdConfiguracao = 1, IdCategoria = 1, IdEmpresa = IdOperadora, Versao = 1, Categoria = new Categoria { IdCategoria = 1, Nome = "Compacto" },
            BaseFranquia = ConstantsMessage.CobrancasExtrasTotal, FranquiaKm = 50, ValorKmExcedente = 2m,
            ValorTanqueCompleto = 200m, ToleranciaAtrasoMinutos = 30, UnidadeAtraso = ConstantsMessage.CobrancasExtrasHora,
            FracionamentoAtraso = ConstantsMessage.CobrancasExtrasProporcional, ValorUnidadeAtraso = 20m,
            BaseAvarias = ConstantsMessage.CobrancasExtrasEstimativaVistoria, UpdatedAt = Inicio
        };
        _repository.Configuracoes.Add(config);

        FakeContratoLocacaoRepository contratos = new FakeContratoLocacaoRepository(() => 1);
        contratos.Locacoes.Add(locacao);
        MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<CobrancasExtrasProfile>(), NullLoggerFactory.Instance);
        CobrancasExtrasService calculadora = new CobrancasExtrasService(_locacoes, new FakeVistoriaRepository(), new FakeVistoriaSaidaRepository(), _log);
        FakeRelogio relogio = new FakeRelogio(Inicio.AddDays(1).AddHours(5));
        _service = new ApuracaoCobrancasExtrasService(_repository, _locacoes, calculadora, _contexto, relogio, configuracao.CreateMapper(), _log, new FakePagamentoService(), contratos);
    }

    private static ApurarCobrancasExtrasVO Pedido() => new ApurarCobrancasExtrasVO { IdConfiguracao = 1, VersaoEsperada = 1 };

    [Fact]
    public async Task VisaoComSnapshot_DevolveOSnapshotDaApuracao()
    {
        ResultadoRegistroApuracaoVO registro = await _service.RegistrarAsync(IdLocacao, Pedido());
        Assert.True(registro.Criada);
        _contexto.DefinirVisaoPlataforma(null);

        TotaisContextoApuracaoRegistro totais = await _service.TotaisDoContextoAsync(IdLocacao);

        Assert.Equal(230m, totais.TotalExtras);
        Assert.Equal(1, totais.IdConfiguracao);
        Assert.Equal(1, totais.VersaoEsperada);
    }

    [Fact]
    public async Task VisaoSemSnapshot_DevolveNulosSemCalcularNemLerAConfiguracao()
    {
        _contexto.DefinirVisaoPlataforma(null);

        TotaisContextoApuracaoRegistro totais = await _service.TotaisDoContextoAsync(IdLocacao);

        Assert.Null(totais.TotalExtras);
        Assert.Null(totais.IdConfiguracao);
        Assert.Null(totais.VersaoEsperada);
    }

    [Fact]
    public async Task ForaDaVisaoSemSnapshot_CalculaComAConfiguracaoDaLocadora()
    {
        TotaisContextoApuracaoRegistro totais = await _service.TotaisDoContextoAsync(IdLocacao);

        Assert.Equal(230m, totais.TotalExtras);
        Assert.Equal(1, totais.IdConfiguracao);
    }
}
