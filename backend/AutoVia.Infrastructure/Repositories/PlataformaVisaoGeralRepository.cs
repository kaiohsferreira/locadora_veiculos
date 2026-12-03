using AutoVia.Communication.Enums;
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
    /// Persistencia da visao geral da plataforma (so leitura, so quantidades). A unica consulta entre locadoras desta classe e a
    /// base privada de veiculos: sem a operadora e sem locadora com exclusao logica, e veiculo sem exclusao logica. A contagem
    /// e feita no banco (COUNT agrupado por situacao); nenhum veiculo vai para a memoria.
    /// </summary>
    public class PlataformaVisaoGeralRepository : IPlataformaVisaoGeralRepository
    {
        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public PlataformaVisaoGeralRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        /// <summary>Quantos veiculos ha por situacao nas locadoras (sem a operadora e sem as desativadas por exclusao logica).</summary>
        public async Task<Dictionary<StatusVeiculo, int>> ContarVeiculosPorSituacaoAsync()
        {
            try
            {
                List<KeyValuePair<StatusVeiculo, int>> linhas = await ProjetarVeiculosPorSituacao(ConsultaVeiculosParaVisaoGeral())
                    .ToListAsync();

                return linhas.ToDictionary(par => par.Key, par => par.Value);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaVisaoGeral, GetType().ToString());
                throw;
            }
        }

        /// <summary>Base privada dos veiculos da visao: operadora fora, locadora e veiculo sem exclusao logica. Unico bypass de escopo desta classe.</summary>
        private IQueryable<Veiculo> ConsultaVeiculosParaVisaoGeral()
        {
            try
            {
                IQueryable<Veiculo> consulta = _db.Veiculos
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.DisabledAt == null && x.Empresa.Operadora == false && x.Empresa.DisabledAt == null);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaVisaoGeral, GetType().ToString());
                throw;
            }
        }

        /// <summary>Projecao (COUNT agrupado por situacao) dos veiculos da base: so a situacao e a quantidade vao para o banco.</summary>
        private static IQueryable<KeyValuePair<StatusVeiculo, int>> ProjetarVeiculosPorSituacao(IQueryable<Veiculo> consulta)
        {
            return consulta
                .GroupBy(x => x.Status)
                .Select(grupo => new KeyValuePair<StatusVeiculo, int>(grupo.Key, grupo.Count()));
        }
    }
}
