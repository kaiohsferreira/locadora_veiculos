using AutoVia.Core.Entities.PgSql;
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
    /// <summary>
    /// Consultas da tela 10 (custo e resultado da frota, lote 4 de 30/11/2026) sobre as ordens de manutencao, no AutoViaDbContext
    /// com o filtro global "Empresa" do contexto, exceto na visão da plataforma, que usa ComVisaoDaPlataforma. As consultas nomeadas sao publicas para o teste de SQL; quem executa e cada
    /// metodo da interface. Todo catch registra no log e relanca.
    /// </summary>
    public class ResultadoFrotaRepository : IResultadoFrotaRepository
    {
        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public ResultadoFrotaRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        /// <summary>Consulta nomeada: ordens encerradas com saida em [de, ate], nao desativadas, da locadora do contexto (sem tracking), exceto na visão da plataforma, que usa ComVisaoDaPlataforma.</summary>
        public IQueryable<Manutencao> ConsultaOrdensEncerradasNoPeriodo(DateOnly de, DateOnly ate)
        {
            try
            {
                IQueryable<Manutencao> consulta = _db.Manutencoes
                    .AsNoTracking()
                    .Where(x => x.DisabledAt == null && x.DataSaida != null && x.DataSaida >= de && x.DataSaida <= ate)
                    .ComVisaoDaPlataforma(_db, x => x.Veiculo.Empresa, _logService);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarCustoResultadoFrota, GetType().ToString());
                throw;
            }
        }

        /// <summary>Consulta nomeada: ordens abertas (sem data de saida), nao desativadas, da locadora do contexto (sem tracking), exceto na visão da plataforma, que usa ComVisaoDaPlataforma.</summary>
        public IQueryable<Manutencao> ConsultaOrdensAbertasDaLocadora()
        {
            try
            {
                IQueryable<Manutencao> consulta = _db.Manutencoes
                    .AsNoTracking()
                    .Where(x => x.DisabledAt == null && x.DataSaida == null)
                    .ComVisaoDaPlataforma(_db, x => x.Veiculo.Empresa, _logService);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarCustoResultadoFrota, GetType().ToString());
                throw;
            }
        }

        /// <summary>Soma do custo das ordens encerradas no periodo, agrupada por tipo, no banco. Custo nulo nao soma.</summary>
        public async Task<List<CustoManutencaoTipoRegistro>> SomarCustoEncerradasPorTipoAsync(DateOnly de, DateOnly ate)
        {
            try
            {
                List<CustoManutencaoTipoRegistro> registros = await ConsultaOrdensEncerradasNoPeriodo(de, ate)
                    .GroupBy(x => x.Tipo)
                    .Select(grupo => new CustoManutencaoTipoRegistro
                    {
                        Tipo = grupo.Key,
                        Custo = grupo.Sum(x => x.Custo)
                    })
                    .ToListAsync();

                return registros;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarCustoResultadoFrota, GetType().ToString());
                throw;
            }
        }

        /// <summary>Entrada e saida das ordens encerradas no periodo (inclui as de custo nulo), projetadas no banco.</summary>
        public async Task<List<PeriodoOrdemRegistro>> ListarPeriodosOrdensEncerradasAsync(DateOnly de, DateOnly ate)
        {
            try
            {
                List<PeriodoOrdemRegistro> registros = await ConsultaOrdensEncerradasNoPeriodo(de, ate)
                    .Select(x => new PeriodoOrdemRegistro
                    {
                        DataEntrada = x.DataEntrada,
                        DataSaida = x.DataSaida!.Value
                    })
                    .ToListAsync();

                return registros;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarCustoResultadoFrota, GetType().ToString());
                throw;
            }
        }

        /// <summary>Ordens abertas da locadora, contadas por tipo, no banco. Na visão da plataforma, a contagem segue a consulta nomeada, que usa ComVisaoDaPlataforma.</summary>
        public async Task<List<OrdensAbertasTipoRegistro>> ContarOrdensAbertasPorTipoAsync()
        {
            try
            {
                List<OrdensAbertasTipoRegistro> registros = await ConsultaOrdensAbertasDaLocadora()
                    .GroupBy(x => x.Tipo)
                    .Select(grupo => new OrdensAbertasTipoRegistro
                    {
                        Tipo = grupo.Key,
                        Quantidade = grupo.Count()
                    })
                    .ToListAsync();

                return registros;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarCustoResultadoFrota, GetType().ToString());
                throw;
            }
        }
    }
}
