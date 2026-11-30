using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Consulta real de negociações do VendaRepository traduzida pelo EF sem banco (ToQueryString). Prova que a proposta e a
    /// venda passam pelo filtro "Empresa" (pelo veículo), que só entram propostas enviadas e aceitas e que a etapa filtra o
    /// estágio da documentação. NÃO prova o resultado no PostgreSQL.
    /// </summary>
    public class VendaConsultasSqlTests
    {
        private const int EmpresaDoTeste = 4242;
        private const string ParametroEmpresa = "ef_filter__IdEmpresaContexto";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        private static VendaRepository CriarRepositorio(out AutoViaDbContext db)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(EmpresaDoTeste, 9, CargoFuncionario.ATENDENTE, false);
            db = new AutoViaDbContext(Opcoes, contexto);

            return new VendaRepository(db, new FakeLogService());
        }

        private static void ContemNoSql(string sql, string trecho)
        {
            Assert.True(sql.Contains(trecho), $"Trecho \"{trecho}\" não encontrado no SQL: {sql}");
        }

        [Fact]
        public void Negociacoes_TemOFiltroDaLocadoraNaPropostaENaVenda()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaNegociacoes(null).ToQueryString();

                ContemNoSql(sql, $"{ParametroEmpresa}='{EmpresaDoTeste}'");
                ContemNoSql(sql, "FROM proposta_compra");
                ContemNoSql(sql, "FROM venda");
                ContemNoSql(sql, "'ENVIADA'");
                ContemNoSql(sql, "'ACEITA'");
                Assert.True(sql.Split("id_empresa = @" + ParametroEmpresa).Length >= 3, "Proposta e venda deveriam ter o filtro da locadora: " + sql);
            }
        }

        [Fact]
        public void Negociacoes_EtapaEmTransferencia_FiltraOEstagioDaVenda()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaNegociacoes(EtapaNegociacaoVenda.EM_TRANSFERENCIA).ToQueryString();

                ContemNoSql(sql, "status_documentacao");
                ContemNoSql(sql, "EM_TRANSFERENCIA");
            }
        }

        [Fact]
        public void Negociacoes_AProjecaoComVeiculoClienteEVendedorTraduzParaSql()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = VendaRepository.Projetar(repositorio.ConsultaNegociacoes(null)).ToQueryString();

                ContemNoSql(sql, "placa");
                ContemNoSql(sql, "cpf");
                ContemNoSql(sql, "FROM funcionario");
                ContemNoSql(sql, "status_documentacao");
            }
        }
    }
}
