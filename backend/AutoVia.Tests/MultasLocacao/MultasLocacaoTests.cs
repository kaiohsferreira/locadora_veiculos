using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.MultasLocacao;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Communication.Multas;
using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Multas;
using AutoVia.Integrations.Interfaces;
using AutoVia.Integrations.Services.Multas;
using AutoVia.Tests.Fakes;
using AutoVia.Tests.Integrations.Google;
using FluentValidation;
using Microsoft.Extensions.Hosting;
using System.Text.Json;

namespace AutoVia.Tests.MultasLocacao;

public sealed class MultasLocacaoTests
{
    private readonly FakeLogService _log = new FakeLogService();
    private readonly ContextoEmpresa _contexto;
    private readonly Repositorio _repository = new Repositorio();
    private readonly Gateway _gateway = new Gateway();
    private readonly Funcionarios _locacoes = new Funcionarios();
    private readonly MultasLocacaoService _service;

    public MultasLocacaoTests()
    {
        _contexto = new ContextoEmpresa(_log);
        _contexto.Definir(1, 20, CargoFuncionario.ATENDENTE, false);
        _gateway.AoConsultar = () => Assert.False(_repository.Bloqueado);
        _service = new MultasLocacaoService(_repository, _locacoes, _gateway, _contexto,
            new FakeRelogio(new DateTime(2026, 11, 29, 10, 0, 0)), _log);
    }

    [Theory]
    [InlineData("ABC1D20", 0)]
    [InlineData("ABC1D21", 1)]
    [InlineData("ABC1D23", 2)]
    public async Task GatewayRealEFAKE_SandboxGeramCobrancasEReplayDuravel(string placa, int quantidade)
    {
        _repository.Locacao.Veiculo.Placa = placa;
        MultasGateway gateway = new MultasGateway(new Resolver(AmbienteIntegracao.SANDBOX),
            new IMultasProvider[] { new FakeMultasProvider(new GoogleProvaDeTeste.AmbienteFalso(Environments.Development), _log) }, _log);
        MultasLocacaoService service = new MultasLocacaoService(_repository, _locacoes, gateway, _contexto,
            new FakeRelogio(new DateTime(2026, 11, 29, 10, 0, 0)), _log);
        ReturnConsultaMultasLocacaoVO primeira = await service.ConsultarAsync(10);
        Assert.Equal(quantidade, primeira.QuantidadeLancada);
        Assert.Equal(quantidade, _repository.Cobrancas.Count);
        Assert.True(primeira.Simulacao);
        Assert.Equal(ConstantsMultas.ProvedorFake, primeira.Provedor);
        Assert.Equal(nameof(AmbienteIntegracao.SANDBOX), primeira.Ambiente);
        Assert.Equal(_repository.Cobrancas.Sum(x => x.Valor), primeira.TotalLancado);
        Assert.All(_repository.Cobrancas, x =>
        {
            Assert.Equal(TipoCobrancaExtra.MULTA_TRANSITO, x.Tipo);
            Assert.Equal(ConstantsMultas.ProvedorFake, x.ProvedorMulta);
            Assert.NotNull(x.IdentificadorProvedor);
        });
        // Um novo servico representa uma nova requisicao, com identidade lida do repositorio.
        MultasLocacaoService novaRequisicao = new MultasLocacaoService(_repository, _locacoes, gateway, _contexto,
            new FakeRelogio(new DateTime(2026, 11, 30, 10, 0, 0)), _log);
        ReturnConsultaMultasLocacaoVO replay = await novaRequisicao.ConsultarAsync(10);
        Assert.Equal(0, replay.QuantidadeLancada);
        Assert.Equal(quantidade, replay.QuantidadeJaLancada);
        Assert.Equal(quantidade, _repository.Cobrancas.Count);
    }

