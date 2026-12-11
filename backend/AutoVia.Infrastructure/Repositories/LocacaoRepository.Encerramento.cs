using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Repositories
{
    /// <summary>
    /// Encerramento da locacao (P5-BE-04, RF-25; devolucao-encerramento v4, passo 10 e leituras da devolucao). Parte do
    /// LocacaoRepository. A trava usa LockActiveRowAsync, na ordem global: veiculo, reserva, locacao, pagamentos (O-4).
    /// </summary>
    public partial class LocacaoRepository
    {
        /// <summary>Trava de linha da locacao (so @id; o filtro de empresa vem da releitura EF sob a trava).</summary>
        private const string SqlBloquearLocacaoEncerramento = "SELECT id_locacao FROM locacao WHERE id_locacao = @id AND disabled_at IS NULL FOR UPDATE";

        /// <summary>Trava de TODAS as linhas de pagamento da locacao, numa constante so (so @id).</summary>
        private const string SqlBloquearPagamentosEncerramento = "WITH travados AS (SELECT id_pagamento FROM pagamento WHERE id_locacao = @id AND disabled_at IS NULL ORDER BY id_pagamento FOR UPDATE) SELECT COUNT(*) FROM travados";

        /// <summary>
        /// Consulta da locacao ativa com o veiculo ativo, para o encerramento e a devolucao. Na visao da plataforma, a locadora
        /// e a do veiculo (helper), sem o filtro da locadora do contexto; fora dela, o SQL de hoje. So monta a consulta.
        /// </summary>
        public IQueryable<Locacao> ConsultaLocacaoParaEncerramento(int idLocacao)
        {
            try
            {
                IQueryable<Locacao> consulta = ConsultaLocacaoAtiva(idLocacao)
                    .Where(x => x.Veiculo.DisabledAt == null)
                    .ComVisaoDaPlataforma(_db, x => x.Veiculo.Empresa, _logService)
                    .AsNoTracking()
                    .Include(x => x.Veiculo)
                    .Include(x => x.Cliente);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Locacao ativa da locadora do contexto, com o veiculo ativo. Sem trava e sem rastreamento.</summary>
        public async Task<Locacao?> FindParaEncerramentoAsync(int idLocacao)
        {
            try
            {
                Locacao? locacao = await ConsultaLocacaoParaEncerramento(idLocacao).FirstOrDefaultAsync();

                return locacao;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta dos pagamentos ativos da locacao ativa, em ordem. Na visao da plataforma, a locadora e a do veiculo da locacao
        /// (helper); fora dela, o SQL de hoje. So monta a consulta.
        /// </summary>
        public IQueryable<Pagamento> ConsultaPagamentosAtivosDaLocacao(int idLocacao)
        {
            try
            {
                IQueryable<Pagamento> consulta = _db.Pagamentos
                    .AsNoTracking()
                    .Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null && x.Locacao != null && x.Locacao.DisabledAt == null)
                    .ComVisaoDaPlataforma(_db, x => x.Locacao!.Veiculo.Empresa, _logService)
                    .OrderBy(x => x.IdPagamento);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarCobrancasLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Pagamentos ativos da locacao ativa. Sem trava e sem rastreamento.</summary>
        public async Task<List<Pagamento>> ListarPagamentosAtivosDaLocacaoAsync(int idLocacao)
        {
            try
            {
                List<Pagamento> pagamentos = await ConsultaPagamentosAtivosDaLocacao(idLocacao).ToListAsync();

                return pagamentos;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarCobrancasLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Cobrancas extras ativas da locacao, de qualquer apuracao. Sem trava e sem rastreamento.</summary>
        public async Task<List<CobrancaExtra>> ListarCobrancasExtrasAtivasDaLocacaoAsync(int idLocacao)
        {
            try
            {
                List<CobrancaExtra> cobrancas = await _db.CobrancasExtras
                    .AsNoTracking()
                    .Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null && x.Locacao.DisabledAt == null)
                    .OrderBy(x => x.IdCobranca)
                    .ToListAsync();

                return cobrancas;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarCobrancasLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Transacao final do encerramento: trava veiculo, reserva, locacao e pagamentos (ordem global), reconfere sob trava e
        /// grava locacao, veiculo, caucao, alvo da retencao, cobranca que faltava e diaria num SaveChanges. Locacao ja FINALIZADA:
        /// nada gravado e Criada = falso. Veiculo fora de LOCADO ou locacao cancelada: 409, nada gravado.
        /// </summary>
        public async Task<ResultadoEncerramento> EncerrarAtomicamenteAsync(EncerramentoRegistro registro)
        {
            try
            {
                await using IDbContextTransaction transacao = await _db.Database.BeginTransactionAsync();

                bool veiculoBloqueado = await LockActiveRowAsync(SqlBloquearVeiculoAtivo, registro.IdVeiculo);

                if (!veiculoBloqueado)
                {
                    throw new BusinessException(ConstantsMessage.ErroDevolucaoVeiculoEstadoInvalido);
                }

                if (registro.IdReserva.HasValue)
                {
                    await LockActiveRowAsync(SqlBloquearReservaAtiva, registro.IdReserva.Value);
                }

                bool locacaoBloqueada = await LockActiveRowAsync(SqlBloquearLocacaoEncerramento, registro.IdLocacao);

                if (!locacaoBloqueada)
                {
                    throw new NotFoundException(ConstantsMessage.ErroLocacaoNaoEncontrada);
                }

                await LockActiveRowAsync(SqlBloquearPagamentosEncerramento, registro.IdLocacao);

                Locacao? locacao = await ConsultaLocacaoAtiva(registro.IdLocacao)
                    .AsNoTracking()
                    .Include(x => x.Veiculo)
                    .FirstOrDefaultAsync();

                if (locacao == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroLocacaoNaoEncontrada);
                }

                if (locacao.Status == StatusLocacao.FINALIZADA)
                {
                    ResultadoEncerramento repeticao = new ResultadoEncerramento
                    {
                        Locacao = locacao,
                        Criada = false,
                        StatusVeiculo = locacao.Veiculo.Status,
                        KmAtualVeiculo = locacao.Veiculo.KmAtual
                    };

                    return repeticao;
                }

                if (locacao.Status == StatusLocacao.CANCELADA || !RegrasDevolucao.LocacaoPodeEncerrar(locacao.Status))
                {
                    throw new BusinessException(ConstantsMessage.ErroDevolucaoLocacaoCancelada);
                }

                Veiculo veiculo = locacao.Veiculo;

                if (veiculo.Status != StatusVeiculo.LOCADO)
                {
                    throw new BusinessException(ConstantsMessage.ErroDevolucaoVeiculoEstadoInvalido);
                }

                int idReservaDaLocacao = registro.IdReserva ?? 0;
                bool haOutraReserva = await _db.Reservas
                    .AsNoTracking()
                    .AnyAsync(x => x.IdVeiculo == veiculo.IdVeiculo && x.DisabledAt == null && x.IdReserva != idReservaDaLocacao
                        && (x.Status == StatusReserva.ATIVA || x.Status == StatusReserva.CONFIRMADA));

                StatusVeiculo? statusFinal = RegrasDevolucao.StatusVeiculoAposDevolucao(veiculo.Status, haOutraReserva);

                if (statusFinal == null)
                {
                    throw new BusinessException(ConstantsMessage.ErroDevolucaoVeiculoEstadoInvalido);
                }

                List<Pagamento> pagamentosFrescos = await _db.Pagamentos
                    .AsNoTracking()
                    .Where(x => x.IdLocacao == registro.IdLocacao && x.DisabledAt == null)
                    .OrderBy(x => x.IdPagamento)
                    .ToListAsync();

                int? idPagamentoApuracao = registro.LancarCobrancaFaltante && registro.ValorCobrancaFaltante > 0m
                    ? await LerIdPagamentoApuracaoAsync(registro.IdLocacao)
                    : null;

                ResultadoReconciliacaoCobrancaFaltante reconciliacao = RegrasCobrancaFaltanteEncerramento.Decidir(
                    registro.IdLocacao, registro.LancarCobrancaFaltante, registro.ValorCobrancaFaltante,
                    registro.CobrancaFaltanteRetida, idPagamentoApuracao, pagamentosFrescos);

                if (reconciliacao.Conflito)
                {
                    throw new BusinessException(ConstantsMessage.ErroApuracaoCobrancasExtrasConflito);
                }

                // A consulta sem rastreamento e a fonte das decisoes. Renova apenas as instancias
                // que esta transacao usara, sem limpar o contexto nem substituir navegacoes.
                veiculo = await RastrearVeiculoAtualizadoAsync(veiculo);
                locacao = await RastrearLocacaoAtualizadaAsync(locacao);
                List<Pagamento> pagamentos = await RastrearPagamentosAtualizadosAsync(pagamentosFrescos);

                locacao.Status = StatusLocacao.FINALIZADA;
                locacao.KmChegada = registro.KmChegada;
                locacao.DataDevolucaoEfetiva = registro.DataDevolucaoEfetiva;
                locacao.ValorTotal = registro.ValorTotal;
                locacao.UpdatedAt = registro.Agora;

                veiculo.Status = statusFinal.Value;
                veiculo.KmAtual = registro.KmChegada;
                veiculo.UpdatedAt = registro.Agora;

                RegravarCaucaoSeNecessario(pagamentos, registro);
                QuitarAlvoSeNecessario(pagamentos, registro);

                Pagamento? faltante = reconciliacao.IdExistente.HasValue
                    ? pagamentos.Single(x => x.IdPagamento == reconciliacao.IdExistente.Value)
                    : null;

                if (!idPagamentoApuracao.HasValue && faltante != null)
                {
                    _logService.WriteInfo(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogDevolucaoCasamentoPorValor, registro.IdLocacao, faltante.IdPagamento), GetType().ToString());
                }

                if (reconciliacao.QuitarExistente && faltante != null)
                {
                    QuitarPagamentoRetido(faltante, registro);
                }

                if (reconciliacao.Criar)
                {
                    StatusPagamento statusFaltante = registro.CobrancaFaltanteRetida ? StatusPagamento.PAGO : StatusPagamento.PENDENTE;
                    faltante = CriarPagamentoDaLocacao(locacao.IdLocacao, TipoPagamento.COBRANCA_EXTRA, registro.ValorCobrancaFaltante, statusFaltante, registro);
                    _db.Pagamentos.Add(faltante);
                }

                Pagamento? diaria = null;
                bool diariaAtiva = pagamentos.Any(x => x.Tipo == TipoPagamento.DIARIA && x.DisabledAt == null);

                if (registro.LancarDiaria && !diariaAtiva && registro.ValorDiaria > 0m)
                {
                    diaria = CriarPagamentoDaLocacao(locacao.IdLocacao, TipoPagamento.DIARIA, registro.ValorDiaria, StatusPagamento.PENDENTE, registro);
                    _db.Pagamentos.Add(diaria);
                }

                await _db.SaveChangesAsync();

                if (reconciliacao.Criar && faltante != null)
                {
                    await GravarLigacaoApuracaoAsync(registro, faltante.IdPagamento);
                    await _db.SaveChangesAsync();
                }
                else if (!idPagamentoApuracao.HasValue && reconciliacao.IdExistente.HasValue && registro.LancarCobrancaFaltante)
                {
                    await GravarLigacaoApuracaoAsync(registro, reconciliacao.IdExistente.Value);
                    await _db.SaveChangesAsync();
                }

                await transacao.CommitAsync();

                ResultadoEncerramento resultado = new ResultadoEncerramento
                {
                    Locacao = locacao,
                    Criada = true,
                    StatusVeiculo = statusFinal.Value,
                    KmAtualVeiculo = veiculo.KmAtual,
                    IdPagamentoDiaria = diaria?.IdPagamento,
                    IdPagamentoCobrancaFaltante = faltante?.IdPagamento
                };

                return resultado;
            }
            catch (BusinessException ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
            catch (NotFoundException ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Identificador do pagamento lancado pela apuracao, lido sob trava. Nulo quando nao existe apuracao ou ela nao tem ligacao.</summary>
        private async Task<int?> LerIdPagamentoApuracaoAsync(int idLocacao)
        {
            try
            {
                string? snapshot = await _db.ApuracoesCobrancasExtras
                    .AsNoTracking()
                    .Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null)
                    .OrderBy(x => x.IdApuracao)
                    .Select(x => x.SnapshotJson)
                    .FirstOrDefaultAsync();

                if (snapshot == null)
                {
                    return null;
                }

                int? idPagamento = LigacaoApuracaoSnapshot.LerIdPagamentoLancado(snapshot);

                return idPagamento;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Grava na apuracao o pagamento da cobranca que faltava, para o encerramento seguinte casar por identificador (mesma transacao).</summary>
        private async Task GravarLigacaoApuracaoAsync(EncerramentoRegistro registro, int idPagamento)
        {
            try
            {
                ApuracaoCobrancaExtra? apuracao = await _db.ApuracoesCobrancasExtras
                    .FirstOrDefaultAsync(x => x.IdLocacao == registro.IdLocacao && x.DisabledAt == null);

                if (apuracao == null)
                {
                    return;
                }

                string? snapshotGravado = LigacaoApuracaoSnapshot.GravarIdPagamentoLancado(apuracao.SnapshotJson, idPagamento);

                if (snapshotGravado == null)
                {
                    _logService.WriteInfo(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogLigacaoApuracaoSemResultado, registro.IdLocacao), GetType().ToString());

                    return;
                }

                apuracao.SnapshotJson = snapshotGravado;
                apuracao.UpdatedAt = registro.Agora;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Regrava a caucao quando a leitura sob trava ainda a mostra PENDENTE; se ja foi resolvida, so registra o log.</summary>
        private void RegravarCaucaoSeNecessario(List<Pagamento> pagamentos, EncerramentoRegistro registro)
        {
            try
            {
                if (!registro.IdPagamentoCaucao.HasValue || !registro.NovoStatusCaucao.HasValue)
                {
                    return;
                }

                Pagamento? caucao = pagamentos.FirstOrDefault(x => x.IdPagamento == registro.IdPagamentoCaucao.Value && x.Tipo == TipoPagamento.CAUCAO);

                if (caucao == null)
                {
                    return;
                }

                if (caucao.Status != StatusPagamento.PENDENTE)
                {
                    string registroLog = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogDevolucaoRetentativa, caucao.IdPagamento, caucao.Status.ToString(), registro.IdLocacao);
                    _logService.WriteInfo(registroLog, GetType().ToString());

                    return;
                }

                caucao.Status = registro.NovoStatusCaucao.Value;
                caucao.Valor = registro.ValorCaucaoGravado ?? caucao.Valor;
                caucao.UpdatedAt = registro.Agora;

                if (registro.DataHojeNaCaucao)
                {
                    caucao.DataPagamento = registro.Hoje;
                }

                if (caucao.Status == StatusPagamento.PAGO)
                {
                    caucao.Forma = ConstantsValues.FormaCartao;
                }
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Quita a COBRANCA_EXTRA alvo da retencao: PAGO, forma CARTAO, data de hoje e id_transacao nulo (P-3).</summary>
        private void QuitarAlvoSeNecessario(List<Pagamento> pagamentos, EncerramentoRegistro registro)
        {
            try
            {
                if (!registro.QuitarAlvo || !registro.IdPagamentoAlvo.HasValue)
                {
                    return;
                }

                Pagamento? alvo = pagamentos.FirstOrDefault(x => x.IdPagamento == registro.IdPagamentoAlvo.Value && x.Tipo == TipoPagamento.COBRANCA_EXTRA);

                if (alvo == null || !RegrasDevolucao.AlvoRetencaoEmAberto(alvo.Status))
                {
                    string registroLog = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogDevolucaoAlvoRetencaoInconsistente, registro.IdLocacao, registro.IdPagamentoAlvo.Value);
                    _logService.WriteInfo(registroLog, GetType().ToString());

                    throw new BusinessException(ConstantsMessage.ErroApuracaoCobrancasExtrasConflito);
                }

                QuitarPagamentoRetido(alvo, registro);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Quita somente a linha selecionada com o valor retido, preservando seu identificador.</summary>
        private void QuitarPagamentoRetido(Pagamento alvo, EncerramentoRegistro registro)
        {
            try
            {
                alvo.Status = StatusPagamento.PAGO;
                alvo.Forma = ConstantsValues.FormaCartao;
                alvo.DataPagamento = registro.Hoje;
                alvo.IdTransacao = null;
                alvo.UpdatedAt = registro.Agora;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Renova a locacao ja rastreada ou associa somente a entidade lida sob trava.</summary>
        private async Task<Locacao> RastrearLocacaoAtualizadaAsync(Locacao fresca)
        {
            try
            {
                Locacao? rastreada = _db.Locacoes.Local.FirstOrDefault(x => x.IdLocacao == fresca.IdLocacao);

                if (rastreada != null)
                {
                    await _db.Entry(rastreada).ReloadAsync();
                    return rastreada;
                }

                _db.Entry(fresca).State = EntityState.Unchanged;
                return fresca;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Renova o veiculo por identificador sem associar o grafo de navegacoes.</summary>
        private async Task<Veiculo> RastrearVeiculoAtualizadoAsync(Veiculo fresco)
        {
            try
            {
                Veiculo? rastreado = _db.Veiculos.Local.FirstOrDefault(x => x.IdVeiculo == fresco.IdVeiculo);

                if (rastreado != null)
                {
                    await _db.Entry(rastreado).ReloadAsync();
                    return rastreado;
                }

                _db.Entry(fresco).State = EntityState.Unchanged;
                return fresco;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Resolve as linhas da leitura fresca por id e renova valores eventualmente mantidos no tracker.</summary>
        private async Task<List<Pagamento>> RastrearPagamentosAtualizadosAsync(List<Pagamento> frescos)
        {
            try
            {
                List<Pagamento> pagamentos = new List<Pagamento>();

                foreach (Pagamento fresco in frescos)
                {
                    Pagamento? rastreado = _db.Pagamentos.Local.FirstOrDefault(x => x.IdPagamento == fresco.IdPagamento);

                    if (rastreado != null)
                    {
                        await _db.Entry(rastreado).ReloadAsync();
                        pagamentos.Add(rastreado);
                    }
                    else
                    {
                        EntityEntry<Pagamento> entrada = _db.Entry(fresco);
                        entrada.State = EntityState.Unchanged;
                        pagamentos.Add(fresco);
                    }
                }

                return pagamentos;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Monta um pagamento da locacao (origem locacao, sem venda), com as datas do registro.</summary>
        private Pagamento CriarPagamentoDaLocacao(int idLocacao, TipoPagamento tipo, decimal valor, StatusPagamento status, EncerramentoRegistro registro)
        {
            try
            {
                Pagamento pagamento = new Pagamento
                {
                    IdLocacao = idLocacao,
                    IdVenda = null,
                    Tipo = tipo,
                    Valor = valor,
                    DataVencimento = registro.Hoje,
                    Status = status,
                    IdTransacao = null,
                    CreatedAt = registro.Agora,
                    UpdatedAt = registro.Agora,
                    DisabledAt = null
                };

                if (status == StatusPagamento.PAGO)
                {
                    pagamento.DataPagamento = registro.Hoje;
                    pagamento.Forma = ConstantsValues.FormaCartao;
                }

                return pagamento;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEncerrarLocacao, GetType().ToString());
                throw;
            }
        }
    }
}
