using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Query;
using Microsoft.EntityFrameworkCore.Storage;
using Npgsql;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Repositories
{
    /// <summary>
    /// Acesso a dados do sinistro e da linha do tempo (P9-BE-02 e P9-BE-03). Nenhuma consulta desliga o filtro "Empresa", exceto na visão da plataforma, que usa ComVisaoDaPlataforma:
    /// Sinistro e Locacao filtram pelo Veiculo e SinistroHistorico pelo Sinistro. Leituras sem rastreamento e só ativas;
    /// a gravação do sinistro com a abertura e a mudança de status com a linha do tempo são atômicas. Todo catch registra
    /// no log e relança.
    /// </summary>
    public class SinistroRepository : ISinistroRepository
    {
        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public SinistroRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        public async Task<List<Sinistro>> FindAllAsync(int? idVeiculo, StatusSinistro? status, int deslocamento, int quantidade)
        {
            try
            {
                IIncludableQueryable<Sinistro, Veiculo> comVeiculo = ConsultaSinistros(idVeiculo, status)
                    .Include(x => x.Veiculo);
                IQueryable<Sinistro> comLocadora = _db.VisaoPlataformaAtiva
                    ? comVeiculo.ThenInclude(v => v.Empresa)
                    : comVeiculo;

                List<Sinistro> sinistros = await comLocadora
                    .Include(x => x.Seguro)
                    .OrderByDescending(x => x.DataOcorrencia)
                    .ThenByDescending(x => x.IdSinistro)
                    .Skip(deslocamento)
                    .Take(quantidade)
                    .ToListAsync();

                return sinistros;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarSinistros, GetType().ToString());
                throw;
            }
        }

        public async Task<int> CountAsync(int? idVeiculo, StatusSinistro? status)
        {
            try
            {
                int total = await ConsultaSinistros(idVeiculo, status).CountAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarSinistros, GetType().ToString());
                throw;
            }
        }

        public async Task<Sinistro?> FindByIdAsync(int idSinistro)
        {
            try
            {
                Sinistro? sinistro = await ConsultaSinistroPorId(idSinistro).FirstOrDefaultAsync();

                return sinistro;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarSinistro, GetType().ToString());
                throw;
            }
        }

        public async Task<Locacao?> FindLocacaoAsync(int idLocacao)
        {
            try
            {
                Locacao? locacao = await _db.Locacoes
                    .AsNoTracking()
                    .Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null)
                    .FirstOrDefaultAsync();

                return locacao;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarSinistro, GetType().ToString());
                throw;
            }
        }

        public async Task<Sinistro> InsertComHistoricoAsync(Sinistro sinistro, SinistroHistorico abertura)
        {
            try
            {
                DateTime agora = DateTime.Now;

                await using IDbContextTransaction transacao = await _db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted);

                sinistro.IdSinistro = 0;
                sinistro.CreatedAt = agora;
                sinistro.UpdatedAt = agora;
                sinistro.DisabledAt = null;

                _db.Sinistros.Add(sinistro);
                await _db.SaveChangesAsync();

                PrepararRegistro(abertura, sinistro.IdSinistro, agora);
                _db.SinistroHistoricos.Add(abertura);
                await _db.SaveChangesAsync();

                await transacao.CommitAsync();

                return sinistro;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAbrirSinistro, GetType().ToString());
                throw;
            }
        }

        public async Task<bool> UpdateProtocoloAsync(int idSinistro, string protocolo)
        {
            try
            {
                Sinistro? salvo = await _db.Sinistros
                    .FirstOrDefaultAsync(x => x.IdSinistro == idSinistro && x.DisabledAt == null);

                if (salvo == null)
                {
                    return false;
                }

                salvo.ProtocoloSeguradora = protocolo;
                salvo.UpdatedAt = DateTime.Now;
                await _db.SaveChangesAsync();

                return true;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSincronizarSinistro, GetType().ToString());
                throw;
            }
        }

        public async Task<bool> UpdateStatusComHistoricoAsync(int idSinistro, StatusSinistro statusEsperado, StatusSinistro statusNovo, List<SinistroHistorico> registros)
        {
            try
            {
                DateTime agora = DateTime.Now;

                // RepeatableRead: se outra transação mudar a mesma linha depois da leitura, o PostgreSQL recusa esta
                // gravação (40001) em vez de sobrescrever a mudança do outro.
                await using IDbContextTransaction transacao = await _db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead);

                Sinistro? salvo = await _db.Sinistros
                    .FirstOrDefaultAsync(x => x.IdSinistro == idSinistro && x.DisabledAt == null);

                if (salvo == null || salvo.Status != statusEsperado)
                {
                    return false;
                }

                salvo.Status = statusNovo;
                salvo.UpdatedAt = agora;

                foreach (SinistroHistorico registro in registros)
                {
                    PrepararRegistro(registro, idSinistro, agora);
                    _db.SinistroHistoricos.Add(registro);
                }

                await _db.SaveChangesAsync();
                await transacao.CommitAsync();

                return true;
            }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException postgres && postgres.SqlState == PostgresErrorCodes.SerializationFailure)
            {
                _logService.Write(ex, ConstantsMessage.ErroAlterarStatusSinistro, GetType().ToString());
                throw new BusinessException(ConstantsMessage.ErroSinistroAlteradoAoMesmoTempo);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAlterarStatusSinistro, GetType().ToString());
                throw;
            }
        }

        public async Task<List<SinistroHistorico>> FindHistoricoAsync(int idSinistro)
        {
            try
            {
                List<SinistroHistorico> historico = await ConsultaHistorico(idSinistro)
                    .Include(x => x.Funcionario)
                    .ToListAsync();

                return historico;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarHistoricoSinistro, GetType().ToString());
                throw;
            }
        }

        /// <summary>Consulta nomeada da listagem: sinistros ativos com os filtros, sem rastreamento (filtro "Empresa" ligado, exceto na visão da plataforma, que usa ComVisaoDaPlataforma).</summary>
        public IQueryable<Sinistro> ConsultaSinistros(int? idVeiculo, StatusSinistro? status)
        {
            try
            {
                IQueryable<Sinistro> consulta = _db.Sinistros
                    .AsNoTracking()
                    .Where(x => x.DisabledAt == null);

                if (idVeiculo.HasValue)
                {
                    consulta = consulta.Where(x => x.IdVeiculo == idVeiculo.Value);
                }

                if (status.HasValue)
                {
                    consulta = consulta.Where(x => x.Status == status.Value);
                }

                consulta = consulta.ComVisaoDaPlataforma(_db, x => x.Veiculo.Empresa, _logService);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarSinistros, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada do detalhe: sinistro ativo pelo id, com veículo, apólice e a locação com o cliente (tela 07, filtro
        /// "Empresa" ligado, exceto na visão da plataforma, que usa ComVisaoDaPlataforma).
        /// </summary>
        public IQueryable<Sinistro> ConsultaSinistroPorId(int idSinistro)
        {
            try
            {
                IIncludableQueryable<Sinistro, Veiculo> comVeiculo = _db.Sinistros
                    .AsNoTracking()
                    .Include(x => x.Veiculo);
                IQueryable<Sinistro> comLocadora = _db.VisaoPlataformaAtiva
                    ? comVeiculo.ThenInclude(v => v.Empresa)
                    : comVeiculo;
                IQueryable<Sinistro> consulta = comLocadora
                    .Include(x => x.Seguro)
                    .Include(x => x.Locacao!)
                        .ThenInclude(x => x.Cliente)
                    .Where(x => x.IdSinistro == idSinistro && x.DisabledAt == null)
                    .ComVisaoDaPlataforma(_db, x => x.Veiculo.Empresa, _logService);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarSinistro, GetType().ToString());
                throw;
            }
        }

        /// <summary>Consulta nomeada da linha do tempo: registros ativos do sinistro, do mais antigo ao mais novo (filtro "Empresa" ligado, exceto na visão da plataforma, que usa ComVisaoDaPlataforma).</summary>
        public IQueryable<SinistroHistorico> ConsultaHistorico(int idSinistro)
        {
            try
            {
                IQueryable<SinistroHistorico> consulta = _db.SinistroHistoricos
                    .AsNoTracking()
                    .Where(x => x.IdSinistro == idSinistro && x.DisabledAt == null)
                    .ComVisaoDaPlataforma(_db, x => x.Sinistro.Veiculo.Empresa, _logService)
                    .OrderBy(x => x.DataAlteracao)
                    .ThenBy(x => x.IdSinistroHistorico);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarHistoricoSinistro, GetType().ToString());
                throw;
            }
        }

        /// <summary>Completa um registro da linha do tempo antes de gravar: id novo, sinistro e auditoria.</summary>
        private static void PrepararRegistro(SinistroHistorico registro, int idSinistro, DateTime agora)
        {
            registro.IdSinistroHistorico = 0;
            registro.IdSinistro = idSinistro;
            registro.CreatedAt = agora;
            registro.UpdatedAt = agora;
            registro.DisabledAt = null;
        }
    }
}