    [Fact]
    public async Task GatewayRealFAKE_Producao502SemTravaOuPersistencia()
    {
        MultasGateway gateway = new MultasGateway(new Resolver(AmbienteIntegracao.PRODUCAO),
            new IMultasProvider[] { new FakeMultasProvider(new GoogleProvaDeTeste.AmbienteFalso(Environments.Development), _log) }, _log);
        MultasLocacaoService service = new MultasLocacaoService(_repository, _locacoes, gateway, _contexto,
            new FakeRelogio(DateTime.Now), _log);
        await Assert.ThrowsAsync<IntegrationException>(() => service.ConsultarAsync(10));
        Assert.Equal(0, _repository.Travas);
        Assert.Empty(_repository.Cobrancas);
    }

    [Fact]
    public async Task GatewayRealFAKE_SandboxComHospedagemNaoDevelopment_FalhaSemCobrancaNemTrava()
    {
        MultasGateway gateway = new MultasGateway(new Resolver(AmbienteIntegracao.SANDBOX),
            new IMultasProvider[] { new FakeMultasProvider(new GoogleProvaDeTeste.AmbienteFalso(Environments.Production), _log) }, _log);
        MultasLocacaoService service = new MultasLocacaoService(_repository, _locacoes, gateway, _contexto,
            new FakeRelogio(new DateTime(2026, 11, 29, 10, 0, 0)), _log);

        IntegrationException erro = await Assert.ThrowsAsync<IntegrationException>(() => service.ConsultarAsync(10));
        Assert.Equal(ConstantsMessage.ErroMultasConsulta, erro.Message);
        Assert.Equal(0, _repository.Travas);
        Assert.Equal(0, _repository.Saves);
        Assert.Empty(_repository.Cobrancas);
    }

    [Fact]
    public async Task DuasConsultasSimultaneas_GatewayForaDaTravaEUmaUnicaCobranca()
    {
        GatewaySincronizado gateway = new GatewaySincronizado(_repository);
        MultasLocacaoService service = new MultasLocacaoService(_repository, _locacoes, gateway, _contexto,
            new FakeRelogio(new DateTime(2026, 11, 29, 10, 0, 0)), _log);
        Task<ReturnConsultaMultasLocacaoVO> primeira = service.ConsultarAsync(10);
        Task<ReturnConsultaMultasLocacaoVO> segunda = service.ConsultarAsync(10);
        ReturnConsultaMultasLocacaoVO[] respostas = await Task.WhenAll(primeira, segunda);

        Assert.Equal(2, gateway.Entradas);
        Assert.Equal(2, _repository.Travas);
        Assert.Equal(1, _repository.Saves);
        Assert.Single(_repository.Cobrancas);
        Assert.Equal(1, respostas.Sum(x => x.QuantidadeLancada));
        Assert.Equal(1, respostas.Sum(x => x.QuantidadeJaLancada));
        Assert.Contains(respostas, x => x.QuantidadeLancada == 1 && x.QuantidadeJaLancada == 0);
        Assert.Contains(respostas, x => x.QuantidadeLancada == 0 && x.QuantidadeJaLancada == 1);
        Assert.False(_repository.Bloqueado);
    }

    [Fact]
    public async Task Consulta_ReplayDuravelComPrecisaoPostgres_NaoDuplicaNemModificaFinanceiro()
    {
        _gateway.Infracoes.Add(Infracao("id", 10m, 7));
        ReturnConsultaMultasLocacaoVO primeira = await _service.ConsultarAsync(10);
        Assert.Equal(1, primeira.QuantidadeLancada);
        Assert.Equal(10m, primeira.TotalLancado);
        Assert.Equal("20/11/2026 10:00:00", primeira.InicioStr);
        Assert.Equal("21/11/2026 10:00:00", primeira.FimStr);
        Assert.Equal("ABC1D23", _gateway.Solicitacao!.Placa);
        Assert.Equal(0, _repository.Cobrancas.Single().DataHoraInfracao!.Value.Ticks % 10L);
        ReturnConsultaMultasLocacaoVO replay = await _service.ConsultarAsync(10);
        Assert.Equal(0, replay.QuantidadeLancada);
        Assert.Equal(1, replay.QuantidadeJaLancada);
        Assert.Equal(0m, replay.TotalLancado);
        Assert.Single(_repository.Cobrancas);
        Assert.Equal(1, _repository.Saves);
        Assert.Null(_repository.Locacao.ValorTotal);
        Assert.Null(_repository.Locacao.DataDevolucaoEfetiva);
        Assert.Empty(_repository.Locacao.Pagamentos);
        Assert.Null(_repository.Cobrancas.Single().IdApuracao);
    }

