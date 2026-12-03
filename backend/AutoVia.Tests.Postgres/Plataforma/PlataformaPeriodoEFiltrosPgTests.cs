using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Tests.Postgres.Arcabouco;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Periodo e filtros juntos das consultas da plataforma no PostgreSQL real: reservas em aberto sem datas (sem limite para
    /// ATIVA e CONFIRMADA, e os 30 dias para o resto), periodo todo no futuro com zero linhas nas quatro listas e zero na visao
    /// da plataforma (com o bloco agora igual ao da consulta sem datas), e numa so chamada locadora, situacao (ou estagio, ou
    /// forma) e as duas datas, sempre com registros que falham em exatamente um dos tres filtros.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PlataformaPeriodoEFiltrosPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const int QuantidadeGrande = 100;
        private const int DiasDataAntiga = 400;
        private const int DiasDataRecente = 6;
        private const int DiasDoPeriodoFuturo = 1;
        private const int MesesDoPeriodoFuturo = 1;
        private const int AnoDoPeriodo = 2026;
        private const int MesDoPeriodo = 11;
        private const int MesDeFora = 10;
        private const int DiaDeFora = 1;
        private const int DiaDentroDoPeriodo = 10;
        private const int DiaInicioDoPeriodo = 1;
        private const int DiaFimDoPeriodo = 30;
        private const int HoraDosRegistros = 9;
        private const int DiasDeLocacaoDaSemente = 2;
        private const int QuantidadeMinimaAgora = 1;

        /// <summary>Data de um registro antigo, DiasDataAntiga dias antes do cenario (fora dos 30 dias, dentro da situacao em aberto).</summary>
        private static readonly DateTime DataAntiga = MomentoDoCenario.AddDays(-DiasDataAntiga);

        /// <summary>Data de um registro recente, DiasDataRecente dias antes do cenario (dentro dos 30 dias).</summary>
        private static readonly DateTime DataRecente = MomentoDoCenario.AddDays(-DiasDataRecente);

        /// <summary>Periodo todo no futuro: do dia seguinte ao cenario ate um mes depois desse dia.</summary>
        private static readonly DateOnly InicioPeriodoFuturo = DateOnly.FromDateTime(MomentoDoCenario.AddDays(DiasDoPeriodoFuturo));
        private static readonly DateOnly FimPeriodoFuturo = DateOnly.FromDateTime(MomentoDoCenario.AddDays(DiasDoPeriodoFuturo).AddMonths(MesesDoPeriodoFuturo));

        /// <summary>Sem datas: ATIVA e CONFIRMADA de DiasDataAntiga dias atras entram sem periodo e a resposta sai sem De; CANCELADA e CONCLUIDA ficam nos ultimos 30 dias (so a recente entra).</summary>
        [FatoPostgres]
        public async Task Reserva_SemDatas_EmAbertoSemLimiteEForaDeAbertoNos30Dias()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idAtivaAntiga = 0;
            int idConfirmadaAntiga = 0;
            int idCanceladaAntiga = 0;
            int idCanceladaRecente = 0;
            int idConcluidaAntiga = 0;
            int idConcluidaRecente = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                DateTime antiga = ComHoraDosRegistros(DataAntiga);
                DateTime recente = ComHoraDosRegistros(DataRecente);
                idAtivaAntiga = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, antiga, StatusReserva.ATIVA);
                idConfirmadaAntiga = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA2, semente.IdVeiculoA, antiga, StatusReserva.CONFIRMADA);
                idCanceladaAntiga = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, antiga, StatusReserva.CANCELADA);
                idCanceladaRecente = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA2, semente.IdVeiculoA, recente, StatusReserva.CANCELADA);
                idConcluidaAntiga = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, antiga, StatusReserva.CONCLUIDA);
                idConcluidaRecente = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA2, semente.IdVeiculoA, recente, StatusReserva.CONCLUIDA);
            }

            using IServiceScope escopo = cenario.Fabrica.Services.CreateScope();
            IPlataformaAluguelService servico = escopo.ServiceProvider.GetRequiredService<IPlataformaAluguelService>();

            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> ativas = await servico.ListarReservasAsync(new FiltroPlataformaReservaVO { Situacao = StatusReserva.ATIVA, Pagina = 1, TamanhoPagina = QuantidadeGrande });
            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> confirmadas = await servico.ListarReservasAsync(new FiltroPlataformaReservaVO { Situacao = StatusReserva.CONFIRMADA, Pagina = 1, TamanhoPagina = QuantidadeGrande });
            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> canceladas = await servico.ListarReservasAsync(new FiltroPlataformaReservaVO { Situacao = StatusReserva.CANCELADA, Pagina = 1, TamanhoPagina = QuantidadeGrande });
            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> concluidas = await servico.ListarReservasAsync(new FiltroPlataformaReservaVO { Situacao = StatusReserva.CONCLUIDA, Pagina = 1, TamanhoPagina = QuantidadeGrande });

            Assert.Null(ativas.De);
            Assert.Null(ativas.Ate);
            Assert.Contains(ativas.Itens, (ReturnPlataformaReservaLinhaVO item) => item.IdReserva == idAtivaAntiga);
            Assert.Null(confirmadas.De);
            Assert.Null(confirmadas.Ate);
            Assert.Contains(confirmadas.Itens, (ReturnPlataformaReservaLinhaVO item) => item.IdReserva == idConfirmadaAntiga);
            Assert.NotNull(canceladas.De);
            Assert.NotNull(canceladas.Ate);
            Assert.Contains(canceladas.Itens, (ReturnPlataformaReservaLinhaVO item) => item.IdReserva == idCanceladaRecente);
            Assert.DoesNotContain(canceladas.Itens, (ReturnPlataformaReservaLinhaVO item) => item.IdReserva == idCanceladaAntiga);
            Assert.NotNull(concluidas.De);
            Assert.NotNull(concluidas.Ate);
            Assert.Contains(concluidas.Itens, (ReturnPlataformaReservaLinhaVO item) => item.IdReserva == idConcluidaRecente);
            Assert.DoesNotContain(concluidas.Itens, (ReturnPlataformaReservaLinhaVO item) => item.IdReserva == idConcluidaAntiga);
        }

        /// <summary>Periodo todo no futuro: as quatro listas devolvem zero linhas e total zero, e a resposta informa o periodo pedido.</summary>
        [FatoPostgres]
        public async Task PeriodoFuturo_QuatroListasDevolvemZeroEInformamOPeriodo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await SemearTodasAsSituacoesAsync(cenario, semente);

            using IServiceScope escopo = cenario.Fabrica.Services.CreateScope();
            IPlataformaAluguelService servicoAluguel = escopo.ServiceProvider.GetRequiredService<IPlataformaAluguelService>();
            IPlataformaVendaService servicoVenda = escopo.ServiceProvider.GetRequiredService<IPlataformaVendaService>();

            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> reservas = await servicoAluguel.ListarReservasAsync(new FiltroPlataformaReservaVO { De = InicioPeriodoFuturo, Ate = FimPeriodoFuturo, Pagina = 1, TamanhoPagina = QuantidadeGrande });
            ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO> locacoes = await servicoAluguel.ListarLocacoesAsync(new FiltroPlataformaLocacaoVO { De = InicioPeriodoFuturo, Ate = FimPeriodoFuturo, Pagina = 1, TamanhoPagina = QuantidadeGrande });
            ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO> vendas = await servicoVenda.ListarVendasAsync(new FiltroPlataformaVendaVO { De = InicioPeriodoFuturo, Ate = FimPeriodoFuturo, Pagina = 1, TamanhoPagina = QuantidadeGrande });
            ReturnPlataformaPaginaVO<ReturnPlataformaPropostaLinhaVO> propostas = await servicoVenda.ListarPropostasAsync(new FiltroPlataformaPropostaVO { De = InicioPeriodoFuturo, Ate = FimPeriodoFuturo, Pagina = 1, TamanhoPagina = QuantidadeGrande });

            Assert.Equal(0, reservas.Total);
            Assert.Empty(reservas.Itens);
            Assert.Equal(InicioPeriodoFuturo, reservas.De);
            Assert.Equal(FimPeriodoFuturo, reservas.Ate);
            Assert.Equal(0, locacoes.Total);
            Assert.Empty(locacoes.Itens);
            Assert.Equal(InicioPeriodoFuturo, locacoes.De);
            Assert.Equal(FimPeriodoFuturo, locacoes.Ate);
            Assert.Equal(0, vendas.Total);
            Assert.Empty(vendas.Itens);
            Assert.Equal(InicioPeriodoFuturo, vendas.De);
            Assert.Equal(FimPeriodoFuturo, vendas.Ate);
            Assert.Equal(0, propostas.Total);
            Assert.Empty(propostas.Itens);
            Assert.Equal(InicioPeriodoFuturo, propostas.De);
            Assert.Equal(FimPeriodoFuturo, propostas.Ate);

            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> reservasSemDatas = await servicoAluguel.ListarReservasAsync(new FiltroPlataformaReservaVO { Pagina = 1, TamanhoPagina = QuantidadeGrande });
            ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO> locacoesSemDatas = await servicoAluguel.ListarLocacoesAsync(new FiltroPlataformaLocacaoVO { Pagina = 1, TamanhoPagina = QuantidadeGrande });
            ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO> vendasSemDatas = await servicoVenda.ListarVendasAsync(new FiltroPlataformaVendaVO { Pagina = 1, TamanhoPagina = QuantidadeGrande });
            ReturnPlataformaPaginaVO<ReturnPlataformaPropostaLinhaVO> propostasSemDatas = await servicoVenda.ListarPropostasAsync(new FiltroPlataformaPropostaVO { Pagina = 1, TamanhoPagina = QuantidadeGrande });

            Assert.True(reservasSemDatas.Total > 0);
            Assert.True(locacoesSemDatas.Total > 0);
            Assert.True(vendasSemDatas.Total > 0);
            Assert.True(propostasSemDatas.Total > 0);
        }

        /// <summary>
        /// Visao da plataforma com periodo todo no futuro: zero em cada contagem do periodo, o bloco agora igual campo a campo ao da
        /// consulta sem datas, e a semente aparece na consulta sem datas (cada area do periodo maior que zero). No bloco agora da
        /// consulta sem datas, cada campo com quantidade e maior que zero (veiculos: so DISPONIVEL, a unica situacao da semente).
        /// </summary>
        [FatoPostgres]
        public async Task VisaoDoPeriodoFuturo_ZeroNoPeriodoEAgoraIgualAoSemDatas()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await SemearTodasAsSituacoesAsync(cenario, semente);

            using IServiceScope escopo = cenario.Fabrica.Services.CreateScope();
            IPlataformaVisaoGeralService servico = escopo.ServiceProvider.GetRequiredService<IPlataformaVisaoGeralService>();

            ReturnPlataformaVisaoGeralVO semDatas = await servico.ConsultarAsync(new FiltroPlataformaVisaoGeralVO());
            ReturnPlataformaVisaoGeralVO futuro = await servico.ConsultarAsync(new FiltroPlataformaVisaoGeralVO { De = InicioPeriodoFuturo, Ate = FimPeriodoFuturo });

            Assert.True(semDatas.NoPeriodo.ReservasTotal > 0);
            Assert.True(semDatas.NoPeriodo.Locacoes.Total > 0);
            Assert.True(semDatas.NoPeriodo.VendasTotal > 0);
            Assert.True(semDatas.NoPeriodo.PropostasTotal > 0);

            Assert.Equal(InicioPeriodoFuturo, futuro.De);
            Assert.Equal(FimPeriodoFuturo, futuro.Ate);

            Assert.All(futuro.NoPeriodo.Reservas, (ReturnPlataformaContagemVO<StatusReserva> contagem) => Assert.Equal(0, contagem.Quantidade));
            Assert.Equal(0, futuro.NoPeriodo.ReservasTotal);
            Assert.Equal(0, futuro.NoPeriodo.Locacoes.Total);
            Assert.Equal(0, futuro.NoPeriodo.Locacoes.EmAndamento);
            Assert.Equal(0, futuro.NoPeriodo.Locacoes.DasQuaisAtrasadas);
            Assert.Equal(0, futuro.NoPeriodo.Locacoes.Finalizadas);
            Assert.Equal(0, futuro.NoPeriodo.Locacoes.Canceladas);
            Assert.All(futuro.NoPeriodo.Vendas, (ReturnPlataformaContagemVO<StatusDocumentacaoVenda> contagem) => Assert.Equal(0, contagem.Quantidade));
            Assert.Equal(0, futuro.NoPeriodo.VendasTotal);
            Assert.All(futuro.NoPeriodo.Propostas, (ReturnPlataformaContagemVO<StatusPropostaCompra> contagem) => Assert.Equal(0, contagem.Quantidade));
            Assert.Equal(0, futuro.NoPeriodo.PropostasTotal);

            ReturnPlataformaVisaoAgoraVO agoraSemDatas = semDatas.Agora;
            ReturnPlataformaVisaoAgoraVO agoraFuturo = futuro.Agora;

            Assert.InRange(agoraSemDatas.LocadorasAtivas, QuantidadeMinimaAgora, int.MaxValue);
            Assert.InRange(agoraSemDatas.LocadorasDesativadas, QuantidadeMinimaAgora, int.MaxValue);
            Assert.InRange(agoraSemDatas.ReservasEmAndamento, QuantidadeMinimaAgora, int.MaxValue);
            Assert.InRange(agoraSemDatas.ReservasAtivas, QuantidadeMinimaAgora, int.MaxValue);
            Assert.InRange(agoraSemDatas.ReservasConfirmadas, QuantidadeMinimaAgora, int.MaxValue);
            Assert.InRange(agoraSemDatas.LocacoesEmAndamento, QuantidadeMinimaAgora, int.MaxValue);
            Assert.InRange(agoraSemDatas.LocacoesAtrasadas, QuantidadeMinimaAgora, int.MaxValue);
            Assert.InRange(agoraSemDatas.PropostasAguardando, QuantidadeMinimaAgora, int.MaxValue);
            int somaVeiculosSemDatas = agoraSemDatas.Veiculos.Sum((ReturnPlataformaContagemVO<StatusVeiculo> contagem) => contagem.Quantidade);
            Assert.InRange(somaVeiculosSemDatas, QuantidadeMinimaAgora, int.MaxValue);
            ReturnPlataformaContagemVO<StatusVeiculo> veiculosDisponiveis = agoraSemDatas.Veiculos.Single((ReturnPlataformaContagemVO<StatusVeiculo> contagem) => contagem.Situacao == StatusVeiculo.DISPONIVEL);
            Assert.InRange(veiculosDisponiveis.Quantidade, QuantidadeMinimaAgora, int.MaxValue);
            Assert.Equal(agoraSemDatas.LocadorasAtivas, agoraFuturo.LocadorasAtivas);
            Assert.Equal(agoraSemDatas.LocadorasDesativadas, agoraFuturo.LocadorasDesativadas);
            Assert.Equal(agoraSemDatas.Veiculos.Select((ReturnPlataformaContagemVO<StatusVeiculo> contagem) => new KeyValuePair<StatusVeiculo, int>(contagem.Situacao, contagem.Quantidade)).ToList(), agoraFuturo.Veiculos.Select((ReturnPlataformaContagemVO<StatusVeiculo> contagem) => new KeyValuePair<StatusVeiculo, int>(contagem.Situacao, contagem.Quantidade)).ToList());
            Assert.Equal(agoraSemDatas.ReservasEmAndamento, agoraFuturo.ReservasEmAndamento);
            Assert.Equal(agoraSemDatas.ReservasAtivas, agoraFuturo.ReservasAtivas);
            Assert.Equal(agoraSemDatas.ReservasConfirmadas, agoraFuturo.ReservasConfirmadas);
            Assert.Equal(agoraSemDatas.LocacoesEmAndamento, agoraFuturo.LocacoesEmAndamento);
            Assert.Equal(agoraSemDatas.LocacoesAtrasadas, agoraFuturo.LocacoesAtrasadas);
            Assert.Equal(agoraSemDatas.PropostasAguardando, agoraFuturo.PropostasAguardando);
        }

        /// <summary>Reservas: locadora + situacao + as duas datas numa chamada so. Cada registro que falta um filtro fica de fora.</summary>
        [FatoPostgres]
        public async Task Reservas_TresFiltrosJuntos_SoOsQueBatemNosTres()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idAlvo = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                DateTime dentro = DataComHora(AnoDoPeriodo, MesDoPeriodo, DiaDentroDoPeriodo);
                DateTime fora = DataComHora(AnoDoPeriodo, MesDeFora, DiaDeFora);
                idAlvo = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, dentro, StatusReserva.ATIVA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteB1, semente.IdVeiculoB, dentro, StatusReserva.ATIVA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA2, semente.IdVeiculoA, dentro, StatusReserva.CANCELADA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA2, semente.IdVeiculoA, fora, StatusReserva.ATIVA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorioAluguel(leitura, cenario);
            PlataformaReservaConsulta consulta = new PlataformaReservaConsulta
            {
                IdLocadora = semente.Mundo.IdLocadoraA,
                Situacao = StatusReserva.ATIVA,
                De = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaInicioDoPeriodo),
                Ate = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaFimDoPeriodo),
                Deslocamento = 0,
                Quantidade = QuantidadeGrande
            };

            List<int> ids = (await repositorio.ListarReservasAsync(consulta)).Select((PlataformaReservaLinha linha) => linha.IdReserva).ToList();

            Assert.Equal(new List<int> { idAlvo }, ids);
            Assert.Equal(1, await repositorio.ContarReservasAsync(consulta));
        }

        /// <summary>Locacoes: locadora + situacao + as duas datas numa chamada so.</summary>
        [FatoPostgres]
        public async Task Locacoes_TresFiltrosJuntos_SoOsQueBatemNosTres()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idAlvo = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                DateTime dentro = DataComHora(AnoDoPeriodo, MesDoPeriodo, DiaDentroDoPeriodo);
                DateTime fora = DataComHora(AnoDoPeriodo, MesDeFora, DiaDeFora);
                idAlvo = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, dentro, dentro.AddDays(DiasDeLocacaoDaSemente), StatusLocacao.FINALIZADA);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoB, semente.Mundo.IdClienteB1, semente.Mundo.IdAtendenteA, dentro, dentro.AddDays(DiasDeLocacaoDaSemente), StatusLocacao.FINALIZADA);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdAtendenteA, dentro, dentro.AddDays(DiasDeLocacaoDaSemente), StatusLocacao.EM_ANDAMENTO);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdAtendenteA, fora, fora.AddDays(DiasDeLocacaoDaSemente), StatusLocacao.FINALIZADA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorioAluguel(leitura, cenario);
            PlataformaLocacaoConsulta consulta = new PlataformaLocacaoConsulta
            {
                IdLocadora = semente.Mundo.IdLocadoraA,
                Situacao = StatusLocacao.FINALIZADA,
                De = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaInicioDoPeriodo),
                Ate = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaFimDoPeriodo),
                Deslocamento = 0,
                Quantidade = QuantidadeGrande,
                Agora = MomentoDoCenario
            };

            List<int> ids = (await repositorio.ListarLocacoesAsync(consulta)).Select((PlataformaLocacaoLinha linha) => linha.IdLocacao).ToList();

            Assert.Equal(new List<int> { idAlvo }, ids);
            Assert.Equal(1, await repositorio.ContarLocacoesAsync(consulta));
        }

        /// <summary>Vendas: locadora + estagio da documentacao + as duas datas numa chamada so.</summary>
        [FatoPostgres]
        public async Task Vendas_TresFiltrosJuntos_SoAsQueBatemNosTres()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idAlvo = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                DateOnly dentro = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaDentroDoPeriodo);
                DateOnly fora = new DateOnly(AnoDoPeriodo, MesDeFora, DiaDeFora);
                idAlvo = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, dentro, StatusDocumentacaoVenda.CONCLUIDA, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoB, semente.Mundo.IdClienteB1, semente.Mundo.IdVendedorB, dentro, StatusDocumentacaoVenda.CONCLUIDA, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdVendedorA, dentro, StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdVendedorA, fora, StatusDocumentacaoVenda.CONCLUIDA, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorioVenda(leitura, cenario);
            PlataformaVendaConsulta consulta = new PlataformaVendaConsulta
            {
                IdLocadora = semente.Mundo.IdLocadoraA,
                Estagio = StatusDocumentacaoVenda.CONCLUIDA,
                De = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaInicioDoPeriodo),
                Ate = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaFimDoPeriodo),
                Deslocamento = 0,
                Quantidade = QuantidadeGrande
            };

            List<int> ids = (await repositorio.ListarVendasAsync(consulta)).Select((PlataformaVendaLinha linha) => linha.IdVenda).ToList();

            Assert.Equal(new List<int> { idAlvo }, ids);
            Assert.Equal(1, await repositorio.ContarVendasAsync(consulta));
        }

        /// <summary>Vendas: locadora + forma de pagamento + as duas datas numa chamada so. Cada registro que falta um filtro fica de fora.</summary>
        [FatoPostgres]
        public async Task Vendas_ComFormaETresFiltros_SoAsQueBatemNosTres()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idAlvo = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                DateOnly dentro = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaDentroDoPeriodo);
                DateOnly fora = new DateOnly(AnoDoPeriodo, MesDeFora, DiaDeFora);
                idAlvo = await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, dentro, StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoB, semente.Mundo.IdClienteB1, semente.Mundo.IdVendedorB, dentro, StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdVendedorA, dentro, StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
                await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdVendedorA, fora, StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorioVenda(leitura, cenario);
            PlataformaVendaConsulta consulta = new PlataformaVendaConsulta
            {
                IdLocadora = semente.Mundo.IdLocadoraA,
                Forma = FormaPagamentoVenda.A_VISTA,
                De = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaInicioDoPeriodo),
                Ate = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaFimDoPeriodo),
                Deslocamento = 0,
                Quantidade = QuantidadeGrande
            };

            List<int> ids = (await repositorio.ListarVendasAsync(consulta)).Select((PlataformaVendaLinha linha) => linha.IdVenda).ToList();

            Assert.Equal(new List<int> { idAlvo }, ids);
            Assert.Equal(1, await repositorio.ContarVendasAsync(consulta));
        }

        /// <summary>Propostas: locadora + situacao + as duas datas (criacao) numa chamada so.</summary>
        [FatoPostgres]
        public async Task Propostas_TresFiltrosJuntos_SoAsQueBatemNosTres()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioVendaPlataforma semente = await CenarioVendaPlataformaSemente.CriarAsync(cenario);
            int idAlvo = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                DateTime dentro = DataComHora(AnoDoPeriodo, MesDoPeriodo, DiaDentroDoPeriodo);
                DateTime fora = DataComHora(AnoDoPeriodo, MesDeFora, DiaDeFora);
                idAlvo = await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ACEITA, dentro);
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoB, semente.Mundo.IdClienteB1, StatusPropostaCompra.ACEITA, dentro);
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, StatusPropostaCompra.ENVIADA, dentro);
                await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, StatusPropostaCompra.ACEITA, fora);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaVendaRepository repositorio = CriarRepositorioVenda(leitura, cenario);
            PlataformaPropostaConsulta consulta = new PlataformaPropostaConsulta
            {
                IdLocadora = semente.Mundo.IdLocadoraA,
                Situacao = StatusPropostaCompra.ACEITA,
                De = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaInicioDoPeriodo),
                Ate = new DateOnly(AnoDoPeriodo, MesDoPeriodo, DiaFimDoPeriodo),
                Deslocamento = 0,
                Quantidade = QuantidadeGrande
            };

            List<int> ids = (await repositorio.ListarPropostasAsync(consulta)).Select((PlataformaPropostaLinha linha) => linha.IdPropostaCompra).ToList();

            Assert.Equal(new List<int> { idAlvo }, ids);
            Assert.Equal(1, await repositorio.ContarPropostasAsync(consulta));
        }

        /// <summary>Semente comum dos testes de periodo futuro: reservas, locacoes, vendas e propostas em todas as situacoes, com datas recentes (no passado em relacao ao periodo futuro).</summary>
        private static async Task SemearTodasAsSituacoesAsync(CenarioPostgres cenario, CenarioAluguelPlataforma semente)
        {
            DateTime dataRecente = ComHoraDosRegistros(DataRecente);
            DateOnly dataRecenteSoData = DateOnly.FromDateTime(DataRecente);
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, dataRecente, StatusReserva.ATIVA);
            await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA2, semente.IdVeiculoA, dataRecente, StatusReserva.CONFIRMADA);
            await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, dataRecente, StatusReserva.CANCELADA);
            await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA2, semente.IdVeiculoA, dataRecente, StatusReserva.CONCLUIDA);
            await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, dataRecente, dataRecente.AddDays(DiasDeLocacaoDaSemente), StatusLocacao.EM_ANDAMENTO);
            await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdAtendenteA, dataRecente, dataRecente.AddDays(DiasDeLocacaoDaSemente), StatusLocacao.FINALIZADA);
            await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, dataRecente, dataRecente.AddDays(DiasDeLocacaoDaSemente), StatusLocacao.CANCELADA);
            await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdVendedorA, dataRecenteSoData, StatusDocumentacaoVenda.PENDENTE, FormaPagamentoVenda.A_VISTA, MomentoDoCenario);
            await CenarioVendaPlataformaSemente.VendaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdVendedorA, dataRecenteSoData, StatusDocumentacaoVenda.CONCLUIDA, FormaPagamentoVenda.FINANCIAMENTO, MomentoDoCenario);
            await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, StatusPropostaCompra.ENVIADA, dataRecente);
            await CenarioVendaPlataformaSemente.PropostaAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, StatusPropostaCompra.ACEITA, dataRecente);
        }

        /// <summary>Repositorio de alugueis sobre o contexto de leitura do cenario.</summary>
        private static PlataformaAluguelRepository CriarRepositorioAluguel(AutoViaDbContext db, CenarioPostgres cenario)
        {
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();

            return new PlataformaAluguelRepository(db, log);
        }

        /// <summary>Repositorio de vendas e propostas sobre o contexto de leitura do cenario.</summary>
        private static PlataformaVendaRepository CriarRepositorioVenda(AutoViaDbContext db, CenarioPostgres cenario)
        {
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();

            return new PlataformaVendaRepository(db, log);
        }

        /// <summary>Data e hora dos registros do teste (hora fixa dos registros).</summary>
        private static DateTime ComHoraDosRegistros(DateTime dia)
        {
            return new DateTime(dia.Year, dia.Month, dia.Day, HoraDosRegistros, 0, 0);
        }

        /// <summary>Registro em um dia informado, na hora fixa dos registros.</summary>
        private static DateTime DataComHora(int ano, int mes, int dia)
        {
            return ComHoraDosRegistros(new DateTime(ano, mes, dia));
        }
    }
}
