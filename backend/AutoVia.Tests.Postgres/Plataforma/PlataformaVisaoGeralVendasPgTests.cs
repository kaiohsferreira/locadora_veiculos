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
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Visao geral de vendas e propostas no PostgreSQL real, com relogio fixo: cada numero de vendas e de propostas (agora e no
    /// periodo) e igual ao total da lista com as mesmas datas e situacao; as bordas do periodo (DataVenda com o ate incluso;
    /// CreatedAt da proposta ate o fim do dia ate) e as exclusoes (operadora, locadora com exclusao logica, venda e proposta com
    /// exclusao logica) batem com a lista; locadoras ativas e desativadas batem com a tela Locadoras; a soma dos veiculos da
    /// visao e a soma de totalVeiculos da tela Locadoras.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PlataformaVisaoGeralVendasPgTests
    {
        /// <summary>Instante fixo do cenario: o periodo do filtro explicito termina no dia 01/12/2026.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        /// <summary>Inicio e fim (inclusive) do periodo usado nas provas de borda.</summary>
        private static readonly DateOnly InicioDoPeriodo = new DateOnly(2026, 11, 2);
        private static readonly DateOnly FimDoPeriodo = new DateOnly(2026, 12, 1);

        private const int QuantidadeGrande = 100;

        [FatoPostgres]
        public async Task Visao_VendasEPropostasIgualAsListasComBordasEExclusoes()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int funcionario = semente.Mundo.IdAtendenteA;
            int clienteA = semente.Mundo.IdClienteA1;
            int clienteB = semente.Mundo.IdClienteB1;

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, clienteA, funcionario, FimDoPeriodo, StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoB, clienteB, funcionario, InicioDoPeriodo, StatusDocumentacaoVenda.CONCLUIDA, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, clienteA, funcionario, new DateOnly(2026, 12, 2), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, clienteA, funcionario, new DateOnly(2026, 11, 1), StatusDocumentacaoVenda.EM_TRANSFERENCIA, FormaPagamentoVenda.CONSORCIO, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoLocadoraDesativada, clienteA, funcionario, new DateOnly(2026, 11, 20), StatusDocumentacaoVenda.EM_TRANSFERENCIA, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoOperadora, clienteA, funcionario, new DateOnly(2026, 11, 20), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoLocadoraExcluida, clienteA, funcionario, new DateOnly(2026, 11, 20), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                int idVendaDesativada = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, clienteA, funcionario, new DateOnly(2026, 11, 20), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                await DesativarVendaAsync(db, idVendaDesativada, MomentoDoCenario);

                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, clienteA, StatusPropostaCompra.ENVIADA, new DateTime(2026, 12, 1, 23, 59, 59));
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoB, clienteB, StatusPropostaCompra.ENVIADA, new DateTime(2026, 11, 2, 0, 0, 0));
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, clienteA, StatusPropostaCompra.ENVIADA, new DateTime(2026, 12, 2, 0, 0, 0));
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, clienteA, StatusPropostaCompra.ACEITA, new DateTime(2026, 11, 20, 10, 0, 0));
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoLocadoraDesativada, clienteB, StatusPropostaCompra.ENVIADA, new DateTime(2026, 11, 20, 10, 0, 0));
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoOperadora, clienteA, StatusPropostaCompra.ENVIADA, new DateTime(2026, 11, 20, 10, 0, 0));
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoLocadoraExcluida, clienteA, StatusPropostaCompra.ENVIADA, new DateTime(2026, 11, 20, 10, 0, 0));
                int idPropostaDesativada = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, clienteA, StatusPropostaCompra.ENVIADA, new DateTime(2026, 11, 20, 10, 0, 0));
                await DesativarPropostaAsync(db, idPropostaDesativada, MomentoDoCenario);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();
            PlataformaVendaRepository vendas = new PlataformaVendaRepository(leitura, log);
            PlataformaVisaoGeralService servico = new PlataformaVisaoGeralService(
                new PlataformaVisaoGeralRepository(leitura, log),
                new PlataformaLocadoraRepository(leitura, log),
                new PlataformaAluguelRepository(leitura, log),
                vendas,
                log,
                new ContextoEmpresa(log),
                cenario.Relogio);

            ReturnPlataformaVisaoGeralVO visao = await servico.ConsultarAsync(new FiltroPlataformaVisaoGeralVO { De = InicioDoPeriodo, Ate = FimDoPeriodo });

            // Valores escritos a mao a partir do cenario: 3 vendas (borda do De, borda do Ate e locadora desativada) e 4 propostas
            // (borda do fim do dia, borda do De, situacao ACEITA e locadora desativada); no bloco agora, 4 propostas ENVIADA sem data.
            Assert.Equal(3, visao.NoPeriodo.VendasTotal);
            Assert.Equal(4, visao.NoPeriodo.PropostasTotal);
            Assert.Equal(4, visao.Agora.PropostasAguardando);

            Assert.Equal(
                await vendas.ContarVendasAsync(new PlataformaVendaConsulta { De = visao.De, Ate = visao.Ate, Quantidade = QuantidadeGrande }),
                visao.NoPeriodo.VendasTotal);
            Assert.Equal(
                await vendas.ContarPropostasAsync(new PlataformaPropostaConsulta { De = visao.De, Ate = visao.Ate, Quantidade = QuantidadeGrande }),
                visao.NoPeriodo.PropostasTotal);
            Assert.Equal(
                await vendas.ContarPropostasAsync(new PlataformaPropostaConsulta { Situacao = StatusPropostaCompra.ENVIADA, Quantidade = QuantidadeGrande }),
                visao.Agora.PropostasAguardando);

            foreach (ReturnPlataformaContagemVO<StatusDocumentacaoVenda> contagem in visao.NoPeriodo.Vendas)
            {
                int daLista = await vendas.ContarVendasAsync(new PlataformaVendaConsulta { De = visao.De, Ate = visao.Ate, Estagio = contagem.Situacao, Quantidade = QuantidadeGrande });

                Assert.Equal(daLista, contagem.Quantidade);
            }

            foreach (ReturnPlataformaContagemVO<StatusPropostaCompra> contagem in visao.NoPeriodo.Propostas)
            {
                int daLista = await vendas.ContarPropostasAsync(new PlataformaPropostaConsulta { De = visao.De, Ate = visao.Ate, Situacao = contagem.Situacao, Quantidade = QuantidadeGrande });

                Assert.Equal(daLista, contagem.Quantidade);
            }

            // Borda do ate: so a venda e a proposta do dia 01/12 entram quando o periodo e so esse dia.
            Assert.Equal(1, await vendas.ContarVendasAsync(new PlataformaVendaConsulta { De = FimDoPeriodo, Ate = FimDoPeriodo, Quantidade = QuantidadeGrande }));
            Assert.Equal(1, await vendas.ContarPropostasAsync(new PlataformaPropostaConsulta { De = FimDoPeriodo, Ate = FimDoPeriodo, Quantidade = QuantidadeGrande }));
        }

        [FatoPostgres]
        public async Task Visao_LocadorasAtivasEDesativadasIgualAsDaTelaLocadoras()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            await CenarioVendaPlataformaSemente.CriarAsync(cenario);

            ReturnPlataformaVisaoGeralVO visao = await ConsultarVisaoAsync(cenario);

            using IServiceScope escopo = cenario.Fabrica.Services.CreateScope();
            IPlataformaLocadoraService telaLocadoras = escopo.ServiceProvider.GetRequiredService<IPlataformaLocadoraService>();
            int ativasNaTela = (await telaLocadoras.ListarAsync(new FiltroPlataformaLocadoraVO { Situacao = SituacaoLocadoraFiltro.ATIVAS, Pagina = 1, TamanhoPagina = 20 })).Total;
            int desativadasNaTela = (await telaLocadoras.ListarAsync(new FiltroPlataformaLocadoraVO { Situacao = SituacaoLocadoraFiltro.DESATIVADAS, Pagina = 1, TamanhoPagina = 20 })).Total;

            Assert.Equal(ativasNaTela, visao.Agora.LocadorasAtivas);
            Assert.Equal(desativadasNaTela, visao.Agora.LocadorasDesativadas);
        }

        [FatoPostgres]
        public async Task Visao_SomaDosVeiculosIgualASomaDasLocadorasNaTela()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            await CenarioVendaPlataformaSemente.CriarAsync(cenario);

            ReturnPlataformaVisaoGeralVO visao = await ConsultarVisaoAsync(cenario);

            using IServiceScope escopo = cenario.Fabrica.Services.CreateScope();
            IPlataformaLocadoraService telaLocadoras = escopo.ServiceProvider.GetRequiredService<IPlataformaLocadoraService>();
            int somaDaTela = (await telaLocadoras.ListarAsync(new FiltroPlataformaLocadoraVO { Situacao = SituacaoLocadoraFiltro.TODAS, Pagina = 1, TamanhoPagina = 20 })).Itens.Sum(x => x.TotalVeiculos);
            int somaDaVisao = visao.Agora.Veiculos.Sum(x => x.Quantidade);

            Assert.Equal(somaDaTela, somaDaVisao);
        }

        /// <summary>Consulta a visao geral com o filtro padrao (ultimos 30 dias) pelo servico, com leitura sem escopo.</summary>
        private static async Task<ReturnPlataformaVisaoGeralVO> ConsultarVisaoAsync(CenarioPostgres cenario)
        {
            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();
            PlataformaVisaoGeralService servico = new PlataformaVisaoGeralService(
                new PlataformaVisaoGeralRepository(leitura, log),
                new PlataformaLocadoraRepository(leitura, log),
                new PlataformaAluguelRepository(leitura, log),
                new PlataformaVendaRepository(leitura, log),
                log,
                new ContextoEmpresa(log),
                cenario.Relogio);

            return await servico.ConsultarAsync(new FiltroPlataformaVisaoGeralVO());
        }

        /// <summary>Exclusao logica de uma venda (DisabledAt) pelo contexto sem escopo.</summary>
        private static async Task DesativarVendaAsync(AutoViaDbContext db, int idVenda, DateTime agora)
        {
            AutoVia.Core.Entities.PgSql.Venda venda = await db.Vendas.IgnoreQueryFilters().SingleAsync(x => x.IdVenda == idVenda);
            venda.DisabledAt = agora;
            await db.SaveChangesAsync();
        }

        /// <summary>Exclusao logica de uma proposta de compra (DisabledAt) pelo contexto sem escopo.</summary>
        private static async Task DesativarPropostaAsync(AutoViaDbContext db, int idProposta, DateTime agora)
        {
            PropostaCompra proposta = await db.PropostasCompra.IgnoreQueryFilters().SingleAsync(x => x.IdPropostaCompra == idProposta);
            proposta.DisabledAt = agora;
            await db.SaveChangesAsync();
        }
    }
}