    [Fact]
    public async Task MesmoLoteDuplicadoIdentico_Deduplica()
    {
        _gateway.Infracoes.Add(Infracao("id", 10m));
        _gateway.Infracoes.Add(Infracao("id", 10m));
        ReturnConsultaMultasLocacaoVO resposta = await _service.ConsultarAsync(10);
        Assert.Equal(2, resposta.QuantidadeConsultada);
        Assert.Equal(1, resposta.QuantidadeLancada);
        Assert.Equal(1, resposta.QuantidadeJaLancada);
        Assert.Single(_repository.Cobrancas);
    }

    [Fact]
    public async Task LoteComIdentidadeDivergente_NaoPersisteParcial()
    {
        _gateway.Infracoes.Add(Infracao("id", 10m));
        _gateway.Infracoes.Add(Infracao("id", 11m));
        await Assert.ThrowsAsync<BusinessException>(() => _service.ConsultarAsync(10));
        Assert.Empty(_repository.Cobrancas);
        Assert.Equal(0, _repository.Saves);
    }

    [Fact]
    public async Task ReplayDivergente_NaoSobrescreveAntigaNemSalvaNova()
    {
        _gateway.Infracoes.Add(Infracao("id", 10m));
        await _service.ConsultarAsync(10);
        _gateway.Infracoes.Clear();
        _gateway.Infracoes.Add(Infracao("nova", 5m));
        _gateway.Infracoes.Add(Infracao("id", 11m));
        await Assert.ThrowsAsync<BusinessException>(() => _service.ConsultarAsync(10));
        Assert.Single(_repository.Cobrancas);
        Assert.Equal(10m, _repository.Cobrancas.Single().Valor);
        Assert.Equal(1, _repository.Saves);
    }

    [Fact]
    public async Task LegadoSemIdentidade_ConflitoMesmoQuandoProvedorRetornaVazio()
    {
        _repository.Cobrancas.Add(new CobrancaExtra { IdLocacao = 10, Tipo = TipoCobrancaExtra.MULTA_TRANSITO });
        await Assert.ThrowsAsync<BusinessException>(() => _service.ConsultarAsync(10));
        Assert.Equal(0, _repository.Saves);
    }

    [Fact]
    public async Task AlteracaoDuranteGateway_ReconferePeriodoSobTrava()
    {
        _gateway.Infracoes.Add(Infracao("id", 10m));
        _gateway.AoConsultar = () => _repository.Locacao.Vistorias[0].DataHora = _repository.Locacao.Vistorias[0].DataHora.AddSeconds(1);
        await Assert.ThrowsAsync<BusinessException>(() => _service.ConsultarAsync(10));
        Assert.Equal(1, _repository.Travas);
        Assert.Empty(_repository.Cobrancas);
    }

    [Theory]
    [InlineData(StatusLocacao.FINALIZADA)]
    [InlineData(StatusLocacao.CANCELADA)]
    public async Task StatusEncerrado_RecusaConsultaAntesDoGateway(StatusLocacao status)
    {
        _repository.Locacao.Status = status;
        await Assert.ThrowsAsync<BusinessException>(() => _service.ConsultarAsync(10));
        Assert.Equal(0, _gateway.Chamadas);
    }

