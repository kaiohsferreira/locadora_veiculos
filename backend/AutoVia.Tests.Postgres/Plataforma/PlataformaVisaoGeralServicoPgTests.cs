using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Visao geral pelo servico no PostgreSQL real, com relogio fixo: cada numero do bloco agora e igual a contagem da lista sem
    /// datas; cada numero do periodo e igual a contagem da lista com as mesmas datas e situacao; o total das locacoes e igual a
    /// lista de todas as locacoes do periodo (as atrasadas nao somam de novo); locadoras ativas e desativadas batem com a
    /// contagem da tela. Locacoes desenhadas para acusar: uma atrasada dentro do periodo, uma atrasada fora dele e uma que
    /// so atrasa se o agora for deslocado em um dia.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PlataformaVisaoGeralServicoPgTests
    {
        /// <summary>Instante fixo do cenario (o periodo padrao sao os ultimos 30 dias ate esta data).</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const int QuantidadeGrande = 100;

        [FatoPostgres]
        public async Task Visao_CadaNumeroIgualAContagemDaSuaLista()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                int funcionario = semente.Mundo.IdAtendenteA;
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, funcionario, new DateTime(2026, 10, 1, 9, 0, 0), new DateTime(2026, 10, 3, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoB, semente.Mundo.IdClienteB1, funcionario, new DateTime(2026, 11, 20, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, funcionario, new DateTime(2026, 11, 15, 9, 0, 0), new DateTime(2026, 11, 18, 9, 0, 0), StatusLocacao.FINALIZADA);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoB, semente.Mundo.IdClienteB1, funcionario, new DateTime(2026, 11, 18, 9, 0, 0), new DateTime(2026, 11, 20, 9, 0, 0), StatusLocacao.CANCELADA);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, funcionario, new DateTime(2026, 12, 1, 11, 0, 0), new DateTime(2026, 12, 1, 12, 0, 0), StatusLocacao.EM_ANDAMENTO);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoB, semente.Mundo.IdClienteA2, funcionario, new DateTime(2026, 11, 10, 9, 0, 0), new DateTime(2026, 11, 20, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 11, 5, 9, 0, 0), StatusReserva.ATIVA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteB1, semente.IdVeiculoB, new DateTime(2026, 9, 1, 9, 0, 0), StatusReserva.CONFIRMADA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();
            PlataformaAluguelRepository aluguel = new PlataformaAluguelRepository(leitura, log);
            PlataformaLocadoraRepository locadoras = new PlataformaLocadoraRepository(leitura, log);
            PlataformaVisaoGeralService servico = new PlataformaVisaoGeralService(
                new PlataformaVisaoGeralRepository(leitura, log),
                locadoras,
                aluguel,
                new PlataformaVendaRepository(leitura, log),
                log,
                new ContextoEmpresa(log),
                cenario.Relogio);

            ReturnPlataformaVisaoGeralVO visao = await servico.ConsultarAsync(new FiltroPlataformaVisaoGeralVO());

            Assert.Equal(await aluguel.ContarLocacoesAsync(new PlataformaLocacaoConsulta { Situacao = StatusLocacao.EM_ANDAMENTO, Agora = MomentoDoCenario }), visao.Agora.LocacoesEmAndamento);
            Assert.Equal(await aluguel.ContarLocacoesAsync(new PlataformaLocacaoConsulta { Situacao = StatusLocacao.ATRASADA, Agora = MomentoDoCenario }), visao.Agora.LocacoesAtrasadas);
            Assert.Equal(await locadoras.CountAsync(null, null, SituacaoLocadoraFiltro.ATIVAS), visao.Agora.LocadorasAtivas);
            Assert.Equal(await locadoras.CountAsync(null, null, SituacaoLocadoraFiltro.DESATIVADAS), visao.Agora.LocadorasDesativadas);

            PlataformaLocacaoConsulta doPeriodo = new PlataformaLocacaoConsulta { De = visao.De, Ate = visao.Ate, Agora = MomentoDoCenario, Quantidade = QuantidadeGrande };
            Assert.Equal(await aluguel.ContarLocacoesAsync(new PlataformaLocacaoConsulta { De = visao.De, Ate = visao.Ate, Situacao = StatusLocacao.EM_ANDAMENTO, Agora = MomentoDoCenario }), visao.NoPeriodo.Locacoes.EmAndamento);
            Assert.Equal(await aluguel.ContarLocacoesAsync(new PlataformaLocacaoConsulta { De = visao.De, Ate = visao.Ate, Situacao = StatusLocacao.ATRASADA, Agora = MomentoDoCenario }), visao.NoPeriodo.Locacoes.DasQuaisAtrasadas);
            Assert.Equal(await aluguel.ContarLocacoesAsync(new PlataformaLocacaoConsulta { De = visao.De, Ate = visao.Ate, Situacao = StatusLocacao.FINALIZADA, Agora = MomentoDoCenario }), visao.NoPeriodo.Locacoes.Finalizadas);
            Assert.Equal(await aluguel.ContarLocacoesAsync(new PlataformaLocacaoConsulta { De = visao.De, Ate = visao.Ate, Situacao = StatusLocacao.CANCELADA, Agora = MomentoDoCenario }), visao.NoPeriodo.Locacoes.Canceladas);

            List<PlataformaLocacaoLinha> todasDoPeriodo = await aluguel.ListarLocacoesAsync(doPeriodo);
            Assert.Equal(todasDoPeriodo.Count, visao.NoPeriodo.Locacoes.Total);

            List<PlataformaReservaLinha> reservasDoPeriodo = await aluguel.ListarReservasAsync(new PlataformaReservaConsulta { De = visao.De, Ate = visao.Ate, Deslocamento = 0, Quantidade = QuantidadeGrande });
            Assert.Equal(reservasDoPeriodo.Count, visao.NoPeriodo.ReservasTotal);
        }
    }
}
