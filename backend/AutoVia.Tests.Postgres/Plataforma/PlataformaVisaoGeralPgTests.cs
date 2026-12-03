using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Visao geral da plataforma no PostgreSQL real, pelos repositorios: a contagem de veiculos por situacao e igual a contagem
    /// direta da base (sem operadora, sem locadora nem veiculo com exclusao logica), e as contagens de reservas e de locacoes
    /// por situacao sao iguais as listas da plataforma. Relogio fixo do cenario; nenhum numero fixo do cenario.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PlataformaVisaoGeralPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const int QuantidadeGrande = 100;

        [FatoPostgres]
        public async Task VeiculosPorSituacao_IgualAContagemDaBaseSemOperadoraNemExcluidos()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();
            PlataformaVisaoGeralRepository repositorio = new PlataformaVisaoGeralRepository(leitura, log);

            Dictionary<StatusVeiculo, int> porSituacao = await repositorio.ContarVeiculosPorSituacaoAsync();
            List<StatusVeiculo> situacoesDaBase = await leitura.Veiculos
                .IgnoreQueryFilters()
                .Where(v => v.DisabledAt == null && v.Empresa.Operadora == false && v.Empresa.DisabledAt == null)
                .Select(v => v.Status)
                .ToListAsync();
            int totalSemFiltro = await leitura.Veiculos.IgnoreQueryFilters().CountAsync();

            Assert.Equal(situacoesDaBase.Count, porSituacao.Values.Sum());
            Assert.True(porSituacao.Values.Sum() < totalSemFiltro);

            foreach (IGrouping<StatusVeiculo, StatusVeiculo> grupo in situacoesDaBase.GroupBy(situacao => situacao))
            {
                Assert.Equal(grupo.Count(), porSituacao[grupo.Key]);
            }
        }

        [FatoPostgres]
        public async Task ReservasPorSituacao_IgualAListaDaPlataforma()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 1, 10, 9, 0, 0), StatusReserva.ATIVA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA2, semente.IdVeiculoA, new DateTime(2026, 1, 11, 9, 0, 0), StatusReserva.CONFIRMADA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteB1, semente.IdVeiculoB, new DateTime(2026, 1, 12, 9, 0, 0), StatusReserva.CANCELADA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(leitura, log);

            Dictionary<StatusReserva, int> porSituacao = await repositorio.ContarReservasPorSituacaoAsync(new PlataformaReservaConsulta());
            List<PlataformaReservaLinha> lista = await repositorio.ListarReservasAsync(ConsultaReserva(QuantidadeGrande));

            Assert.Equal(Enum.GetValues<StatusReserva>().Length, porSituacao.Count);

            foreach (StatusReserva situacao in Enum.GetValues<StatusReserva>())
            {
                Assert.Equal(lista.Count(linha => linha.Situacao == situacao), porSituacao[situacao]);
            }
        }

        [FatoPostgres]
        public async Task LocacoesPorSituacao_IgualAListaDaPlataforma()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 20, 9, 0, 0), new DateTime(2026, 11, 25, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 1, 9, 0, 0), new DateTime(2026, 11, 3, 9, 0, 0), StatusLocacao.ATRASADA);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoB, semente.Mundo.IdClienteB1, semente.Mundo.IdAtendenteA, new DateTime(2026, 10, 1, 9, 0, 0), new DateTime(2026, 10, 3, 9, 0, 0), StatusLocacao.FINALIZADA);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoB, semente.Mundo.IdClienteB1, semente.Mundo.IdAtendenteA, new DateTime(2026, 10, 5, 9, 0, 0), new DateTime(2026, 10, 7, 9, 0, 0), StatusLocacao.CANCELADA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(leitura, log);

            foreach (StatusLocacao situacao in Enum.GetValues<StatusLocacao>())
            {
                int contagem = await repositorio.ContarLocacoesAsync(ConsultaLocacao(situacao));
                List<PlataformaLocacaoLinha> lista = await repositorio.ListarLocacoesAsync(ConsultaLocacao(situacao));

                Assert.Equal(lista.Count, contagem);
            }
        }

        private static PlataformaReservaConsulta ConsultaReserva(int quantidade)
        {
            return new PlataformaReservaConsulta
            {
                IdLocadora = null,
                Situacao = null,
                De = null,
                Ate = null,
                Deslocamento = 0,
                Quantidade = quantidade
            };
        }

        private static PlataformaLocacaoConsulta ConsultaLocacao(StatusLocacao? situacao)
        {
            return new PlataformaLocacaoConsulta
            {
                Situacao = situacao,
                Deslocamento = 0,
                Quantidade = QuantidadeGrande,
                Agora = MomentoDoCenario
            };
        }
    }
}
