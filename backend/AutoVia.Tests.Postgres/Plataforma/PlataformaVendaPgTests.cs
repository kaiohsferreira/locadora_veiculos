using AutoMapper;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Postgres.Arcabouco;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Consultas de vendas e de propostas da plataforma no PostgreSQL real, pelo repositorio: filtro de locadora, operadora e
    /// exclusao logica fora, veiculo desativado e locadora desativada dentro (com a marca), ordem com desempate pelo id, bordas
    /// de data (venda por data e proposta por criacao), total real com corte de pagina, contagem por estagio com zeros e o 404
    /// unico (nulo) para inexistente, desativada, operadora e locadora excluida.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PlataformaVendaPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const int IdInexistente = 999999;
        private const int QuantidadeGrande = 100;
        private const string PlacaVeiculoA = "VND0A01";

        [FatoPostgres]
        public async Task FiltroDeLocadora_SoTrazAsVendasDaLocadora()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 10), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 11), StatusDocumentacaoVenda.CONCLUIDA, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoB, semente.Mundo.IdClienteB1, semente.Mundo.IdVendedorB, new DateOnly(2026, 1, 12), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);
            PlataformaVendaConsulta consulta = Consulta(semente.Mundo.IdLocadoraA, null, null, null, null, 0, QuantidadeGrande);

            int total = await repositorio.ContarVendasAsync(consulta);
            List<PlataformaVendaLinha> linhas = await repositorio.ListarVendasAsync(consulta);

            Assert.Equal(2, total);
            Assert.Equal(2, linhas.Count);
            Assert.All(linhas, (PlataformaVendaLinha linha) => Assert.Equal(semente.Mundo.IdLocadoraA, linha.IdLocadora));
        }

        /// <summary>Sem filtro: a operadora e a locadora excluida nunca entram; o veiculo desativado e a locadora desativada entram (esta com a marca); a venda com exclusao logica nao entra.</summary>
        [FatoPostgres]
        public async Task OperadoraEExcluidaFora_VeiculoDesativadoEEntra_LocadoraDesativadaEntraComAMarca()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idIncluida;
            int idVeiculoDesativado;
            int idLocadoraDesativada;
            int idOperadora;
            int idLocadoraExcluida;
            int idExcluidaLogicamente;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idIncluida = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 10), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                idVeiculoDesativado = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoDesativado, semente.Mundo.IdClienteA2, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 11), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                idLocadoraDesativada = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoLocadoraDesativada, semente.Mundo.IdClienteB1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 12), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                idOperadora = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoOperadora, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 13), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                idLocadoraExcluida = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoLocadoraExcluida, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 14), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                idExcluidaLogicamente = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 15), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                AutoVia.Core.Entities.PgSql.Venda excluida = await db.Vendas.IgnoreQueryFilters().SingleAsync(x => x.IdVenda == idExcluidaLogicamente);
                excluida.DisabledAt = MomentoDoCenario;
                await db.SaveChangesAsync();
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);
            PlataformaVendaConsulta consulta = Consulta(null, null, null, null, null, 0, QuantidadeGrande);

            int total = await repositorio.ContarVendasAsync(consulta);
            List<PlataformaVendaLinha> linhas = await repositorio.ListarVendasAsync(consulta);

            Assert.Equal(3, total);
            List<int> ids = linhas.Select((PlataformaVendaLinha linha) => linha.IdVenda).ToList();
            Assert.Equal(new List<int> { idLocadoraDesativada, idVeiculoDesativado, idIncluida }, ids);
            Assert.True(linhas.Single((PlataformaVendaLinha linha) => linha.IdVenda == idLocadoraDesativada).LocadoraDesativada);
            Assert.DoesNotContain(idOperadora, ids);
            Assert.DoesNotContain(idLocadoraExcluida, ids);
            Assert.DoesNotContain(idExcluidaLogicamente, ids);
        }

        /// <summary>Datas iguais: o desempate e o id decrescente, sem depender da ordem de insercao.</summary>
        [FatoPostgres]
        public async Task Ordem_DataIgualDesempataPeloIdDecrescente()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int primeira;
            int segunda;
            int terceira;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                primeira = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 2, 5), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                segunda = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 2, 5), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                terceira = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 2, 5), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);
            List<PlataformaVendaLinha> linhas = await repositorio.ListarVendasAsync(Consulta(semente.Mundo.IdLocadoraA, null, null, null, null, 0, QuantidadeGrande));

            List<int> ids = linhas.Select((PlataformaVendaLinha linha) => linha.IdVenda).ToList();
            Assert.Equal(new List<int> { terceira, segunda, primeira }, ids);
        }

        /// <summary>Venda por data (DateOnly): de e ate entram; o dia antes do de e o dia depois do ate ficam de fora.</summary>
        [FatoPostgres]
        public async Task BordasDeDataDaVenda_DeEAteEntramNosDois()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idDiaAntes;
            int idDe;
            int idAte;
            int idDiaDepois;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idDiaAntes = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 31), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                idDe = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 2, 1), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                idAte = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 2, 28), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                idDiaDepois = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 3, 1), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);
            PlataformaVendaConsulta consulta = Consulta(semente.Mundo.IdLocadoraA, null, null, new DateOnly(2026, 2, 1), new DateOnly(2026, 2, 28), 0, QuantidadeGrande);

            int total = await repositorio.ContarVendasAsync(consulta);
            List<int> ids = (await repositorio.ListarVendasAsync(consulta)).Select((PlataformaVendaLinha linha) => linha.IdVenda).ToList();

            Assert.Equal(2, total);
            Assert.Equal(new List<int> { idAte, idDe }, ids);
            Assert.DoesNotContain(idDiaAntes, ids);
            Assert.DoesNotContain(idDiaDepois, ids);
        }

        /// <summary>Detalhe: a venda da locadora leva a placa; inexistente, da operadora, excluida logicamente e de locadora excluida dao nulo (o mesmo 404).</summary>
        [FatoPostgres]
        public async Task ObterVenda_SoAVendaDaLocadoraTemDetalhe()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idDaLocadora;
            int idDaOperadora;
            int idExcluidaLogicamente;
            int idDeLocadoraExcluida;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idDaLocadora = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 10), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                idDaOperadora = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoOperadora, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 10), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                idExcluidaLogicamente = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 10), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                idDeLocadoraExcluida = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoLocadoraExcluida, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 10), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                AutoVia.Core.Entities.PgSql.Venda excluida = await db.Vendas.IgnoreQueryFilters().SingleAsync(x => x.IdVenda == idExcluidaLogicamente);
                excluida.DisabledAt = MomentoDoCenario;
                await db.SaveChangesAsync();
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);

            PlataformaVendaDetalheLinha? detalhe = await repositorio.ObterVendaAsync(idDaLocadora);
            Assert.NotNull(detalhe);
            Assert.Equal(PlacaVeiculoA, detalhe!.Placa);
            Assert.Null(await repositorio.ObterVendaAsync(IdInexistente));
            Assert.Null(await repositorio.ObterVendaAsync(idDaOperadora));
            Assert.Null(await repositorio.ObterVendaAsync(idExcluidaLogicamente));
            Assert.Null(await repositorio.ObterVendaAsync(idDeLocadoraExcluida));
        }

        /// <summary>Propostas: RECUSADA e CANCELADA entram sem filtro; com a situacao pedida, so essa; a da operadora nao entra.</summary>
        [FatoPostgres]
        public async Task Propostas_RecusadaECancelada_EntramESoFiltroDaSituacaoRestringe()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idEnviada;
            int idRecusada;
            int idCancelada;
            int idDaOperadora;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idEnviada = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, new DateTime(2026, 2, 10, 9, 0, 0));
                idRecusada = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, StatusPropostaCompra.RECUSADA, new DateTime(2026, 2, 11, 9, 0, 0));
                idCancelada = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.CANCELADA, new DateTime(2026, 2, 12, 9, 0, 0));
                idDaOperadora = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoOperadora, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, new DateTime(2026, 2, 13, 9, 0, 0));
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);

            PlataformaPropostaConsulta semFiltro = ConsultaProposta(null, null, null, null, 0, QuantidadeGrande);
            List<int> ids = (await repositorio.ListarPropostasAsync(semFiltro)).Select((PlataformaPropostaLinha linha) => linha.IdPropostaCompra).ToList();
            Assert.Equal(3, await repositorio.ContarPropostasAsync(semFiltro));
            Assert.Equal(new List<int> { idCancelada, idRecusada, idEnviada }, ids);
            Assert.DoesNotContain(idDaOperadora, ids);

            PlataformaPropostaConsulta soCancelada = ConsultaProposta(null, StatusPropostaCompra.CANCELADA, null, null, 0, QuantidadeGrande);
            Assert.Equal(1, await repositorio.ContarPropostasAsync(soCancelada));
        }

        /// <summary>Proposta por criacao: o inicio do dia de de entra; o ultimo segundo do dia de ate (23:59:59) entra; o dia anterior (23:59:59) e o dia seguinte a 00:00:00 ficam de fora.</summary>
        [FatoPostgres]
        public async Task BordasDeDataDaProposta_UsaCriadoEmComAteIncluso()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idDiaAntes;
            int idInicio;
            int idFimDoAte;
            int idDiaDepois;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idDiaAntes = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, new DateTime(2026, 1, 31, 23, 59, 59));
                idInicio = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, new DateTime(2026, 2, 1, 0, 0, 0));
                idFimDoAte = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.RECUSADA, new DateTime(2026, 2, 28, 23, 59, 59));
                idDiaDepois = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, new DateTime(2026, 3, 1, 0, 0, 0));
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);
            PlataformaPropostaConsulta consulta = ConsultaProposta(semente.Mundo.IdLocadoraA, null, new DateOnly(2026, 2, 1), new DateOnly(2026, 2, 28), 0, QuantidadeGrande);

            List<int> ids = (await repositorio.ListarPropostasAsync(consulta)).Select((PlataformaPropostaLinha linha) => linha.IdPropostaCompra).ToList();

            Assert.Equal(2, await repositorio.ContarPropostasAsync(consulta));
            Assert.Equal(new List<int> { idFimDoAte, idInicio }, ids);
            Assert.DoesNotContain(idDiaAntes, ids);
            Assert.DoesNotContain(idDiaDepois, ids);
        }

        /// <summary>Contagem por estagio: todas as chaves do enum aparecem, as que nao tem venda com zero.</summary>
        [FatoPostgres]
        public async Task ContagemPorEstagio_DevolveTodasAsChavesComZero()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 10), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);

            Dictionary<StatusDocumentacaoVenda, int> porEstagio = await repositorio.ContarVendasPorEstagioAsync(Consulta(semente.Mundo.IdLocadoraA, null, null, null, null, 0, QuantidadeGrande));

            int quantidadeDeEstagios = Enum.GetValues<StatusDocumentacaoVenda>().Length;
            Assert.Equal(quantidadeDeEstagios, porEstagio.Count);
            Assert.Equal(1, porEstagio[StatusDocumentacaoVenda.PENDENTE]);
            Assert.Equal(0, porEstagio[StatusDocumentacaoVenda.CONCLUIDA]);
        }

        /// <summary>Contagem por estagio com um estagio preenchido: as outras chaves saem com o numero certo e a contagem ignora o proprio filtro.</summary>
        [FatoPostgres]
        public async Task ContagemPorEstagio_ComEstagioPreenchido_DevolveAsOutrasChavesCertas()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 10), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 11), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 12), StatusDocumentacaoVenda.CONCLUIDA, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);

            Dictionary<StatusDocumentacaoVenda, int> porEstagio = await repositorio.ContarVendasPorEstagioAsync(Consulta(semente.Mundo.IdLocadoraA, StatusDocumentacaoVenda.PENDENTE, null, null, null, 0, QuantidadeGrande));

            Assert.Equal(2, porEstagio[StatusDocumentacaoVenda.PENDENTE]);
            Assert.Equal(1, porEstagio[StatusDocumentacaoVenda.CONCLUIDA]);
            Assert.Equal(3, porEstagio.Values.Sum());
        }

        /// <summary>Contagem por situacao da proposta com uma situacao preenchida: as outras chaves saem com o numero certo e a contagem ignora o proprio filtro.</summary>
        [FatoPostgres]
        public async Task ContagemPorSituacaoDaProposta_ComSituacaoPreenchida_DevolveAsOutrasChavesCertas()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, new DateTime(2026, 2, 10, 9, 0, 0));
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, StatusPropostaCompra.ENVIADA, new DateTime(2026, 2, 11, 9, 0, 0));
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.RECUSADA, new DateTime(2026, 2, 12, 9, 0, 0));
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);

            Dictionary<StatusPropostaCompra, int> porSituacao = await repositorio.ContarPropostasPorSituacaoAsync(ConsultaProposta(semente.Mundo.IdLocadoraA, StatusPropostaCompra.ENVIADA, null, null, 0, QuantidadeGrande));

            Assert.Equal(2, porSituacao[StatusPropostaCompra.ENVIADA]);
            Assert.Equal(1, porSituacao[StatusPropostaCompra.RECUSADA]);
            Assert.Equal(0, porSituacao[StatusPropostaCompra.CANCELADA]);
            Assert.Equal(3, porSituacao.Values.Sum());
        }

        /// <summary>Proposta com exclusao logica nao entra na lista, na contagem nem no detalhe; as outras continuam.</summary>
        [FatoPostgres]
        public async Task PropostaComExclusaoLogica_NaoEntraNemNoDetalheNemNasContagens()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idNormalAntiga;
            int idExcluida;
            int idNormalNova;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idNormalAntiga = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, new DateTime(2026, 2, 10, 9, 0, 0));
                idExcluida = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, StatusPropostaCompra.ENVIADA, new DateTime(2026, 2, 11, 9, 0, 0));
                idNormalNova = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.RECUSADA, new DateTime(2026, 2, 12, 9, 0, 0));
                AutoVia.Core.Entities.PgSql.PropostaCompra excluida = await db.PropostasCompra.IgnoreQueryFilters().SingleAsync(x => x.IdPropostaCompra == idExcluida);
                excluida.DisabledAt = MomentoDoCenario;
                await db.SaveChangesAsync();
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);
            PlataformaPropostaConsulta semFiltro = ConsultaProposta(null, null, null, null, 0, QuantidadeGrande);

            List<int> ids = (await repositorio.ListarPropostasAsync(semFiltro)).Select((PlataformaPropostaLinha linha) => linha.IdPropostaCompra).ToList();

            Assert.Equal(2, await repositorio.ContarPropostasAsync(semFiltro));
            Assert.Equal(new List<int> { idNormalNova, idNormalAntiga }, ids);
            Assert.DoesNotContain(idExcluida, ids);
            Assert.Null(await repositorio.ObterPropostaAsync(idExcluida));
            Assert.NotNull(await repositorio.ObterPropostaAsync(idNormalAntiga));
        }

        /// <summary>Proposta de veiculo de locadora excluida nao entra em lista, contagem, detalhe nem com o filtro da propria locadora.</summary>
        [FatoPostgres]
        public async Task PropostaDeLocadoraExcluida_NaoEntraEmNada()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idDaLocadora;
            int idDeLocadoraExcluida;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idDaLocadora = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, new DateTime(2026, 2, 10, 9, 0, 0));
                idDeLocadoraExcluida = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoLocadoraExcluida, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, new DateTime(2026, 2, 11, 9, 0, 0));
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);

            List<int> ids = (await repositorio.ListarPropostasAsync(ConsultaProposta(null, null, null, null, 0, QuantidadeGrande))).Select((PlataformaPropostaLinha linha) => linha.IdPropostaCompra).ToList();
            Assert.Equal(new List<int> { idDaLocadora }, ids);
            Assert.Equal(1, await repositorio.ContarPropostasAsync(ConsultaProposta(null, null, null, null, 0, QuantidadeGrande)));
            Assert.Equal(0, await repositorio.ContarPropostasAsync(ConsultaProposta(semente.IdLocadoraExcluida, null, null, null, 0, QuantidadeGrande)));
            Assert.Empty(await repositorio.ListarPropostasAsync(ConsultaProposta(semente.IdLocadoraExcluida, null, null, null, 0, QuantidadeGrande)));
            Assert.Null(await repositorio.ObterPropostaAsync(idDeLocadoraExcluida));
        }

        /// <summary>Propostas com a mesma data de criacao desempatam pelo id decrescente, sem depender da ordem de insercao.</summary>
        [FatoPostgres]
        public async Task PropostasComMesmaCriacao_DesempatamPeloIdDecrescente()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int primeira;
            int segunda;
            int terceira;
            DateTime mesmoInstante = new DateTime(2026, 2, 10, 9, 0, 0);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                primeira = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, mesmoInstante);
                segunda = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, StatusPropostaCompra.ENVIADA, mesmoInstante);
                terceira = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, mesmoInstante);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);

            List<int> ids = (await repositorio.ListarPropostasAsync(ConsultaProposta(semente.Mundo.IdLocadoraA, null, null, null, 0, QuantidadeGrande))).Select((PlataformaPropostaLinha linha) => linha.IdPropostaCompra).ToList();

            Assert.Equal(new List<int> { terceira, segunda, primeira }, ids);
        }

        /// <summary>Filtro de forma de pagamento da venda devolve so a forma pedida, na lista e na contagem.</summary>
        [FatoPostgres]
        public async Task FiltroDeFormaDaVenda_DevolveSoAFormaPedida()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idAVista;
            int idFinanciamento;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idAVista = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 10), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                idFinanciamento = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdVendedorA, new DateOnly(2026, 1, 11), StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);
            PlataformaVendaConsulta aVista = Consulta(semente.Mundo.IdLocadoraA, null, FormaPagamentoVenda.A_VISTA, null, null, 0, QuantidadeGrande);
            PlataformaVendaConsulta financiamento = Consulta(semente.Mundo.IdLocadoraA, null, FormaPagamentoVenda.FINANCIAMENTO, null, null, 0, QuantidadeGrande);

            List<int> idsAVista = (await repositorio.ListarVendasAsync(aVista)).Select((PlataformaVendaLinha linha) => linha.IdVenda).ToList();
            List<int> idsFinanciamento = (await repositorio.ListarVendasAsync(financiamento)).Select((PlataformaVendaLinha linha) => linha.IdVenda).ToList();

            Assert.Equal(new List<int> { idAVista }, idsAVista);
            Assert.Equal(1, await repositorio.ContarVendasAsync(aVista));
            Assert.Equal(new List<int> { idFinanciamento }, idsFinanciamento);
            Assert.Equal(1, await repositorio.ContarVendasAsync(financiamento));
        }

        /// <summary>Sem filtro de situacao, a lista traz as quatro situacoes da proposta, da mais nova para a mais antiga.</summary>
        [FatoPostgres]
        public async Task PropostasSemFiltro_TrazAsQuatroSituacoes()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idEnviada;
            int idAceita;
            int idRecusada;
            int idCancelada;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idEnviada = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, new DateTime(2026, 2, 10, 9, 0, 0));
                idAceita = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, StatusPropostaCompra.ACEITA, new DateTime(2026, 2, 11, 9, 0, 0));
                idRecusada = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.RECUSADA, new DateTime(2026, 2, 12, 9, 0, 0));
                idCancelada = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, StatusPropostaCompra.CANCELADA, new DateTime(2026, 2, 13, 9, 0, 0));
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorio(leitura, cenario);
            PlataformaPropostaConsulta semFiltro = ConsultaProposta(null, null, null, null, 0, QuantidadeGrande);

            List<PlataformaPropostaLinha> linhas = await repositorio.ListarPropostasAsync(semFiltro);

            Assert.Equal(4, await repositorio.ContarPropostasAsync(semFiltro));
            Assert.Equal(new List<int> { idCancelada, idRecusada, idAceita, idEnviada }, linhas.Select((PlataformaPropostaLinha linha) => linha.IdPropostaCompra).ToList());
            Assert.Equal(new List<StatusPropostaCompra> { StatusPropostaCompra.CANCELADA, StatusPropostaCompra.RECUSADA, StatusPropostaCompra.ACEITA, StatusPropostaCompra.ENVIADA }, linhas.Select((PlataformaPropostaLinha linha) => linha.Situacao).ToList());
        }

        /// <summary>Proposta CANCELADA sem datas, pelo servico sobre o PostgreSQL: vale a janela dos ultimos 30 dias contando hoje, pela data de criacao; fora da janela e da operadora nao entram.</summary>
        [FatoPostgres]
        public async Task PropostaCanceladaSemDatas_TrazOsUltimos30DiasPelaCriacao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idAntesDaJanela;
            int idNoPrimeiroDia;
            int idHoje;
            int idDaOperadora;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idAntesDaJanela = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.CANCELADA, new DateTime(2026, 11, 1, 23, 59, 59));
                idNoPrimeiroDia = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, StatusPropostaCompra.CANCELADA, new DateTime(2026, 11, 2, 0, 0, 0));
                idHoje = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.CANCELADA, new DateTime(2026, 12, 1, 9, 0, 0));
                idDaOperadora = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoOperadora, semente.Mundo.IdClienteA1, StatusPropostaCompra.CANCELADA, new DateTime(2026, 12, 1, 9, 30, 0));
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaService servico = new PlataformaVendaService(
                CriarRepositorio(leitura, cenario),
                CriarMapper(),
                cenario.Fabrica.Services.GetRequiredService<ILogService>(),
                new ContextoSemFuncionario(),
                cenario.Fabrica.Services.GetRequiredService<IRelogio>());
            FiltroPlataformaPropostaVO filtro = new FiltroPlataformaPropostaVO { Pagina = 1, TamanhoPagina = 20, Situacao = StatusPropostaCompra.CANCELADA };

            ReturnPlataformaPaginaVO<ReturnPlataformaPropostaLinhaVO> resposta = await servico.ListarPropostasAsync(filtro);

            Assert.Equal(new DateOnly(2026, 11, 2), resposta.De);
            Assert.Equal(new DateOnly(2026, 12, 1), resposta.Ate);
            List<int> ids = resposta.Itens.Select((ReturnPlataformaPropostaLinhaVO linha) => linha.IdPropostaCompra).ToList();
            Assert.Equal(new List<int> { idHoje, idNoPrimeiroDia }, ids);
            Assert.DoesNotContain(idAntesDaJanela, ids);
            Assert.DoesNotContain(idDaOperadora, ids);
        }

        private static IMapper CriarMapper()
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<PlataformaComprasProfile>(), NullLoggerFactory.Instance);

            return configuracao.CreateMapper();
        }

        private static PlataformaVendaRepository CriarRepositorio(AutoViaDbContext db, CenarioPostgres cenario)
        {
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();

            return new PlataformaVendaRepository(db, log);
        }

        private static PlataformaVendaConsulta Consulta(int? idLocadora, StatusDocumentacaoVenda? estagio, FormaPagamentoVenda? forma, DateOnly? de, DateOnly? ate, int deslocamento, int quantidade)
        {
            return new PlataformaVendaConsulta
            {
                IdLocadora = idLocadora,
                Estagio = estagio,
                Forma = forma,
                De = de,
                Ate = ate,
                Deslocamento = deslocamento,
                Quantidade = quantidade
            };
        }

        private static PlataformaPropostaConsulta ConsultaProposta(int? idLocadora, StatusPropostaCompra? situacao, DateOnly? de, DateOnly? ate, int deslocamento, int quantidade)
        {
            return new PlataformaPropostaConsulta
            {
                IdLocadora = idLocadora,
                Situacao = situacao,
                De = de,
                Ate = ate,
                Deslocamento = deslocamento,
                Quantidade = quantidade
            };
        }

        /// <summary>Contexto sem funcionario: o servico so le o id do funcionario para o registro informativo, que aqui nao e conferido.</summary>
        private sealed class ContextoSemFuncionario : IContextoEmpresa
        {
            public int IdEmpresa => 0;

            public int IdFuncionario => 0;

            public int IdCliente => 0;

            public CargoFuncionario? Cargo => null;

            public bool EmpresaOperadora => false;

            public bool PodeVerValores => false;

            public bool EquipeSuporteAutovia => false;

            public bool VisaoPlataforma => false;

            public int? IdLocadoraConsulta => null;

            public void Definir(int idEmpresa, int idFuncionario, CargoFuncionario cargo, bool empresaOperadora, TipoFuncionario tipo = TipoFuncionario.LOCADORA)
            {
            }

            public void DefinirCliente(int idCliente)
            {
            }

            public void DefinirVisaoPlataforma(int? idLocadora)
            {
            }

            public bool PodeLerEmpresa(int idEmpresaDoRegistro)
            {
                return idEmpresaDoRegistro == IdEmpresa;
            }
        }
    }
}
