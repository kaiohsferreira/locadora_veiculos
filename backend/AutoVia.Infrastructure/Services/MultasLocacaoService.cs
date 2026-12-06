using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.Validators.Utils;
using AutoVia.Communication.ViewObjects.MultasLocacao;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Multas;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Interfaces;
using FluentValidation;

namespace AutoVia.Infrastructure.Services;

public sealed class MultasLocacaoService : IMultasLocacaoService
{
    private readonly IMultasLocacaoRepository _repository;
    private readonly ILocacaoRepository _locacoes;
    private readonly IMultasGateway _gateway;
    private readonly IContextoEmpresa _contexto;
    private readonly IRelogio _relogio;
    private readonly ILogService _logService;

    public MultasLocacaoService(IMultasLocacaoRepository repository, ILocacaoRepository locacoes,
        IMultasGateway gateway, IContextoEmpresa contexto, IRelogio relogio, ILogService logService)
    { _repository = repository; _locacoes = locacoes; _gateway = gateway; _contexto = contexto; _relogio = relogio; _logService = logService; }

    public async Task<ReturnConsultaMultasLocacaoVO> ConsultarAsync(int idLocacao, CancellationToken cancellationToken = default)
    {
        try
        {
            await ValidarFuncionarioAsync();
            Locacao locacao = await ObterLocacaoAsync(idLocacao);
            StatusLocacao statusOriginal = locacao.Status;
            (int idVeiculo, string placa, DateTime inicio, int idSaida, DateTime fim) = ContextoConsulta(locacao);
            MultasConsultaResultado consulta = await _gateway.ConsultarInfracoesAsync(new MultasConsultaSolicitacao
            { Placa = placa, InicioLocal = inicio, FimLocal = fim }, cancellationToken);
            if (string.IsNullOrWhiteSpace(consulta.Provedor) || consulta.Provedor.Length > 50
                || string.IsNullOrWhiteSpace(consulta.Ambiente) || consulta.Ambiente.Length > 20
                || StaticMethods.SimulacaoMulta(consulta.Provedor, consulta.Ambiente) != consulta.Simulacao)
                throw new IntegrationException(ConstantsIntegration.Multas, ConstantsMessage.ErroMultasResultadoInvalido);
            cancellationToken.ThrowIfCancellationRequested();
            return await _repository.ComLocacaoBloqueadaAsync(idLocacao, idVeiculo, async () =>
            {
                await ValidarFuncionarioAsync();
                Locacao atual = await ObterLocacaoAsync(idLocacao);
                (int veiculoAtual, string placaAtual, DateTime inicioAtual, int saidaAtual, DateTime fimAtual) = ContextoConsulta(atual);
                if (atual.Status != statusOriginal || veiculoAtual != idVeiculo || placaAtual != placa || inicioAtual != inicio || saidaAtual != idSaida || fimAtual != fim)
                    throw new BusinessException(ConstantsMessage.ErroMultasLocacaoContextoAlterado);
                List<CobrancaExtra> existentes = await _repository.ListarTodasAsync(idLocacao);
                if (existentes.Any(x => string.IsNullOrWhiteSpace(x.IdentificadorProvedor) || string.IsNullOrWhiteSpace(x.ProvedorMulta)
                    || string.IsNullOrWhiteSpace(x.AmbienteMulta) || x.DataHoraInfracao == null))
                    throw new BusinessException(ConstantsMessage.ErroMultasLocacaoIdentidade);
                List<CobrancaExtra> novas = new List<CobrancaExtra>();
                int jaLancadas = 0;
                DateTime agora = _relogio.Agora;
                foreach (MultaResultado infracao in consulta.Infracoes)
                {
                    DateTime instante = StaticMethods.NormalizarTimestampMulta(infracao.DataHoraLocal);
                    List<CobrancaExtra> identidade = existentes.Concat(novas).Where(x => x.ProvedorMulta == consulta.Provedor
                        && x.AmbienteMulta == consulta.Ambiente && x.IdentificadorProvedor == infracao.IdentificadorProvedor).ToList();
                    if (identidade.Count > 1 || identidade.Any(x => x.Valor != infracao.Valor || x.Descricao != infracao.Descricao
                        || x.CodigoInfracao != infracao.CodigoInfracao || x.DataHoraInfracao != instante))
                        throw new BusinessException(ConstantsMessage.ErroMultasLocacaoIdentidade);
                    if (identidade.Count == 1) { jaLancadas++; continue; }
                    novas.Add(new CobrancaExtra
                    {
                        IdLocacao = idLocacao, Tipo = TipoCobrancaExtra.MULTA_TRANSITO,
                        IdentificadorProvedor = infracao.IdentificadorProvedor, ProvedorMulta = consulta.Provedor,
                        AmbienteMulta = consulta.Ambiente, CodigoInfracao = infracao.CodigoInfracao,
                        DataHoraInfracao = instante, Descricao = infracao.Descricao, Valor = infracao.Valor,
                        DataLancamento = DateOnly.FromDateTime(agora), CreatedAt = agora, UpdatedAt = agora
                    });
                }
                cancellationToken.ThrowIfCancellationRequested();
                if (novas.Count > 0) await _repository.InserirLoteAsync(novas);
                decimal total = novas.Sum(x => x.Valor);
                return new ReturnConsultaMultasLocacaoVO
                {
                    IdLocacao = idLocacao, Placa = placa, InicioStr = StaticMethods.FormateMultaDateTimeToPTBR(inicio),
                    FimStr = StaticMethods.FormateMultaDateTimeToPTBR(fim), Provedor = consulta.Provedor,
                    Ambiente = consulta.Ambiente, Simulacao = consulta.Simulacao, QuantidadeConsultada = consulta.Infracoes.Count,
                    QuantidadeLancada = novas.Count, QuantidadeJaLancada = jaLancadas, TotalLancado = total,
                    TotalLancadoStr = StaticMethods.FormateToMonetary(total)
                };
            });
        }
        catch (BusinessException) { throw; }
        catch (NotFoundException) { throw; }
        catch (UnauthorizedException) { throw; }
        catch (IntegrationException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    public async Task<PaginaVO<ReturnMultaLocacaoVO>> ListarAsync(int idLocacao, FiltroPaginacaoVO filtro)
    {
        try
        {
            await new FiltroPaginacaoVOValidator().ValidateAndThrowAsync(filtro);
            await ValidarFuncionarioAsync();
            await ObterLocacaoAsync(idLocacao);
            int total = await _repository.ContarAsync(idLocacao);
            List<CobrancaExtra> cobrancas = await _repository.ListarPaginaAsync(idLocacao, filtro.Deslocamento, filtro.TamanhoPagina);
            List<ReturnMultaLocacaoVO> itens = cobrancas.Select(x => new ReturnMultaLocacaoVO
            {
                IdCobranca = x.IdCobranca, IdLocacao = x.IdLocacao, Tipo = x.Tipo.ToString(),
                IdentificadorProvedor = x.IdentificadorProvedor, Provedor = x.ProvedorMulta, Ambiente = x.AmbienteMulta,
                Simulacao = StaticMethods.SimulacaoMulta(x.ProvedorMulta, x.AmbienteMulta), CodigoInfracao = x.CodigoInfracao,
                DataHoraInfracaoStr = x.DataHoraInfracao.HasValue ? StaticMethods.FormateMultaDateTimeToPTBR(x.DataHoraInfracao.Value) : null,
                Descricao = x.Descricao, Valor = x.Valor, ValorStr = StaticMethods.FormateToMonetary(x.Valor),
                DataLancamentoStr = StaticMethods.FormateDateToPTBR(x.DataLancamento)
            }).ToList();
            return new PaginaVO<ReturnMultaLocacaoVO>(itens, total, filtro.Pagina, filtro.TamanhoPagina);
        }
        catch (BusinessException) { throw; }
        catch (NotFoundException) { throw; }
        catch (UnauthorizedException) { throw; }
        catch (ValidationException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    private async Task ValidarFuncionarioAsync()
    {
        try
        {
            Funcionario? funcionario = await _locacoes.FindActiveFuncionarioByIdAsync(_contexto.IdFuncionario);
            if (_contexto.IdEmpresa <= 0 || funcionario == null || !funcionario.Ativo || funcionario.DisabledAt != null
                || funcionario.IdEmpresa != _contexto.IdEmpresa
                || (funcionario.Cargo != CargoFuncionario.ATENDENTE && funcionario.Cargo != CargoFuncionario.ADMINISTRADOR))
                throw new UnauthorizedException(ConstantsMessage.ErroNaoAutenticado);
        }
        catch (UnauthorizedException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    private async Task<Locacao> ObterLocacaoAsync(int idLocacao)
    {
        try
        {
            Locacao? locacao = await _repository.BuscarLocacaoAsync(idLocacao);
            if (locacao == null || locacao.DisabledAt != null || locacao.Veiculo.DisabledAt != null || !_contexto.PodeLerEmpresa(locacao.Veiculo.IdEmpresa))
                throw new NotFoundException(ConstantsMessage.ErroLocacaoNaoEncontrada);
            return locacao;
        }
        catch (NotFoundException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    private (int IdVeiculo, string Placa, DateTime Inicio, int IdSaida, DateTime Fim) ContextoConsulta(Locacao locacao)
    {
        try
        {
            if (locacao.Status != StatusLocacao.EM_ANDAMENTO && locacao.Status != StatusLocacao.ATRASADA)
                throw new BusinessException(ConstantsMessage.ErroMultasLocacaoStatus);
            List<Vistoria> saidas = locacao.Vistorias.Where(x => x.DisabledAt == null && x.Tipo == TipoVistoria.SAIDA).ToList();
            if (saidas.Count != 1 || saidas[0].DataHora < locacao.DataRetirada)
                throw new BusinessException(ConstantsMessage.ErroMultasLocacaoPeriodo);
            return (locacao.IdVeiculo, StaticMethods.NormalizePlaca(locacao.Veiculo.Placa), locacao.DataRetirada, saidas[0].IdVistoria, saidas[0].DataHora);
        }
        catch (BusinessException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }
}
