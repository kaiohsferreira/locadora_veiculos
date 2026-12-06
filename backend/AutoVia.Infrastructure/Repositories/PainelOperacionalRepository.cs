using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Repositories
{
    public class PainelOperacionalRepository : IPainelOperacionalRepository
    {
        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public PainelOperacionalRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        public async Task<List<Reserva>> FindReservasDoDiaAsync(DateTime inicioDoDia, DateTime inicioDoProximoDia)
        {
            try
            {
                IQueryable<Reserva> consulta = ConsultaReservasDoDia(inicioDoDia, inicioDoProximoDia)
                    .Include(reserva => reserva.Cliente)
                    .Include(reserva => reserva.Veiculo)
                    .ThenInclude(veiculo => veiculo.Categoria);

                if (_db.VisaoPlataformaAtiva)
                {
                    consulta = consulta.Include(reserva => reserva.Veiculo).ThenInclude(veiculo => veiculo.Empresa);
                }

                List<Reserva> reservas = await consulta.ToListAsync();
                return reservas;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPainelOperacional, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada: reservas nao desativadas ATIVA ou CONFIRMADA com retirada ou devolucao prevista em
        /// [inicioDoDia, inicioDoProximoDia). Sem Include: quem chama acrescenta. Na visao da equipe, o filtro da locadora vale pelo veiculo.
        /// </summary>
        public IQueryable<Reserva> ConsultaReservasDoDia(DateTime inicioDoDia, DateTime inicioDoProximoDia)
        {
            try
            {
                IQueryable<Reserva> consulta = _db.Reservas
                    .AsNoTracking()
                    .Where(reserva => reserva.DisabledAt == null
                        && (reserva.Status == StatusReserva.ATIVA || reserva.Status == StatusReserva.CONFIRMADA)
                        && ((reserva.DataRetiradaPrevista >= inicioDoDia && reserva.DataRetiradaPrevista < inicioDoProximoDia)
                            || (reserva.DataDevolucaoPrevista >= inicioDoDia && reserva.DataDevolucaoPrevista < inicioDoProximoDia)))
                    .ComVisaoDaPlataforma(_db, reserva => reserva.Veiculo.Empresa, _logService);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPainelOperacional, GetType().ToString());
                throw;
            }
        }

        public async Task<List<Locacao>> FindLocacoesDoDiaAsync(DateTime inicioDoDia, DateTime inicioDoProximoDia)
        {
            try
            {
                IQueryable<Locacao> consulta = ConsultaLocacoesDoDia(inicioDoDia, inicioDoProximoDia)
                    .Include(locacao => locacao.Cliente)
                    .Include(locacao => locacao.Veiculo)
                    .ThenInclude(veiculo => veiculo.Categoria);

                if (_db.VisaoPlataformaAtiva)
                {
                    consulta = consulta.Include(locacao => locacao.Veiculo).ThenInclude(veiculo => veiculo.Empresa);
                }

                List<Locacao> locacoes = await consulta.ToListAsync();
                return locacoes;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPainelOperacional, GetType().ToString());
                throw;
            }
        }

        /// <summary>Conta as devolucoes concluidas do dia (lote 4, tela 15). Filtro da locadora do contexto; falha e registrada e relancada.</summary>
        public async Task<int> ContarDevolucoesConcluidasAsync(DateTime inicioDoDia, DateTime inicioDoProximoDia)
        {
            try
            {
                int quantidade = await ConsultaDevolucoesConcluidas(inicioDoDia, inicioDoProximoDia).CountAsync();

                return quantidade;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPainelOperacional, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada: locacoes nao desativadas FINALIZADAS com data_devolucao_efetiva em [inicioDoDia, inicioDoProximoDia).
        /// Publica para o teste de SQL por ToQueryString; quem executa e ContarDevolucoesConcluidasAsync.
        /// </summary>
        public IQueryable<Locacao> ConsultaDevolucoesConcluidas(DateTime inicioDoDia, DateTime inicioDoProximoDia)
        {
            try
            {
                IQueryable<Locacao> consulta = _db.Locacoes
                    .AsNoTracking()
                    .Where(locacao => locacao.DisabledAt == null
                        && locacao.Status == StatusLocacao.FINALIZADA
                        && locacao.DataDevolucaoEfetiva != null
                        && locacao.DataDevolucaoEfetiva >= inicioDoDia
                        && locacao.DataDevolucaoEfetiva < inicioDoProximoDia)
                    .ComVisaoDaPlataforma(_db, locacao => locacao.Veiculo.Empresa, _logService);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPainelOperacional, GetType().ToString());
                throw;
            }
        }

        /// <summary>Ids das locacoes informadas que nao tem vistoria ENTRADA ativa. Sem locacao, nao consulta o banco.</summary>
        public async Task<List<int>> FindIdsLocacoesSemVistoriaEntradaAsync(IReadOnlyCollection<int> idsLocacoes)
        {
            try
            {
                if (idsLocacoes.Count == 0)
                {
                    return new List<int>();
                }

                List<int> ids = await ConsultaLocacoesSemVistoriaEntrada(idsLocacoes).ToListAsync();

                return ids;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPainelOperacional, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada: ids das locacoes informadas (nao desativadas) SEM vistoria ENTRADA ativa (NOT EXISTS sobre vistoria, com
        /// o filtro da locadora). Publica para o teste de SQL por ToQueryString; quem executa e FindIdsLocacoesSemVistoriaEntradaAsync.
        /// </summary>
        public IQueryable<int> ConsultaLocacoesSemVistoriaEntrada(IReadOnlyCollection<int> idsLocacoes)
        {
            try
            {
                IQueryable<int> consulta = _db.Locacoes
                    .AsNoTracking()
                    .Where(locacao => idsLocacoes.Contains(locacao.IdLocacao)
                        && locacao.DisabledAt == null
                        && !_db.Vistorias.Any(vistoria => vistoria.IdLocacao == locacao.IdLocacao
                            && vistoria.DisabledAt == null
                            && vistoria.Tipo == TipoVistoria.ENTRADA))
                    .ComVisaoDaPlataforma(_db, locacao => locacao.Veiculo.Empresa, _logService)
                    .Select(locacao => locacao.IdLocacao);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPainelOperacional, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada: locacoes nao desativadas em aberto (RegrasStatusVeiculo.StatusLocacoesEmAberto, EM_ANDAMENTO e ATRASADA)
        /// com retirada ou devolucao prevista em [inicioDoDia, inicioDoProximoDia). Sem Include: quem chama acrescenta.
        /// </summary>
        public IQueryable<Locacao> ConsultaLocacoesDoDia(DateTime inicioDoDia, DateTime inicioDoProximoDia)
        {
            try
            {
                StatusLocacao[] statusAbertos = RegrasStatusVeiculo.StatusLocacoesEmAberto();

                IQueryable<Locacao> consulta = _db.Locacoes
                    .AsNoTracking()
                    .Where(locacao => locacao.DisabledAt == null
                        && statusAbertos.Contains(locacao.Status)
                        && ((locacao.DataRetirada >= inicioDoDia && locacao.DataRetirada < inicioDoProximoDia)
                            || (locacao.DataDevolucaoPrevista >= inicioDoDia && locacao.DataDevolucaoPrevista < inicioDoProximoDia)))
                    .ComVisaoDaPlataforma(_db, locacao => locacao.Veiculo.Empresa, _logService);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPainelOperacional, GetType().ToString());
                throw;
            }
        }
    }
}