    [Fact]
    public async Task SemSaidaOuComSaidasDuplicadas_RecusaAntesGateway()
    {
        _repository.Locacao.Vistorias.Clear();
        await Assert.ThrowsAsync<BusinessException>(() => _service.ConsultarAsync(10));
        _repository.Locacao.Vistorias.Add(new Vistoria { Tipo = TipoVistoria.SAIDA, DataHora = _repository.Locacao.DataRetirada });
        _repository.Locacao.Vistorias.Add(new Vistoria { Tipo = TipoVistoria.SAIDA, DataHora = _repository.Locacao.DataRetirada });
        await Assert.ThrowsAsync<BusinessException>(() => _service.ConsultarAsync(10));
        Assert.Equal(0, _gateway.Chamadas);
    }

    [Fact]
    public async Task OutraEmpresa_Retorna404SemProvedor()
    {
        _repository.Locacao.Veiculo.IdEmpresa = 2;
        await Assert.ThrowsAsync<NotFoundException>(() => _service.ConsultarAsync(10));
        Assert.Equal(0, _gateway.Chamadas);
        await Assert.ThrowsAsync<NotFoundException>(() => _service.ListarAsync(10, new FiltroPaginacaoVO()));
    }

    [Fact]
    public async Task FuncionarioSemContexto_RecusaAntesDoGateway()
    {
        ContextoEmpresa vazio = new ContextoEmpresa(_log);
        MultasLocacaoService service = new MultasLocacaoService(_repository, _locacoes, _gateway, vazio,
            new FakeRelogio(DateTime.Now), _log);
        await Assert.ThrowsAsync<UnauthorizedException>(() => service.ConsultarAsync(10));
        Assert.Equal(0, _gateway.Chamadas);
    }

    [Theory]
    [InlineData(false, 1, CargoFuncionario.ATENDENTE)]
    [InlineData(true, 2, CargoFuncionario.ATENDENTE)]
    [InlineData(true, 1, CargoFuncionario.FINANCEIRO)]
    public async Task FuncionarioInativoDeOutraEmpresaOuCargoNaoConsulta(bool ativo, int empresa, CargoFuncionario cargo)
    {
        _locacoes.Funcionario.Ativo = ativo;
        _locacoes.Funcionario.IdEmpresa = empresa;
        _locacoes.Funcionario.Cargo = cargo;
        await Assert.ThrowsAsync<UnauthorizedException>(() => _service.ConsultarAsync(10));
        Assert.Equal(0, _gateway.Chamadas);
    }

    [Fact]
    public async Task FalhaNoGateway_NaoAdquireTravaNemPersiste()
    {
        _gateway.Falha = new IntegrationException("MULTAS", ConstantsMessage.ErroMultasConsulta);
        await Assert.ThrowsAsync<IntegrationException>(() => _service.ConsultarAsync(10));
        Assert.Equal(0, _repository.Travas);
        Assert.Empty(_repository.Cobrancas);
    }

    [Fact]
    public async Task FalhaNoSave_ReverteLoteInteiroNoContratoTransacional()
    {
        _gateway.Infracoes.Add(Infracao("id", 0m));
        _repository.FalharSave = true;
        await Assert.ThrowsAsync<InvalidOperationException>(() => _service.ConsultarAsync(10));
        Assert.Empty(_repository.Cobrancas);
        Assert.False(_repository.Bloqueado);
    }

    [Fact]
    public async Task ZeroEhPermitidoEPlacaNaoInformaSimulacao()
    {
        _gateway.Infracoes.Add(Infracao("NAO-TEM-PREFIXO-FAKE", 0m));
        ReturnConsultaMultasLocacaoVO resultado = await _service.ConsultarAsync(10);
        Assert.True(resultado.Simulacao);
        Assert.Equal(1, resultado.QuantidadeLancada);
        Assert.Equal(0m, resultado.TotalLancado);
    }

