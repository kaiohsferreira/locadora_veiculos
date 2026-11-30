using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;

namespace AutoVia.Tests.MultasLocacao;

public sealed class MultasLocacaoModeloSqlTests
{
    [Theory]
    [InlineData(1)]
    [InlineData(4242)]
    public void ConsultasMultasEContexto_IsolamEmpresaEAtivosSemTravas(int idEmpresa)
    {
        ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
        contexto.Definir(idEmpresa, 20, CargoFuncionario.ATENDENTE, false);
        DbContextOptions<AutoViaDbContext> options = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Port=1;Database=teste_sem_banco").Options;
        using AutoViaDbContext db = new AutoViaDbContext(options, contexto);
        MultasLocacaoRepository repository = new MultasLocacaoRepository(db, contexto, new FakeLogService());
        string contextoSql = repository.ConsultaLocacao(10).ToQueryString();
        string multasSql = repository.ConsultaMultas(10).ToQueryString();
        foreach (string sql in new[] { contextoSql, multasSql })
        {
            Assert.Contains("id_empresa", sql);
            Assert.Contains($"='{idEmpresa}'", sql);
            Assert.Contains("disabled_at IS NULL", sql);
            Assert.Contains("id_locacao", sql);
            Assert.Contains("WHERE", sql);
            Assert.DoesNotContain("FOR UPDATE", sql);
        }
        Assert.Contains("MULTA_TRANSITO", multasSql);
        Assert.Empty(db.ChangeTracker.Entries());
        Assert.Contains("id_empresa = @empresa", MultasLocacaoRepository.SqlVeiculo);
        Assert.Contains("id_veiculo = @veiculo", MultasLocacaoRepository.SqlLocacao);
        Assert.EndsWith("FOR UPDATE", MultasLocacaoRepository.SqlVeiculo);
        Assert.EndsWith("FOR UPDATE", MultasLocacaoRepository.SqlLocacao);
    }

    [Fact]
    public void ModeloPossuiExatamenteCincoColunasNovasOpcionaisSemIndiceUnico()
    {
        ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
        DbContextOptions<AutoViaDbContext> options = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Port=1;Database=teste_sem_banco").Options;
        using AutoViaDbContext db = new AutoViaDbContext(options, contexto);
        IEntityType entity = db.Model.FindEntityType(typeof(CobrancaExtra))!;
        foreach ((string nome, int tamanho) in new[] { (nameof(CobrancaExtra.IdentificadorProvedor), 100),
            (nameof(CobrancaExtra.ProvedorMulta), 50), (nameof(CobrancaExtra.AmbienteMulta), 20), (nameof(CobrancaExtra.CodigoInfracao), 50) })
        {
            IProperty propriedade = entity.FindProperty(nome)!;
            Assert.True(propriedade.IsNullable);
            Assert.Equal(tamanho, propriedade.GetMaxLength());
        }
        IProperty data = entity.FindProperty(nameof(CobrancaExtra.DataHoraInfracao))!;
        Assert.True(data.IsNullable);
        Assert.Equal("timestamp without time zone", data.GetColumnType());
        Assert.DoesNotContain(entity.GetIndexes(), x => x.IsUnique);
    }

    [Fact]
    public void SemContexto_ConsultaFailClosed()
    {
        ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
        DbContextOptions<AutoViaDbContext> options = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Port=1;Database=teste_sem_banco").Options;
        using AutoViaDbContext db = new AutoViaDbContext(options, contexto);
        MultasLocacaoRepository repository = new MultasLocacaoRepository(db, contexto, new FakeLogService());
        string sql = repository.ConsultaMultas(10).ToQueryString();
        Assert.Contains("='False'", sql);
        Assert.Contains("='0'", sql);
    }
}
