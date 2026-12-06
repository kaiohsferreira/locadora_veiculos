using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using System.Data;
using System.Data.Common;

namespace AutoVia.Infrastructure.Repositories;

public sealed class MultasLocacaoRepository : IMultasLocacaoRepository
{
    internal const string SqlVeiculo = "SELECT id_veiculo FROM veiculo WHERE id_veiculo = @id AND id_empresa = @empresa AND disabled_at IS NULL FOR UPDATE";
    internal const string SqlLocacao = "SELECT id_locacao FROM locacao WHERE id_locacao = @id AND id_veiculo = @veiculo AND disabled_at IS NULL FOR UPDATE";
    private const string ParametroId = "id";
    private const string ParametroEmpresa = "empresa";
    private const string ParametroVeiculo = "veiculo";
    private readonly AutoViaDbContext _db;
    private readonly IContextoEmpresa _contexto;
    private readonly ILogService _logService;

    public MultasLocacaoRepository(AutoViaDbContext db, IContextoEmpresa contexto, ILogService logService)
    { _db = db; _contexto = contexto; _logService = logService; }

    public IQueryable<Locacao> ConsultaLocacao(int idLocacao)
    {
        try
        {
            return _db.Locacoes.AsNoTracking().Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null
                && x.Veiculo.DisabledAt == null && x.Veiculo.IdEmpresa == _contexto.IdEmpresa && _contexto.IdEmpresa > 0)
                .Include(x => x.Veiculo).Include(x => x.Vistorias.Where(v => v.DisabledAt == null)).AsSingleQuery();
        }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    public IQueryable<CobrancaExtra> ConsultaMultas(int idLocacao)
    {
        try
        {
            return _db.CobrancasExtras.AsNoTracking().Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null
                && x.Tipo == TipoCobrancaExtra.MULTA_TRANSITO && x.Locacao.DisabledAt == null
                && x.Locacao.Veiculo.DisabledAt == null && x.Locacao.Veiculo.IdEmpresa == _contexto.IdEmpresa && _contexto.IdEmpresa > 0);
        }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    /// <summary>
    /// Consulta da locacao na visao da plataforma: sem o filtro de locadora do contexto, restrita pelo helper as empresas nao
    /// operadoras ativas (e a locadora escolhida, quando houver). So monta a consulta, sem executar.
    /// </summary>
    public IQueryable<Locacao> ConsultaLocacaoDaPlataforma(int idLocacao)
    {
        try
        {
            return _db.Locacoes.AsNoTracking().Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null
                && x.Veiculo.DisabledAt == null)
                .Include(x => x.Veiculo).Include(x => x.Vistorias.Where(v => v.DisabledAt == null)).AsSingleQuery()
                .ComVisaoDaPlataforma(_db, x => x.Veiculo.Empresa, _logService);
        }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    /// <summary>Cobrancas de multa na visao da plataforma, com o mesmo criterio de ConsultaLocacaoDaPlataforma. So monta a consulta.</summary>
    public IQueryable<CobrancaExtra> ConsultaMultasDaPlataforma(int idLocacao)
    {
        try
        {
            return _db.CobrancasExtras.AsNoTracking().Where(x => x.IdLocacao == idLocacao && x.DisabledAt == null
                && x.Tipo == TipoCobrancaExtra.MULTA_TRANSITO && x.Locacao.DisabledAt == null
                && x.Locacao.Veiculo.DisabledAt == null)
                .ComVisaoDaPlataforma(_db, x => x.Locacao.Veiculo.Empresa, _logService);
        }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    /// <summary>Escolhe a consulta da locacao pelo modo: visao da plataforma ou locadora do contexto (SQL de hoje).</summary>
    private IQueryable<Locacao> ConsultaLocacaoDaVisao(int idLocacao)
    {
        try { return _contexto.VisaoPlataforma ? ConsultaLocacaoDaPlataforma(idLocacao) : ConsultaLocacao(idLocacao); }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    /// <summary>Escolhe a consulta das multas pelo modo: visao da plataforma ou locadora do contexto (SQL de hoje).</summary>
    private IQueryable<CobrancaExtra> ConsultaMultasDaVisao(int idLocacao)
    {
        try { return _contexto.VisaoPlataforma ? ConsultaMultasDaPlataforma(idLocacao) : ConsultaMultas(idLocacao); }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    public async Task<Locacao?> BuscarLocacaoAsync(int idLocacao)
    {
        try { return await ConsultaLocacaoDaVisao(idLocacao).FirstOrDefaultAsync(); }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    public async Task<List<CobrancaExtra>> ListarTodasAsync(int idLocacao)
    {
        try { return await ConsultaMultas(idLocacao).OrderBy(x => x.IdCobranca).ToListAsync(); }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    public async Task<List<CobrancaExtra>> ListarPaginaAsync(int idLocacao, int deslocamento, int tamanho)
    {
        try { return await ConsultaMultasDaVisao(idLocacao).OrderByDescending(x => x.DataLancamento).ThenByDescending(x => x.IdCobranca).Skip(deslocamento).Take(tamanho).ToListAsync(); }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    public async Task<int> ContarAsync(int idLocacao)
    {
        try { return await ConsultaMultasDaVisao(idLocacao).CountAsync(); }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    public async Task InserirLoteAsync(IReadOnlyList<CobrancaExtra> cobrancas)
    {
        try
        {
            _db.CobrancasExtras.AddRange(cobrancas);
            await _db.SaveChangesAsync();
        }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    public async Task<T> ComLocacaoBloqueadaAsync<T>(int idLocacao, int idVeiculo, Func<Task<T>> operacao)
    {
        try
        {
            // O gateway ja foi executado. Nenhuma consulta externa ocorre dentro desta transacao.
            if (!await ConsultaLocacao(idLocacao).AnyAsync(x => x.IdVeiculo == idVeiculo))
                throw new NotFoundException(ConstantsMessage.ErroLocacaoNaoEncontrada);
            await using IDbContextTransaction transacao = await _db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted);
            if (!await BloquearAsync(SqlVeiculo, idVeiculo, idVeiculo) || !await BloquearAsync(SqlLocacao, idLocacao, idVeiculo))
                throw new NotFoundException(ConstantsMessage.ErroLocacaoNaoEncontrada);
            if (!await ConsultaLocacao(idLocacao).AnyAsync(x => x.IdVeiculo == idVeiculo))
                throw new NotFoundException(ConstantsMessage.ErroLocacaoNaoEncontrada);
            T resultado = await operacao();
            await transacao.CommitAsync();
            return resultado;
        }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    private async Task<bool> BloquearAsync(string sql, int id, int idVeiculo)
    {
        try
        {
            DbConnection conexao = _db.Database.GetDbConnection();
            await using DbCommand comando = conexao.CreateCommand();
            comando.CommandText = sql;
            comando.Transaction = _db.Database.CurrentTransaction?.GetDbTransaction();
            foreach ((string nome, int valor) in new[] { (ParametroId, id), (ParametroEmpresa, _contexto.IdEmpresa), (ParametroVeiculo, idVeiculo) })
            {
                DbParameter parametro = comando.CreateParameter();
                parametro.ParameterName = nome;
                parametro.Value = valor;
                comando.Parameters.Add(parametro);
            }
            object? resultado = await comando.ExecuteScalarAsync();
            return resultado != null && resultado != DBNull.Value;
        }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }
}