    [Fact]
    public async Task HistoricoEncerrado_PaginaLegadoComMetadadosNulosESemGateway()
    {
        _repository.Locacao.Status = StatusLocacao.FINALIZADA;
        _repository.Cobrancas.Add(new CobrancaExtra { IdCobranca = 5, IdLocacao = 10, Tipo = TipoCobrancaExtra.MULTA_TRANSITO,
            DataLancamento = new DateOnly(2026, 11, 29), Valor = 7m });
        PaginaVO<ReturnMultaLocacaoVO> resultado = await _service.ListarAsync(10, new FiltroPaginacaoVO());
        Assert.Equal(1, resultado.Total);
        Assert.Null(resultado.Itens.Single().Simulacao);
        Assert.Null(resultado.Itens.Single().DataHoraInfracaoStr);
        Assert.Equal(0, _gateway.Chamadas);
        string json = JsonSerializer.Serialize(resultado, new JsonSerializerOptions(JsonSerializerDefaults.Web));
        Assert.Contains("\"simulacao\":null", json);
        Assert.Contains("\"dataLancamentoStr\":\"29/11/2026\"", json);
        Assert.DoesNotContain("createdAt", json);
    }

    [Theory]
    [InlineData(0, 20)]
    [InlineData(1, 101)]
    [InlineData(int.MaxValue, 100)]
    public async Task PaginacaoInvalida_400AntesDeAcessarHistorico(int pagina, int tamanho)
    {
        await Assert.ThrowsAsync<ValidationException>(() => _service.ListarAsync(10,
            new FiltroPaginacaoVO { Pagina = pagina, TamanhoPagina = tamanho }));
    }

    private static MultaResultado Infracao(string id, decimal valor, long ticks = 0)
        => new MultaResultado { IdentificadorProvedor = id, CodigoInfracao = "FAKE-001", Descricao = "Infração de teste",
            DataHoraLocal = new DateTime(2026, 11, 20, 12, 0, 0).AddTicks(ticks), Valor = valor };

    private sealed class Gateway : IMultasGateway
    {
        public int Chamadas { get; private set; }
        public Action? AoConsultar { get; set; }
        public Exception? Falha { get; set; }
        public MultasConsultaSolicitacao? Solicitacao { get; private set; }
        public List<MultaResultado> Infracoes { get; } = new List<MultaResultado>();
        public Task<MultasConsultaResultado> ConsultarInfracoesAsync(MultasConsultaSolicitacao solicitacao, CancellationToken cancellationToken = default)
        {
            Chamadas++; Solicitacao = solicitacao;
            AoConsultar?.Invoke();
            if (Falha != null) throw Falha;
            return Task.FromResult(new MultasConsultaResultado { Provedor = "FAKE", Ambiente = "SANDBOX", Simulacao = true, Infracoes = Infracoes });
        }
    }

    private sealed class Resolver : IIntegrationResolver
    {
        private readonly AmbienteIntegracao _ambiente;
        public Resolver(AmbienteIntegracao ambiente) { _ambiente = ambiente; }
        public Task<ConfiguracaoIntegracao> ResolveAsync(string codigo, CancellationToken cancellationToken = default)
            => Task.FromResult(new ConfiguracaoIntegracao(ConstantsIntegration.Multas, ConstantsIntegration.Multas,
                _ambiente, "https://sandbox.exemplo.test", 1000,
                new Dictionary<string, IntegrationSettingValue> { [ConstantsMultas.ChaveProvedor] = new IntegrationSettingValue(ConstantsMultas.ProvedorFake, false) }));
        public void Invalidate(string codigo) { }
    }

    private sealed class GatewaySincronizado : IMultasGateway
    {
        private readonly Repositorio _repository;
        private readonly TaskCompletionSource<bool> _ambasEntraram = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        private int _entradas;
        public GatewaySincronizado(Repositorio repository) { _repository = repository; }
        public int Entradas => _entradas;

