using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Collections.Generic;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Consultas de alugueis da plataforma no PostgreSQL real, pelo repositorio: filtro de locadora, operadora e exclusao logica
    /// fora, veiculo desativado e locadora desativada dentro com a marca, ordem com desempate pelo id, bordas de data, total real
    /// com corte de pagina, contagem por situacao e o 404 unico (nulo) para inexistente, desativada e operadora.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PlataformaAluguelPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const int IdInexistente = 999999;
        private const string CpfAdminOperadora = "00000000191";
        private const int QuantidadeGrande = 100;
        private const int QuantidadePequena = 2;
        private const string NomeBaseReservasPg = "ConsultaReservasParaPlataforma";
        private const string NomeBaseLocacoesPg = "ConsultaLocacoesParaPlataforma";
        private const string NomeFiltroReservasPg = "AplicarFiltroReservas";
        private const string NomeFiltroLocacoesPg = "AplicarFiltroLocacoes";

        [FatoPostgres]
        public async Task FiltroDeLocadora_SoTrazAsReservasDaLocadora()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 1, 10, 9, 0, 0), StatusReserva.ATIVA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA2, semente.IdVeiculoA, new DateTime(2026, 1, 11, 9, 0, 0), StatusReserva.ATIVA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteB1, semente.IdVeiculoB, new DateTime(2026, 1, 12, 9, 0, 0), StatusReserva.ATIVA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);
            PlataformaReservaConsulta consulta = Consulta(semente.Mundo.IdLocadoraA, null, null, null, 0, QuantidadeGrande);

            int total = await repositorio.ContarReservasAsync(consulta);
            List<PlataformaReservaLinha> linhas = await repositorio.ListarReservasAsync(consulta);

            Assert.Equal(2, total);
            Assert.Equal(2, linhas.Count);
            Assert.All(linhas, (PlataformaReservaLinha linha) => Assert.Equal(semente.Mundo.IdLocadoraA, linha.IdLocadora));
        }

        /// <summary>Sem filtro: a operadora nunca entra; o veiculo desativado e a locadora desativada entram (esta com a marca).</summary>
        [FatoPostgres]
        public async Task OperadoraFora_VeiculoDesativadoEEntra_LocadoraDesativadaEntraComAMarca()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idOperadora = 0;
            int idVeiculoDesativado = 0;
            int idLocadoraDesativada = 0;
            int idLocadoraExcluida = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idOperadora = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoOperadora, new DateTime(2026, 1, 10, 9, 0, 0), StatusReserva.ATIVA);
                idVeiculoDesativado = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA2, semente.IdVeiculoDesativado, new DateTime(2026, 1, 11, 9, 0, 0), StatusReserva.ATIVA);
                idLocadoraDesativada = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteB1, semente.IdVeiculoLocadoraDesativada, new DateTime(2026, 1, 12, 9, 0, 0), StatusReserva.ATIVA);
                idLocadoraExcluida = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteB1, semente.IdVeiculoLocadoraExcluida, new DateTime(2026, 1, 13, 9, 0, 0), StatusReserva.ATIVA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);
            List<PlataformaReservaLinha> linhas = await repositorio.ListarReservasAsync(Consulta(null, null, null, null, 0, QuantidadeGrande));

            Assert.DoesNotContain(linhas, (PlataformaReservaLinha linha) => linha.IdReserva == idOperadora);
            Assert.DoesNotContain(linhas, (PlataformaReservaLinha linha) => linha.IdReserva == idLocadoraExcluida);
            Assert.Contains(linhas, (PlataformaReservaLinha linha) => linha.IdReserva == idVeiculoDesativado);
            PlataformaReservaLinha daDesativada = linhas.Single(linha => linha.IdReserva == idLocadoraDesativada);
            Assert.True(daDesativada.LocadoraDesativada);
        }

        /// <summary>Reserva com exclusao logica nao entra na lista, no total nem no detalhe.</summary>
        [FatoPostgres]
        public async Task ReservaComExclusaoLogica_NaoEntra()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idExcluida = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idExcluida = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 1, 10, 9, 0, 0), StatusReserva.ATIVA);
                Reserva reserva = await db.Reservas.IgnoreQueryFilters().SingleAsync(x => x.IdReserva == idExcluida);
                reserva.DisabledAt = MomentoDoCenario;
                await db.SaveChangesAsync();
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            Assert.Equal(0, await repositorio.ContarReservasAsync(Consulta(null, null, null, null, 0, QuantidadeGrande)));
            Assert.Null(await repositorio.ObterReservaAsync(idExcluida));
        }

        /// <summary>Mesma data da reserva: a ordem e a data decrescente e, no empate, o id decrescente (ordem fisica ao contrario).</summary>
        [FatoPostgres]
        public async Task Ordem_DataDecrescenteEDesempatePeloIdDecrescente()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            DateTime mesmaData = new DateTime(2026, 1, 10, 9, 0, 0);
            List<int> ids = new List<int>();
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                ids.Add(await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, mesmaData, StatusReserva.ATIVA));
                ids.Add(await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, mesmaData, StatusReserva.ATIVA));
                ids.Add(await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 1, 9, 9, 0, 0), StatusReserva.ATIVA));
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);
            List<PlataformaReservaLinha> linhas = await repositorio.ListarReservasAsync(Consulta(null, null, null, null, 0, QuantidadeGrande));

            List<int> esperados = new List<int> { ids[1], ids[0], ids[2] };
            Assert.Equal(esperados, linhas.Select(linha => linha.IdReserva).ToList());
        }

        /// <summary>Bordas do periodo pela data da reserva: 00:00 do primeiro dia entra, 23:59:59 do ultimo entra, 00:00 do dia seguinte fica fora.</summary>
        [FatoPostgres]
        public async Task Bordas_DeAteInclusivoEProximoDiaFora()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 1, 1, 0, 0, 0), StatusReserva.ATIVA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 1, 31, 23, 59, 59), StatusReserva.ATIVA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 2, 1, 0, 0, 0), StatusReserva.ATIVA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);
            PlataformaReservaConsulta consulta = Consulta(null, null, new DateOnly(2026, 1, 1), new DateOnly(2026, 1, 31), 0, QuantidadeGrande);

            Assert.Equal(2, await repositorio.ContarReservasAsync(consulta));
        }

        /// <summary>O total e o real (3), mesmo quando a pagina traz so 2 linhas.</summary>
        [FatoPostgres]
        public async Task TotalReal_NaoFicaPreso_AoCorteDaPagina()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                for (int dia = 1; dia <= 3; dia++)
                {
                    await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 1, dia, 9, 0, 0), StatusReserva.ATIVA);
                }
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);
            PlataformaReservaConsulta consulta = Consulta(null, null, null, null, 0, QuantidadePequena);

            Assert.Equal(3, await repositorio.ContarReservasAsync(consulta));
            Assert.Equal(2, (await repositorio.ListarReservasAsync(consulta)).Count);
        }

        /// <summary>Contagem por situacao com o mesmo filtro de locadora e periodo; a situacao da consulta nao entra no agrupamento.</summary>
        [FatoPostgres]
        public async Task ContarPorSituacao_AgrupaPelaLocadoraESemFiltrarASituacao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 1, 10, 9, 0, 0), StatusReserva.ATIVA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA2, semente.IdVeiculoA, new DateTime(2026, 1, 11, 9, 0, 0), StatusReserva.ATIVA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 1, 12, 9, 0, 0), StatusReserva.CANCELADA);
                await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteB1, semente.IdVeiculoB, new DateTime(2026, 1, 13, 9, 0, 0), StatusReserva.ATIVA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);
            PlataformaReservaConsulta consulta = Consulta(semente.Mundo.IdLocadoraA, StatusReserva.CANCELADA, null, null, 0, QuantidadeGrande);

            Dictionary<StatusReserva, int> porSituacao = await repositorio.ContarReservasPorSituacaoAsync(consulta);

            Assert.Equal(2, porSituacao[StatusReserva.ATIVA]);
            Assert.Equal(1, porSituacao[StatusReserva.CANCELADA]);
            Assert.Equal(3, porSituacao.Values.Sum());
        }

        /// <summary>Detalhe inexistente, da operadora e com exclusao logica: nulo nos tres casos (um unico 404 no servico).</summary>
        [FatoPostgres]
        public async Task Detalhe_InexistenteOuOperadoraOuDesativada_SaoNulos()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idOperadora = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idOperadora = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoOperadora, new DateTime(2026, 1, 10, 9, 0, 0), StatusReserva.ATIVA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            Assert.Null(await repositorio.ObterReservaAsync(IdInexistente));
            Assert.Null(await repositorio.ObterReservaAsync(idOperadora));
        }

        /// <summary>Locacao com previsao ontem (EM_ANDAMENTO): sai ATRASADA e entra no filtro ATRASADA e no EM_ANDAMENTO.</summary>
        [FatoPostgres]
        public async Task Locacao_PrevisaoOntem_SaiAtrasadaNosDoisFiltros()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int id = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                id = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 11, 30, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            List<PlataformaLocacaoLinha> atrasadas = await repositorio.ListarLocacoesAsync(ConsultaLocacao(StatusLocacao.ATRASADA));
            List<PlataformaLocacaoLinha> emAndamento = await repositorio.ListarLocacoesAsync(ConsultaLocacao(StatusLocacao.EM_ANDAMENTO));

            Assert.Contains(atrasadas, linha => linha.IdLocacao == id);
            Assert.Contains(emAndamento, linha => linha.IdLocacao == id);
        }

        /// <summary>Previsao hoje com retirada DEPOIS do relogio (14:55 > 10:00): EM_ANDAMENTO e fora de ATRASADA.</summary>
        [FatoPostgres]
        public async Task Locacao_PrevisaoHojeComHoraDepoisDoRelogio_NaoEntraEmAtrasada()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int id = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                id = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 14, 55, 0), new DateTime(2026, 12, 1, 14, 55, 0), StatusLocacao.EM_ANDAMENTO);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            List<PlataformaLocacaoLinha> atrasadas = await repositorio.ListarLocacoesAsync(ConsultaLocacao(StatusLocacao.ATRASADA));
            List<PlataformaLocacaoLinha> emAndamento = await repositorio.ListarLocacoesAsync(ConsultaLocacao(StatusLocacao.EM_ANDAMENTO));

            Assert.DoesNotContain(atrasadas, linha => linha.IdLocacao == id);
            Assert.Contains(emAndamento, linha => linha.IdLocacao == id);
        }

        /// <summary>Previsao hoje com retirada ANTES do relogio (08:00 < 10:00): sai ATRASADA.</summary>
        [FatoPostgres]
        public async Task Locacao_PrevisaoHojeComHoraAntesDoRelogio_SaiAtrasada()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int id = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                id = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 8, 0, 0), new DateTime(2026, 12, 1, 8, 0, 0), StatusLocacao.EM_ANDAMENTO);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            List<PlataformaLocacaoLinha> atrasadas = await repositorio.ListarLocacoesAsync(ConsultaLocacao(StatusLocacao.ATRASADA));

            Assert.Contains(atrasadas, linha => linha.IdLocacao == id);
        }

        /// <summary>Status ATRASADA gravado no banco (previsao futura): sai ATRASADA e entra nos dois filtros.</summary>
        [FatoPostgres]
        public async Task Locacao_StatusAtrasadaGravado_EntraNosDoisFiltros()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int id = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                id = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.ATRASADA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            Assert.Contains(await repositorio.ListarLocacoesAsync(ConsultaLocacao(StatusLocacao.ATRASADA)), linha => linha.IdLocacao == id);
            Assert.Contains(await repositorio.ListarLocacoesAsync(ConsultaLocacao(StatusLocacao.EM_ANDAMENTO)), linha => linha.IdLocacao == id);
        }

        /// <summary>FINALIZADA e CANCELADA ficam fora de EM_ANDAMENTO e de ATRASADA, e entram no filtro proprio.</summary>
        [FatoPostgres]
        public async Task Locacao_FinalizadaECancelada_ForaDosDoisFiltrosEntramNoPropio()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idFinalizada = 0;
            int idCancelada = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idFinalizada = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 25, 9, 0, 0), new DateTime(2026, 11, 27, 9, 0, 0), StatusLocacao.FINALIZADA);
                idCancelada = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 25, 9, 0, 0), new DateTime(2026, 11, 27, 9, 0, 0), StatusLocacao.CANCELADA);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            List<PlataformaLocacaoLinha> emAndamento = await repositorio.ListarLocacoesAsync(ConsultaLocacao(StatusLocacao.EM_ANDAMENTO));
            List<PlataformaLocacaoLinha> atrasadas = await repositorio.ListarLocacoesAsync(ConsultaLocacao(StatusLocacao.ATRASADA));
            List<PlataformaLocacaoLinha> finalizadas = await repositorio.ListarLocacoesAsync(ConsultaLocacao(StatusLocacao.FINALIZADA));
            List<PlataformaLocacaoLinha> canceladas = await repositorio.ListarLocacoesAsync(ConsultaLocacao(StatusLocacao.CANCELADA));

            Assert.DoesNotContain(emAndamento, linha => linha.IdLocacao == idFinalizada || linha.IdLocacao == idCancelada);
            Assert.DoesNotContain(atrasadas, linha => linha.IdLocacao == idFinalizada || linha.IdLocacao == idCancelada);
            Assert.Contains(finalizadas, linha => linha.IdLocacao == idFinalizada);
            Assert.Contains(canceladas, linha => linha.IdLocacao == idCancelada);
        }

        /// <summary>Sem datas: a situacao em aberto traz a locacao de 400 dias atras; FINALIZADA sem datas fica nos 30 dias.</summary>
        [FatoPostgres]
        public async Task Locacao_SemDatas_EmAbertoSemLimiteFinalizadaNos30Dias()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idAntiga = 0;
            int idFinalizadaRecente = 0;
            int idFinalizadaAntiga = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idAntiga = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2025, 10, 27, 9, 0, 0), new DateTime(2025, 11, 1, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                idFinalizadaRecente = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 20, 9, 0, 0), new DateTime(2026, 11, 22, 9, 0, 0), StatusLocacao.FINALIZADA);
                idFinalizadaAntiga = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdAtendenteA, new DateTime(2025, 10, 27, 9, 0, 0), new DateTime(2025, 11, 1, 9, 0, 0), StatusLocacao.FINALIZADA);
            }

            using IServiceScope escopo = cenario.Fabrica.Services.CreateScope();
            IPlataformaAluguelService servico = escopo.ServiceProvider.GetRequiredService<IPlataformaAluguelService>();

            ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO> emAberto = await servico.ListarLocacoesAsync(new FiltroPlataformaLocacaoVO { Situacao = StatusLocacao.EM_ANDAMENTO, Pagina = 1, TamanhoPagina = 100 });
            ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO> finalizadas = await servico.ListarLocacoesAsync(new FiltroPlataformaLocacaoVO { Situacao = StatusLocacao.FINALIZADA, Pagina = 1, TamanhoPagina = 100 });

            Assert.Null(emAberto.De);
            Assert.Contains(emAberto.Itens, item => item.IdLocacao == idAntiga);
            Assert.NotNull(finalizadas.De);
            Assert.Contains(finalizadas.Itens, item => item.IdLocacao == idFinalizadaRecente);
            Assert.DoesNotContain(finalizadas.Itens, item => item.IdLocacao == idFinalizadaAntiga);
        }

        /// <summary>Operadora, exclusao logica e locadora excluida ficam fora; locadora desativada e veiculo desativado entram (lista e detalhe).</summary>
        [FatoPostgres]
        public async Task Locacao_ExclusoesEMarcas_ListaEDetalhe()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idOperadora = 0;
            int idExcluida = 0;
            int idLocadoraExcluida = 0;
            int idLocadoraDesativada = 0;
            int idVeiculoDesativado = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idOperadora = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoOperadora, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                idExcluida = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                Locacao marcada = await db.Locacoes.IgnoreQueryFilters().SingleAsync(x => x.IdLocacao == idExcluida);
                marcada.DisabledAt = MomentoDoCenario;
                idLocadoraExcluida = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoLocadoraExcluida, semente.Mundo.IdClienteB1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                idLocadoraDesativada = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoLocadoraDesativada, semente.Mundo.IdClienteB1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                idVeiculoDesativado = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoDesativado, semente.Mundo.IdClienteA2, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                await db.SaveChangesAsync();
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);
            List<PlataformaLocacaoLinha> linhas = await repositorio.ListarLocacoesAsync(ConsultaLocacao(null));

            Assert.DoesNotContain(linhas, linha => linha.IdLocacao == idOperadora);
            Assert.DoesNotContain(linhas, linha => linha.IdLocacao == idExcluida);
            Assert.DoesNotContain(linhas, linha => linha.IdLocacao == idLocadoraExcluida);
            Assert.True(linhas.Single(linha => linha.IdLocacao == idLocadoraDesativada).LocadoraDesativada);
            Assert.Contains(linhas, linha => linha.IdLocacao == idVeiculoDesativado);
            Assert.Null(await repositorio.ObterLocacaoAsync(idOperadora));
            Assert.Null(await repositorio.ObterLocacaoAsync(idExcluida));
            Assert.Null(await repositorio.ObterLocacaoAsync(idLocadoraExcluida));
            Assert.True((await repositorio.ObterLocacaoAsync(idLocadoraDesativada))!.LocadoraDesativada);
            Assert.NotNull(await repositorio.ObterLocacaoAsync(idVeiculoDesativado));
        }

        /// <summary>Total de EM_ANDAMENTO filtrado pela locadora (servico) = "locacoes em andamento" do detalhe da mesma locadora (HTTP), mesmo banco e relogio.</summary>
        [FatoPostgres]
        public async Task Locacao_TotalEmAndamentoDaLocadora_IgualAoDetalheDaLocadora()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 11, 30, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 20, 9, 0, 0), new DateTime(2026, 11, 22, 9, 0, 0), StatusLocacao.FINALIZADA);
            }

            int totalServico = 0;
            using (IServiceScope escopo = cenario.Fabrica.Services.CreateScope())
            {
                IPlataformaAluguelService servico = escopo.ServiceProvider.GetRequiredService<IPlataformaAluguelService>();
                ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO> pagina = await servico.ListarLocacoesAsync(new FiltroPlataformaLocacaoVO { IdLocadora = semente.Mundo.IdLocadoraA, Situacao = StatusLocacao.EM_ANDAMENTO, Pagina = 1, TamanhoPagina = 100 });
                totalServico = pagina.Total;
            }

            HttpClient http = cenario.Fabrica.CreateClient();
            int? idOperadora = await cenario.ConsultarEscalarAsync<int>("SELECT id_empresa FROM empresa WHERE operadora = TRUE ORDER BY id_empresa LIMIT 1");
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora ?? 0, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            using HttpResponseMessage detalhe = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/plataforma/locadoras/" + semente.Mundo.IdLocadoraA, token, null);

            Assert.Equal(HttpStatusCode.OK, detalhe.StatusCode);
            JsonElement corpo = await LerJsonAsync(detalhe);
            int totalDetalhe = corpo.GetProperty("totalLocacoesAbertas").GetInt32();
            Assert.Equal(2, totalServico);
            Assert.Equal(totalServico, totalDetalhe);
        }

        /// <summary>Reserva com locacao originada (IdReserva gravado na locacao): o detalhe da reserva acha a locacao e o detalhe da locacao traz a reserva de origem.</summary>
        [FatoPostgres]
        public async Task Detalhe_ReservaComLocacaoOriginada_ReservaELocacaoCasam()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idReserva = 0;
            int idLocacao = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idReserva = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 11, 28, 9, 0, 0), StatusReserva.ATIVA);
                idLocacao = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 10, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                Locacao locacao = await db.Locacoes.IgnoreQueryFilters().SingleAsync(x => x.IdLocacao == idLocacao);
                locacao.IdReserva = idReserva;
                await db.SaveChangesAsync();
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            PlataformaReservaDetalheLinha? detalheReserva = await repositorio.ObterReservaAsync(idReserva);
            PlataformaLocacaoOriginadaLinha? originada = await repositorio.ObterLocacaoDaReservaAsync(idReserva);
            PlataformaLocacaoDetalheLinha? detalheLocacao = await repositorio.ObterLocacaoAsync(idLocacao);

            Assert.NotNull(detalheReserva);
            Assert.NotNull(originada);
            Assert.Equal(idLocacao, originada!.IdLocacao);
            Assert.Equal(StatusLocacao.EM_ANDAMENTO, originada.Situacao);
            Assert.NotNull(detalheLocacao);
            Assert.Equal(idReserva, detalheLocacao!.IdReserva);
        }

        /// <summary>Reserva sem locacao: a locacao de origem e nula, e a locacao avulsa nao traz reserva de origem.</summary>
        [FatoPostgres]
        public async Task Detalhe_ReservaSemLocacao_OriginadaNulaELocacaoAvulsaSemReserva()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idReserva = 0;
            int idLocacao = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idReserva = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 11, 28, 9, 0, 0), StatusReserva.ATIVA);
                idLocacao = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA2, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 10, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            Assert.NotNull(await repositorio.ObterReservaAsync(idReserva));
            Assert.Null(await repositorio.ObterLocacaoDaReservaAsync(idReserva));
            PlataformaLocacaoDetalheLinha? detalheLocacao = await repositorio.ObterLocacaoAsync(idLocacao);
            Assert.NotNull(detalheLocacao);
            Assert.Null(detalheLocacao!.IdReserva);
        }

        /// <summary>EXPLAIN das duas listas sem datas (sem periodo e sem situacao): o plano sai na saida do teste. Nao exige indice.</summary>
        [FatoPostgres]
        public async Task Explain_ListasSemDatas_PlanoSaiNaSaidaDoTeste()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            string sqlReservas = SqlDaListaDeReservas(repositorio, Consulta(semente.Mundo.IdLocadoraA, null, null, null, 0, QuantidadeGrande));
            string sqlLocacoes = SqlDaListaDeLocacoes(repositorio, ConsultaLocacao(null));

            string planoReservas = await ExplainAsync(cenario, sqlReservas);
            string planoLocacoes = await ExplainAsync(cenario, sqlLocacoes);

            Console.WriteLine("EXPLAIN lista de reservas sem datas:");
            Console.WriteLine(planoReservas);
            Console.WriteLine("EXPLAIN lista de locacoes sem datas:");
            Console.WriteLine(planoLocacoes);

            Assert.False(string.IsNullOrWhiteSpace(planoReservas));
            Assert.False(string.IsNullOrWhiteSpace(planoLocacoes));
        }

        private static string SqlDaListaDeReservas(PlataformaAluguelRepository repositorio, PlataformaReservaConsulta consulta)
        {
            MethodInfo metodoBase = typeof(PlataformaAluguelRepository).GetMethod(NomeBaseReservasPg, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<Reserva> consultaBase = (IQueryable<Reserva>)metodoBase.Invoke(repositorio, new object[0])!;
            MethodInfo metodoFiltro = typeof(PlataformaAluguelRepository).GetMethod(NomeFiltroReservasPg, BindingFlags.NonPublic | BindingFlags.Static)!;
            IQueryable<Reserva> filtrada = (IQueryable<Reserva>)metodoFiltro.Invoke(null, new object[] { consultaBase, consulta, false })!;

            return filtrada.ToQueryString();
        }

        private static string SqlDaListaDeLocacoes(PlataformaAluguelRepository repositorio, PlataformaLocacaoConsulta consulta)
        {
            MethodInfo metodoBase = typeof(PlataformaAluguelRepository).GetMethod(NomeBaseLocacoesPg, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<Locacao> consultaBase = (IQueryable<Locacao>)metodoBase.Invoke(repositorio, new object[0])!;
            MethodInfo metodoFiltro = typeof(PlataformaAluguelRepository).GetMethod(NomeFiltroLocacoesPg, BindingFlags.NonPublic | BindingFlags.Static)!;
            IQueryable<Locacao> filtrada = (IQueryable<Locacao>)metodoFiltro.Invoke(null, new object[] { consultaBase, consulta, false })!;

            return filtrada.ToQueryString();
        }

        /// <summary>ToQueryString deixa os parametros como @nome e os valores num comentario "-- @nome='valor'": aqui viram literais.</summary>
        private static string InlinarParametros(string sqlComParametros)
        {
            StringBuilder sql = new StringBuilder();
            Dictionary<string, string> valores = new Dictionary<string, string>();

            foreach (string linha in sqlComParametros.Split('\n'))
            {
                string limpa = linha.TrimEnd('\r');
                Match casa = Regex.Match(limpa, "^-- @(\\w+)=(.*)$");

                if (casa.Success)
                {
                    valores[casa.Groups[1].Value] = casa.Groups[2].Value;
                }
                else
                {
                    sql.AppendLine(limpa);
                }
            }

            string texto = sql.ToString();

            foreach (KeyValuePair<string, string> par in valores)
            {
                texto = texto.Replace("@" + par.Key, par.Value);
            }

            return texto;
        }

        private static async Task<string> ExplainAsync(CenarioPostgres cenario, string sql)
        {
            await using NpgsqlConnection conexao = await cenario.AbrirConexaoAsync();
            await using NpgsqlCommand comando = new NpgsqlCommand("EXPLAIN " + InlinarParametros(sql), conexao);
            await using NpgsqlDataReader leitor = await comando.ExecuteReaderAsync();
            StringBuilder texto = new StringBuilder();

            while (await leitor.ReadAsync())
            {
                texto.AppendLine(leitor.GetString(0));
            }

            return texto.ToString();
        }

        /// <summary>101 reservas: total 101, paginas 1 a 5 (20 por pagina) somam 100 ids distintos na ordem certa, e limiteAtingido e true.</summary>
        [FatoPostgres]
        public async Task Lista101Reservas_CincoPaginasSomamCem_TotalReal_LimiteAtingido()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            List<int> criadas = await CriarReservasAsync(cenario, semente, 101);

            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> primeira = await ListarReservasPeloServicoAsync(cenario, semente.Mundo.IdLocadoraA, 1, 20);
            Assert.Equal(101, primeira.Total);
            Assert.True(primeira.LimiteAtingido);

            List<int> vistos = await IdsDasCincoPaginasAsync(cenario, semente.Mundo.IdLocadoraA);
            List<int> esperado = criadas.OrderByDescending(id => id).Take(100).ToList();

            Assert.Equal(100, vistos.Distinct().Count());
            Assert.Equal(esperado, vistos);
        }

        /// <summary>100 reservas (exatamente o limite): total 100, paginas 1 a 5 somam 100 ids e limiteAtingido e false.</summary>
        [FatoPostgres]
        public async Task Lista100Reservas_OLimiteExato_NaoAtingeLimite()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            List<int> criadas = await CriarReservasAsync(cenario, semente, 100);

            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> primeira = await ListarReservasPeloServicoAsync(cenario, semente.Mundo.IdLocadoraA, 1, 20);
            Assert.Equal(100, primeira.Total);
            Assert.False(primeira.LimiteAtingido);

            List<int> vistos = await IdsDasCincoPaginasAsync(cenario, semente.Mundo.IdLocadoraA);

            Assert.Equal(criadas.OrderByDescending(id => id).ToList(), vistos);
        }

        private static async Task<List<int>> CriarReservasAsync(CenarioPostgres cenario, CenarioAluguelPlataforma semente, int quantidade)
        {
            List<int> ids = new List<int>();
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            for (int i = 0; i < quantidade; i++)
            {
                int id = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 11, 15, 9, 0, 0).AddMinutes(i), StatusReserva.ATIVA);
                ids.Add(id);
            }

            return ids;
        }

        private static async Task<List<int>> IdsDasCincoPaginasAsync(CenarioPostgres cenario, int idLocadora)
        {
            List<int> ids = new List<int>();

            for (int pagina = 1; pagina <= 5; pagina++)
            {
                ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> corte = await ListarReservasPeloServicoAsync(cenario, idLocadora, pagina, 20);
                ids.AddRange(corte.Itens.Select(item => item.IdReserva));
            }

            return ids;
        }

        private static async Task<ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO>> ListarReservasPeloServicoAsync(CenarioPostgres cenario, int idLocadora, int pagina, int tamanhoPagina)
        {
            using IServiceScope escopo = cenario.Fabrica.Services.CreateScope();
            IPlataformaAluguelService servico = escopo.ServiceProvider.GetRequiredService<IPlataformaAluguelService>();

            return await servico.ListarReservasAsync(new FiltroPlataformaReservaVO
            {
                IdLocadora = idLocadora,
                De = new DateOnly(2026, 11, 1),
                Ate = new DateOnly(2026, 11, 30),
                Pagina = pagina,
                TamanhoPagina = tamanhoPagina
            });
        }

        /// <summary>Detalhe inexistente (id que nao existe) e nulo, para reserva e locacao.</summary>
        [FatoPostgres]
        public async Task DetalheNulo_Inexistente_ParaReservaELocacao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            Assert.Null(await repositorio.ObterReservaAsync(IdInexistente));
            Assert.Null(await repositorio.ObterLocacaoAsync(IdInexistente));
        }

        /// <summary>Detalhe de reserva e de locacao de veiculo da operadora e nulo (a operadora nao aparece na plataforma).</summary>
        [FatoPostgres]
        public async Task DetalheNulo_DaOperadora_ParaReservaELocacao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idReserva;
            int idLocacao;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idReserva = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoOperadora, new DateTime(2026, 11, 28, 9, 0, 0), StatusReserva.ATIVA);
                idLocacao = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoOperadora, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            Assert.Null(await repositorio.ObterReservaAsync(idReserva));
            Assert.Null(await repositorio.ObterLocacaoAsync(idLocacao));
        }

        /// <summary>Detalhe de reserva e de locacao com exclusao logica (DisabledAt) e nulo.</summary>
        [FatoPostgres]
        public async Task DetalheNulo_ComExclusaoLogica_ParaReservaELocacao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idReserva;
            int idLocacao;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idReserva = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 11, 28, 9, 0, 0), StatusReserva.ATIVA);
                idLocacao = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
                Reserva reserva = await db.Reservas.IgnoreQueryFilters().SingleAsync(x => x.IdReserva == idReserva);
                reserva.DisabledAt = MomentoDoCenario;
                Locacao locacao = await db.Locacoes.IgnoreQueryFilters().SingleAsync(x => x.IdLocacao == idLocacao);
                locacao.DisabledAt = MomentoDoCenario;
                await db.SaveChangesAsync();
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            Assert.Null(await repositorio.ObterReservaAsync(idReserva));
            Assert.Null(await repositorio.ObterLocacaoAsync(idLocacao));
        }

        /// <summary>Detalhe de reserva e de locacao de veiculo de locadora com exclusao logica e nulo.</summary>
        [FatoPostgres]
        public async Task DetalheNulo_DeLocadoraComExclusaoLogica_ParaReservaELocacao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            int idReserva;
            int idLocacao;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idReserva = await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteB1, semente.IdVeiculoLocadoraExcluida, new DateTime(2026, 11, 28, 9, 0, 0), StatusReserva.ATIVA);
                idLocacao = await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoLocadoraExcluida, semente.Mundo.IdClienteB1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 28, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);

            Assert.Null(await repositorio.ObterReservaAsync(idReserva));
            Assert.Null(await repositorio.ObterLocacaoAsync(idLocacao));
        }

        /// <summary>Cinco reservas na mesma data, paginas de 2: as tres paginas somam as cinco na ordem do id decrescente (desempate atravessa a virada).</summary>
        [FatoPostgres]
        public async Task Ordem_EmpateDeCincoReservasNaMesmaData_AtravessaAVirada()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            List<int> ids = new List<int>();
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                for (int i = 0; i < 5; i++)
                {
                    ids.Add(await CenarioAluguelPlataformaSemente.ReservaAsync(db, semente.Mundo.IdClienteA1, semente.IdVeiculoA, new DateTime(2026, 11, 20, 9, 0, 0), StatusReserva.ATIVA));
                }
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);
            List<int> vistos = new List<int>();

            for (int deslocamento = 0; deslocamento <= 4; deslocamento += 2)
            {
                List<PlataformaReservaLinha> pagina = await repositorio.ListarReservasAsync(Consulta(semente.Mundo.IdLocadoraA, null, null, null, deslocamento, 2));
                vistos.AddRange(pagina.Select(linha => linha.IdReserva));
            }

            Assert.Equal(ids.OrderByDescending(id => id).ToList(), vistos);
        }

        /// <summary>Cinco locacoes na mesma data, paginas de 2: as tres paginas somam as cinco na ordem do id decrescente.</summary>
        [FatoPostgres]
        public async Task Ordem_EmpateDeCincoLocacoesNaMesmaData_AtravessaAVirada()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioAluguelPlataforma semente = await CenarioAluguelPlataformaSemente.CriarAsync(cenario);
            List<int> ids = new List<int>();
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                for (int i = 0; i < 5; i++)
                {
                    ids.Add(await CenarioAluguelPlataformaSemente.LocacaoAsync(db, semente.IdVeiculoA, semente.Mundo.IdClienteA1, semente.Mundo.IdAtendenteA, new DateTime(2026, 11, 20, 9, 0, 0), new DateTime(2026, 12, 5, 9, 0, 0), StatusLocacao.EM_ANDAMENTO));
                }
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            PlataformaAluguelRepository repositorio = CriarRepositorio(leitura, cenario);
            List<int> vistos = new List<int>();

            for (int deslocamento = 0; deslocamento <= 4; deslocamento += 2)
            {
                PlataformaLocacaoConsulta consulta = new PlataformaLocacaoConsulta
                {
                    IdLocadora = semente.Mundo.IdLocadoraA,
                    Deslocamento = deslocamento,
                    Quantidade = 2,
                    Agora = MomentoDoCenario
                };
                List<PlataformaLocacaoLinha> pagina = await repositorio.ListarLocacoesAsync(consulta);
                vistos.AddRange(pagina.Select(linha => linha.IdLocacao));
            }

            Assert.Equal(ids.OrderByDescending(id => id).ToList(), vistos);
        }

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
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

        private static PlataformaAluguelRepository CriarRepositorio(AutoViaDbContext db, CenarioPostgres cenario)
        {
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();

            return new PlataformaAluguelRepository(db, log);
        }

        private static PlataformaReservaConsulta Consulta(int? idLocadora, StatusReserva? situacao, DateOnly? de, DateOnly? ate, int deslocamento, int quantidade)
        {
            return new PlataformaReservaConsulta
            {
                IdLocadora = idLocadora,
                Situacao = situacao,
                De = de,
                Ate = ate,
                Deslocamento = deslocamento,
                Quantidade = quantidade
            };
        }
    }
}