        public async Task<MultasConsultaResultado> ConsultarInfracoesAsync(MultasConsultaSolicitacao solicitacao, CancellationToken cancellationToken = default)
        {
            Assert.False(_repository.Bloqueado);
            Assert.Equal(0, _repository.Travas);
            if (Interlocked.Increment(ref _entradas) == 2) _ambasEntraram.TrySetResult(true);
            await _ambasEntraram.Task.WaitAsync(TimeSpan.FromSeconds(10), cancellationToken);
            return new MultasConsultaResultado
            {
                Provedor = ConstantsMultas.ProvedorFake, Ambiente = nameof(AmbienteIntegracao.SANDBOX), Simulacao = true,
                Infracoes = new[] { Infracao("mesma-identidade-concorrente", 10m) }
            };
        }
    }

    // O fake compartilhado antigo omite IdEmpresa ao copiar funcionarios; este teste preserva o escopo real do registro.
    private sealed class Funcionarios : FakeLocacaoRepository, ILocacaoRepository
    {
        public Funcionario Funcionario { get; } = new Funcionario
        { IdFuncionario = 20, IdEmpresa = 1, Cargo = CargoFuncionario.ATENDENTE, Ativo = true };
        Task<Funcionario?> ILocacaoRepository.FindActiveFuncionarioByIdAsync(int idFuncionario)
            => Task.FromResult<Funcionario?>(idFuncionario == Funcionario.IdFuncionario ? Funcionario : null);
    }

    private sealed class Repositorio : IMultasLocacaoRepository
    {
        private readonly SemaphoreSlim _serializacao = new SemaphoreSlim(1, 1);
        public Locacao Locacao { get; } = new Locacao { IdLocacao = 10, IdVeiculo = 40,
            DataRetirada = new DateTime(2026, 11, 20, 10, 0, 0), Status = StatusLocacao.EM_ANDAMENTO,
            Veiculo = new Veiculo { IdVeiculo = 40, IdEmpresa = 1, Placa = "ABC1D23" },
            Vistorias = new List<Vistoria> { new Vistoria { IdVistoria = 60, Tipo = TipoVistoria.SAIDA, DataHora = new DateTime(2026, 11, 21, 10, 0, 0) } } };
        public List<CobrancaExtra> Cobrancas { get; } = new List<CobrancaExtra>();
        public bool Bloqueado { get; private set; }
        public int Travas { get; private set; }
        public int Saves { get; private set; }
        public bool FalharSave { get; set; }
        public Task<Locacao?> BuscarLocacaoAsync(int idLocacao) => Task.FromResult<Locacao?>(idLocacao == 10 ? Locacao : null);
        public Task<List<CobrancaExtra>> ListarTodasAsync(int idLocacao) => Task.FromResult(Cobrancas.ToList());
        public Task<List<CobrancaExtra>> ListarPaginaAsync(int idLocacao, int deslocamento, int tamanho)
            => Task.FromResult(Cobrancas.OrderByDescending(x => x.IdCobranca).Skip(deslocamento).Take(tamanho).ToList());
        public Task<int> ContarAsync(int idLocacao) => Task.FromResult(Cobrancas.Count);
        public Task InserirLoteAsync(IReadOnlyList<CobrancaExtra> cobrancas)
        {
            Assert.True(Bloqueado);
            Cobrancas.AddRange(cobrancas); Saves++;
            if (FalharSave) throw new InvalidOperationException(ConstantsMessage.ErroMultasLocacao);
            return Task.CompletedTask;
        }
        public async Task<T> ComLocacaoBloqueadaAsync<T>(int idLocacao, int idVeiculo, Func<Task<T>> operacao)
        {
            Assert.Equal(10, idLocacao); Assert.Equal(40, idVeiculo);
            await _serializacao.WaitAsync();
            // O estado para rollback pertence ao momento posterior a obtencao da trava.
            List<CobrancaExtra> anteriores = Cobrancas.ToList();
            Travas++; Bloqueado = true;
            try
            {
                // Permite que a outra consulta alcance a espera do semaforo antes de concluir o lote.
                await Task.Yield();
                return await operacao();
            }
            catch { Cobrancas.Clear(); Cobrancas.AddRange(anteriores); throw; }
            finally { Bloqueado = false; _serializacao.Release(); }
        }
    }
}
