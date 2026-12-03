using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Regras do servico da visao geral com repositorios em memoria: zeros completos na ordem do enum, total das locacoes sem
    /// contar as atrasadas duas vezes, periodo padrao de 30 dias com relogio fixo, um unico agora por pedido (relogio que avanca),
    /// bloco agora sem periodo e registro informativo so com operador, datas e totais. Os numeros com filtro de data e os
    /// totais reais ficam no teste de PostgreSQL.
    /// </summary>
    public class PlataformaVisaoGeralServiceTests
    {
        private static readonly DateTime Agora = new DateTime(2026, 6, 10, 10, 0, 0);

        /// <summary>Quantidade de consultas de locacao do bloco agora (EM_ANDAMENTO e ATRASADA), antes das do periodo.</summary>
        private const int QuantidadeConsultasLocacaoAgora = 2;
        private static readonly DateOnly DataInicioPeriodoPedido = new DateOnly(2001, 1, 1);
        private static readonly DateOnly DataFimPeriodoPedido = new DateOnly(2001, 1, 31);

        /// <summary>Valores esperados do bloco agora: cada campo tem um numero proprio, maior que zero.</summary>
        private const int LocadorasAtivasEsperadas = 21;
        private const int LocadorasDesativadasEsperadas = 22;
        private const int ReservasAtivasEsperadas = 23;
        private const int ReservasConfirmadasEsperadas = 24;
        private const int ReservasEmAndamentoEsperadas = ReservasAtivasEsperadas + ReservasConfirmadasEsperadas;
        private const int LocacoesEmAndamentoSomenteEsperadas = 31;
        private const int LocacoesAtrasadasEsperadas = 37;
        private const int LocacoesEmAndamentoEsperadas = LocacoesEmAndamentoSomenteEsperadas + LocacoesAtrasadasEsperadas;
        private const int PropostasEnviadasEsperadas = 41;
        private const int QuantidadePropostasOutraSituacao = 2;
        private const int VeiculosValorInicial = 50;

        private static void AdicionarLocadoras(FakePlataformaLocadoraRepository locadoras, bool ativo, int quantidade)
        {
            for (int indice = 0; indice < quantidade; indice++)
            {
                int idEmpresa = locadoras.Empresas.Count + 1;
                locadoras.Empresas.Add(new Empresa { IdEmpresa = idEmpresa, NomeFantasia = "Locadora de teste", Ativo = ativo });
            }
        }

        private static void AdicionarReservas(FakePlataformaAluguelRepository alugueis, StatusReserva situacao, int quantidade)
        {
            for (int indice = 0; indice < quantidade; indice++)
            {
                alugueis.Reservas.Add(new PlataformaReservaLinha { IdReserva = alugueis.Reservas.Count + 1, Situacao = situacao });
            }
        }

        private static void AdicionarLocacoes(FakePlataformaAluguelRepository alugueis, StatusLocacao situacao, int quantidade)
        {
            for (int indice = 0; indice < quantidade; indice++)
            {
                alugueis.Locacoes.Add(CriarLocacao(alugueis.Locacoes.Count + 1, situacao));
            }
        }

        private static void AdicionarPropostas(FakePlataformaVendaRepository vendas, StatusPropostaCompra situacao, int quantidade)
        {
            for (int indice = 0; indice < quantidade; indice++)
            {
                vendas.Propostas.Add(new PlataformaPropostaLinha { IdPropostaCompra = vendas.Propostas.Count + 1, Situacao = situacao });
            }
        }

        /// <summary>Um valor proprio por situacao de veiculo, na ordem do enum.</summary>
        private static Dictionary<StatusVeiculo, int> ValoresDosVeiculos()
        {
            Dictionary<StatusVeiculo, int> valores = new Dictionary<StatusVeiculo, int>();
            int valor = VeiculosValorInicial;

            foreach (StatusVeiculo situacao in Enum.GetValues<StatusVeiculo>())
            {
                valores[situacao] = valor;
                valor++;
            }

            return valores;
        }

        private static PlataformaVisaoGeralService CriarServico(
            FakePlataformaVisaoGeralRepository visao,
            FakePlataformaLocadoraRepository locadoras,
            FakePlataformaAluguelRepository alugueis,
            FakePlataformaVendaRepository vendas,
            FakeLogService log,
            IRelogio relogio)
        {
            return new PlataformaVisaoGeralService(visao, locadoras, alugueis, vendas, log, ContextoEmpresaDeTeste.Criar(), relogio);
        }

        private static FiltroPlataformaVisaoGeralVO FiltroSemDatas()
        {
            return new FiltroPlataformaVisaoGeralVO();
        }

        private static PlataformaLocacaoLinha CriarLocacao(int id, StatusLocacao situacao)
        {
            return new PlataformaLocacaoLinha
            {
                IdLocadora = 1,
                IdLocacao = id,
                IdReserva = id,
                Situacao = situacao
            };
        }

        [Fact]
        public async Task ConsultarSemDatas_PeriodoSaoOsUltimosTrintaDiasComRelogioFixo()
        {
            PlataformaVisaoGeralService servico = CriarServico(new FakePlataformaVisaoGeralRepository(), new FakePlataformaLocadoraRepository(), new FakePlataformaAluguelRepository(), new FakePlataformaVendaRepository(), new FakeLogService(), new FakeRelogio(Agora));

            ReturnPlataformaVisaoGeralVO visao = await servico.ConsultarAsync(FiltroSemDatas());

            Assert.Equal(new DateOnly(2026, 5, 12), visao.De);
            Assert.Equal(new DateOnly(2026, 6, 10), visao.Ate);
            Assert.Equal("12/05/2026", visao.DeStr);
            Assert.Equal("10/06/2026", visao.AteStr);
        }

        [Fact]
        public async Task ConsultarSemDados_BlocosCompletosComZeros()
        {
            PlataformaVisaoGeralService servico = CriarServico(new FakePlataformaVisaoGeralRepository(), new FakePlataformaLocadoraRepository(), new FakePlataformaAluguelRepository(), new FakePlataformaVendaRepository(), new FakeLogService(), new FakeRelogio(Agora));

            ReturnPlataformaVisaoGeralVO visao = await servico.ConsultarAsync(FiltroSemDatas());

            Assert.Equal(6, visao.Agora.Veiculos.Count);
            Assert.All(visao.Agora.Veiculos, item => Assert.Equal(0, item.Quantidade));
            Assert.Equal(4, visao.NoPeriodo.Reservas.Count);
            Assert.Equal(3, visao.NoPeriodo.Vendas.Count);
            Assert.Equal(4, visao.NoPeriodo.Propostas.Count);
            Assert.Equal(0, visao.NoPeriodo.ReservasTotal);
            Assert.Equal(0, visao.NoPeriodo.VendasTotal);
            Assert.Equal(0, visao.NoPeriodo.PropostasTotal);
            Assert.Equal(0, visao.NoPeriodo.Locacoes.Total);
        }

        [Fact]
        public async Task ConsultarVeiculos_ListaNaOrdemDoEnumComSomaIgualAoRepositorio()
        {
            FakePlataformaVisaoGeralRepository visaoRepositorio = new FakePlataformaVisaoGeralRepository();
            visaoRepositorio.Veiculos[StatusVeiculo.LOCADO] = 2;
            visaoRepositorio.Veiculos[StatusVeiculo.DISPONIVEL] = 3;
            PlataformaVisaoGeralService servico = CriarServico(visaoRepositorio, new FakePlataformaLocadoraRepository(), new FakePlataformaAluguelRepository(), new FakePlataformaVendaRepository(), new FakeLogService(), new FakeRelogio(Agora));

            ReturnPlataformaVisaoGeralVO visao = await servico.ConsultarAsync(FiltroSemDatas());

            List<StatusVeiculo> ordem = visao.Agora.Veiculos.Select(item => item.Situacao).ToList();
            Assert.Equal(Enum.GetValues<StatusVeiculo>().ToList(), ordem);
            Assert.Equal(3, visao.Agora.Veiculos.Single(item => item.Situacao == StatusVeiculo.DISPONIVEL).Quantidade);
            Assert.Equal(2, visao.Agora.Veiculos.Single(item => item.Situacao == StatusVeiculo.LOCADO).Quantidade);
            Assert.Equal(0, visao.Agora.Veiculos.Single(item => item.Situacao == StatusVeiculo.MANUTENCAO).Quantidade);
        }

        [Fact]
        public async Task ConsultarLocacoes_TotalNaoSomaAsAtrasadasDuasVezes()
        {
            FakePlataformaAluguelRepository alugueis = new FakePlataformaAluguelRepository();
            alugueis.Locacoes.Add(CriarLocacao(1, StatusLocacao.EM_ANDAMENTO));
            alugueis.Locacoes.Add(CriarLocacao(2, StatusLocacao.ATRASADA));
            alugueis.Locacoes.Add(CriarLocacao(3, StatusLocacao.FINALIZADA));
            alugueis.Locacoes.Add(CriarLocacao(4, StatusLocacao.CANCELADA));
            PlataformaVisaoGeralService servico = CriarServico(new FakePlataformaVisaoGeralRepository(), new FakePlataformaLocadoraRepository(), alugueis, new FakePlataformaVendaRepository(), new FakeLogService(), new FakeRelogio(Agora));

            ReturnPlataformaVisaoGeralVO visao = await servico.ConsultarAsync(FiltroSemDatas());

            Assert.Equal(2, visao.NoPeriodo.Locacoes.EmAndamento);
            Assert.Equal(1, visao.NoPeriodo.Locacoes.DasQuaisAtrasadas);
            Assert.Equal(1, visao.NoPeriodo.Locacoes.Finalizadas);
            Assert.Equal(1, visao.NoPeriodo.Locacoes.Canceladas);
            Assert.Equal(4, visao.NoPeriodo.Locacoes.Total);
            Assert.Equal(2, visao.Agora.LocacoesEmAndamento);
            Assert.Equal(1, visao.Agora.LocacoesAtrasadas);
        }

        [Fact]
        public async Task ConsultarReservasEPropostas_AgoraSomaAtivasEConfirmadas()
        {
            FakePlataformaAluguelRepository alugueis = new FakePlataformaAluguelRepository();
            alugueis.Reservas.Add(new PlataformaReservaLinha { IdReserva = 1, Situacao = StatusReserva.ATIVA });
            alugueis.Reservas.Add(new PlataformaReservaLinha { IdReserva = 2, Situacao = StatusReserva.CONFIRMADA });
            alugueis.Reservas.Add(new PlataformaReservaLinha { IdReserva = 3, Situacao = StatusReserva.CONCLUIDA });
            PlataformaVisaoGeralService servico = CriarServico(new FakePlataformaVisaoGeralRepository(), new FakePlataformaLocadoraRepository(), alugueis, new FakePlataformaVendaRepository(), new FakeLogService(), new FakeRelogio(Agora));

            ReturnPlataformaVisaoGeralVO visao = await servico.ConsultarAsync(FiltroSemDatas());

            Assert.Equal(1, visao.Agora.ReservasAtivas);
            Assert.Equal(1, visao.Agora.ReservasConfirmadas);
            Assert.Equal(2, visao.Agora.ReservasEmAndamento);
            Assert.Equal(3, visao.NoPeriodo.ReservasTotal);
            Assert.Equal(4, visao.NoPeriodo.Reservas.Count);
        }

        /// <summary>
        /// Com periodo informado e fixtura com um valor proprio em cada campo do bloco agora: os campos saem com o valor esperado e
        /// o bloco agora e igual, campo a campo, ao da consulta sem datas feita com os mesmos fakes.
        /// Os fakes ignoram datas, entao essa comparacao nao prova que o bloco agora consulta sem datas;
        /// essa prova e o teste ConsultarComPeriodo_BlocoAgoraConsultaSemDatasEPeriodoComAsDatas.
        /// </summary>
        [Fact]
        public async Task ConsultarComPeriodoVazio_BlocoAgoraNaoMuda()
        {
            FakePlataformaAluguelRepository alugueis = new FakePlataformaAluguelRepository();
            FakePlataformaVendaRepository vendas = new FakePlataformaVendaRepository();
            FakePlataformaVisaoGeralRepository visaoRepositorio = new FakePlataformaVisaoGeralRepository();
            FakePlataformaLocadoraRepository locadoras = new FakePlataformaLocadoraRepository();
            AdicionarLocadoras(locadoras, true, LocadorasAtivasEsperadas);
            AdicionarLocadoras(locadoras, false, LocadorasDesativadasEsperadas);
            AdicionarReservas(alugueis, StatusReserva.ATIVA, ReservasAtivasEsperadas);
            AdicionarReservas(alugueis, StatusReserva.CONFIRMADA, ReservasConfirmadasEsperadas);
            AdicionarLocacoes(alugueis, StatusLocacao.EM_ANDAMENTO, LocacoesEmAndamentoSomenteEsperadas);
            AdicionarLocacoes(alugueis, StatusLocacao.ATRASADA, LocacoesAtrasadasEsperadas);
            AdicionarPropostas(vendas, StatusPropostaCompra.ENVIADA, PropostasEnviadasEsperadas);
            AdicionarPropostas(vendas, StatusPropostaCompra.ACEITA, QuantidadePropostasOutraSituacao);
            AdicionarPropostas(vendas, StatusPropostaCompra.RECUSADA, QuantidadePropostasOutraSituacao);
            AdicionarPropostas(vendas, StatusPropostaCompra.CANCELADA, QuantidadePropostasOutraSituacao);
            Dictionary<StatusVeiculo, int> valoresVeiculos = ValoresDosVeiculos();
            foreach (KeyValuePair<StatusVeiculo, int> veiculo in valoresVeiculos)
            {
                visaoRepositorio.Veiculos[veiculo.Key] = veiculo.Value;
            }
            PlataformaVisaoGeralService servico = CriarServico(visaoRepositorio, locadoras, alugueis, vendas, new FakeLogService(), new FakeRelogio(Agora));

            FiltroPlataformaVisaoGeralVO filtro = new FiltroPlataformaVisaoGeralVO { De = DataInicioPeriodoPedido, Ate = DataFimPeriodoPedido };
            ReturnPlataformaVisaoGeralVO visao = await servico.ConsultarAsync(filtro);
            ReturnPlataformaVisaoGeralVO visaoSemDatas = await servico.ConsultarAsync(FiltroSemDatas());

            Assert.Equal(DataInicioPeriodoPedido, visao.De);
            Assert.Equal(DataFimPeriodoPedido, visao.Ate);
            Assert.Equal(4, visao.NoPeriodo.Reservas.Count);

            Assert.Equal(LocadorasAtivasEsperadas, visao.Agora.LocadorasAtivas);
            Assert.Equal(LocadorasDesativadasEsperadas, visao.Agora.LocadorasDesativadas);
            Assert.Equal(ReservasAtivasEsperadas, visao.Agora.ReservasAtivas);
            Assert.Equal(ReservasConfirmadasEsperadas, visao.Agora.ReservasConfirmadas);
            Assert.Equal(ReservasEmAndamentoEsperadas, visao.Agora.ReservasEmAndamento);
            Assert.Equal(LocacoesEmAndamentoEsperadas, visao.Agora.LocacoesEmAndamento);
            Assert.Equal(LocacoesAtrasadasEsperadas, visao.Agora.LocacoesAtrasadas);
            Assert.Equal(PropostasEnviadasEsperadas, visao.Agora.PropostasAguardando);
            Assert.Equal(valoresVeiculos.Count, visao.Agora.Veiculos.Count);
            foreach (KeyValuePair<StatusVeiculo, int> veiculo in valoresVeiculos)
            {
                Assert.Equal(veiculo.Value, visao.Agora.Veiculos.Single((ReturnPlataformaContagemVO<StatusVeiculo> item) => item.Situacao == veiculo.Key).Quantidade);
            }

            Assert.Equal(visaoSemDatas.Agora.LocadorasAtivas, visao.Agora.LocadorasAtivas);
            Assert.Equal(visaoSemDatas.Agora.LocadorasDesativadas, visao.Agora.LocadorasDesativadas);
            Assert.Equal(visaoSemDatas.Agora.ReservasAtivas, visao.Agora.ReservasAtivas);
            Assert.Equal(visaoSemDatas.Agora.ReservasConfirmadas, visao.Agora.ReservasConfirmadas);
            Assert.Equal(visaoSemDatas.Agora.ReservasEmAndamento, visao.Agora.ReservasEmAndamento);
            Assert.Equal(visaoSemDatas.Agora.LocacoesEmAndamento, visao.Agora.LocacoesEmAndamento);
            Assert.Equal(visaoSemDatas.Agora.LocacoesAtrasadas, visao.Agora.LocacoesAtrasadas);
            Assert.Equal(visaoSemDatas.Agora.PropostasAguardando, visao.Agora.PropostasAguardando);
            Assert.Equal(visaoSemDatas.Agora.Veiculos.Count, visao.Agora.Veiculos.Count);
            foreach (ReturnPlataformaContagemVO<StatusVeiculo> itemSemDatas in visaoSemDatas.Agora.Veiculos)
            {
                Assert.Equal(itemSemDatas.Quantidade, visao.Agora.Veiculos.Single((ReturnPlataformaContagemVO<StatusVeiculo> item) => item.Situacao == itemSemDatas.Situacao).Quantidade);
            }
        }

        /// <summary>Com periodo informado: o bloco agora consulta sem datas e o bloco do periodo consulta com as datas pedidas.</summary>
        [Fact]
        public async Task ConsultarComPeriodo_BlocoAgoraConsultaSemDatasEPeriodoComAsDatas()
        {
            FakePlataformaAluguelRepository alugueis = new FakePlataformaAluguelRepository();
            FakePlataformaVendaRepository vendas = new FakePlataformaVendaRepository();
            PlataformaVisaoGeralService servico = CriarServico(new FakePlataformaVisaoGeralRepository(), new FakePlataformaLocadoraRepository(), alugueis, vendas, new FakeLogService(), new FakeRelogio(Agora));
            FiltroPlataformaVisaoGeralVO filtro = new FiltroPlataformaVisaoGeralVO { De = DataInicioPeriodoPedido, Ate = DataFimPeriodoPedido };

            await servico.ConsultarAsync(filtro);

            List<PlataformaReservaConsulta> reservasSemDatas = alugueis.ConsultasReservas.Where((PlataformaReservaConsulta consulta) => consulta.De == null && consulta.Ate == null).ToList();
            List<PlataformaReservaConsulta> reservasComDatas = alugueis.ConsultasReservas.Where((PlataformaReservaConsulta consulta) => consulta.De == filtro.De && consulta.Ate == filtro.Ate).ToList();
            Assert.Single(reservasSemDatas);
            Assert.NotEmpty(reservasComDatas);
            Assert.Null(alugueis.ConsultasReservas[0].De);
            Assert.Null(alugueis.ConsultasReservas[0].Ate);
            List<PlataformaReservaConsulta> reservasDoPeriodo = alugueis.ConsultasReservas.Skip(1).ToList();
            Assert.All(reservasDoPeriodo, (PlataformaReservaConsulta consulta) => Assert.Equal(filtro.De, consulta.De));
            Assert.All(reservasDoPeriodo, (PlataformaReservaConsulta consulta) => Assert.Equal(filtro.Ate, consulta.Ate));
            Assert.Equal(alugueis.ConsultasReservas.Count, reservasSemDatas.Count + reservasComDatas.Count);

            List<PlataformaLocacaoConsulta> locacoesSemDatas = alugueis.ConsultasLocacoes.Where((PlataformaLocacaoConsulta consulta) => consulta.De == null && consulta.Ate == null).ToList();
            List<PlataformaLocacaoConsulta> locacoesComDatas = alugueis.ConsultasLocacoes.Where((PlataformaLocacaoConsulta consulta) => consulta.De == filtro.De && consulta.Ate == filtro.Ate).ToList();
            List<PlataformaLocacaoConsulta> emAndamentoSemDatas = locacoesSemDatas.Where((PlataformaLocacaoConsulta consulta) => consulta.Situacao == StatusLocacao.EM_ANDAMENTO).ToList();
            List<PlataformaLocacaoConsulta> atrasadasSemDatas = locacoesSemDatas.Where((PlataformaLocacaoConsulta consulta) => consulta.Situacao == StatusLocacao.ATRASADA).ToList();
            Assert.Equal(QuantidadeConsultasLocacaoAgora, locacoesSemDatas.Count);
            Assert.Single(emAndamentoSemDatas);
            Assert.Single(atrasadasSemDatas);
            Assert.Equal(Agora, emAndamentoSemDatas[0].Agora);
            Assert.Equal(Agora, atrasadasSemDatas[0].Agora);
            Assert.Equal(StatusLocacao.EM_ANDAMENTO, alugueis.ConsultasLocacoes[0].Situacao);
            Assert.Equal(StatusLocacao.ATRASADA, alugueis.ConsultasLocacoes[1].Situacao);
            Assert.Null(alugueis.ConsultasLocacoes[0].De);
            Assert.Null(alugueis.ConsultasLocacoes[0].Ate);
            Assert.Null(alugueis.ConsultasLocacoes[1].De);
            Assert.Null(alugueis.ConsultasLocacoes[1].Ate);
            List<PlataformaLocacaoConsulta> locacoesDoPeriodo = alugueis.ConsultasLocacoes.Skip(QuantidadeConsultasLocacaoAgora).ToList();
            Assert.NotEmpty(locacoesComDatas);
            Assert.All(locacoesDoPeriodo, (PlataformaLocacaoConsulta consulta) => Assert.Equal(filtro.De, consulta.De));
            Assert.All(locacoesDoPeriodo, (PlataformaLocacaoConsulta consulta) => Assert.Equal(filtro.Ate, consulta.Ate));
            Assert.Equal(alugueis.ConsultasLocacoes.Count, locacoesSemDatas.Count + locacoesComDatas.Count);

            List<PlataformaPropostaConsulta> propostasSemDatas = vendas.ConsultasPropostas.Where((PlataformaPropostaConsulta consulta) => consulta.De == null && consulta.Ate == null).ToList();
            List<PlataformaPropostaConsulta> propostasComDatas = vendas.ConsultasPropostas.Where((PlataformaPropostaConsulta consulta) => consulta.De == filtro.De && consulta.Ate == filtro.Ate).ToList();
            Assert.Single(propostasSemDatas);
            Assert.NotEmpty(propostasComDatas);
            Assert.Equal(vendas.ConsultasPropostas.Count, propostasSemDatas.Count + propostasComDatas.Count);
            Assert.Null(vendas.ConsultasPropostas[0].De);
            Assert.Null(vendas.ConsultasPropostas[0].Ate);
            List<PlataformaPropostaConsulta> propostasDoPeriodo = vendas.ConsultasPropostas.Skip(1).ToList();
            Assert.All(propostasDoPeriodo, (PlataformaPropostaConsulta consulta) => Assert.Equal(filtro.De, consulta.De));
            Assert.All(propostasDoPeriodo, (PlataformaPropostaConsulta consulta) => Assert.Equal(filtro.Ate, consulta.Ate));

            List<PlataformaVendaConsulta> vendasSemDatas = vendas.ConsultasVendas.Where((PlataformaVendaConsulta consulta) => consulta.De == null && consulta.Ate == null).ToList();
            Assert.Empty(vendasSemDatas);
            Assert.Single(vendas.ConsultasVendas);
            Assert.Equal(filtro.De, vendas.ConsultasVendas[0].De);
            Assert.Equal(filtro.Ate, vendas.ConsultasVendas[0].Ate);
        }

        [Fact]
        public async Task ConsultarLocadoras_ContaAtivasEDesativadasSemAOperadora()
        {
            FakePlataformaLocadoraRepository locadoras = new FakePlataformaLocadoraRepository();
            locadoras.Empresas.Add(new Empresa { IdEmpresa = 1, NomeFantasia = "A", Ativo = true });
            locadoras.Empresas.Add(new Empresa { IdEmpresa = 2, NomeFantasia = "B", Ativo = true });
            locadoras.Empresas.Add(new Empresa { IdEmpresa = 3, NomeFantasia = "C", Ativo = false });
            locadoras.Empresas.Add(new Empresa { IdEmpresa = 4, NomeFantasia = "Operadora", Ativo = true, Operadora = true });
            PlataformaVisaoGeralService servico = CriarServico(new FakePlataformaVisaoGeralRepository(), locadoras, new FakePlataformaAluguelRepository(), new FakePlataformaVendaRepository(), new FakeLogService(), new FakeRelogio(Agora));

            ReturnPlataformaVisaoGeralVO visao = await servico.ConsultarAsync(FiltroSemDatas());

            Assert.Equal(2, visao.Agora.LocadorasAtivas);
            Assert.Equal(1, visao.Agora.LocadorasDesativadas);
        }

        [Fact]
        public async Task ConsultarComRelogioQueAvanca_LeOAgoraUmaVezEPassaOMesmoAoRepositorio()
        {
            DateTime inicio = new DateTime(2026, 6, 10, 10, 0, 0);
            FakeRelogioQueAvanca relogio = new FakeRelogioQueAvanca(inicio);
            FakePlataformaAluguelRepository alugueis = new FakePlataformaAluguelRepository();
            PlataformaVisaoGeralService servico = CriarServico(new FakePlataformaVisaoGeralRepository(), new FakePlataformaLocadoraRepository(), alugueis, new FakePlataformaVendaRepository(), new FakeLogService(), relogio);

            ReturnPlataformaVisaoGeralVO visao = await servico.ConsultarAsync(FiltroSemDatas());

            Assert.Equal(1, relogio.Leituras);
            Assert.Equal(new DateOnly(2026, 6, 10), visao.Ate);
            Assert.NotEmpty(alugueis.ConsultasLocacoes);
            Assert.All(alugueis.ConsultasLocacoes, consulta => Assert.Equal(inicio, consulta.Agora));
        }

        [Fact]
        public async Task ConsultarGravaRegistroSoComOperadorDatasETotais()
        {
            FakeLogService log = new FakeLogService();
            PlataformaVisaoGeralService servico = CriarServico(new FakePlataformaVisaoGeralRepository(), new FakePlataformaLocadoraRepository(), new FakePlataformaAluguelRepository(), new FakePlataformaVendaRepository(), log, new FakeRelogio(Agora));

            await servico.ConsultarAsync(FiltroSemDatas());

            string esperado = "Plataforma visao-geral CONSULTAR: operador 1, de 12/05/2026, ate 10/06/2026, reservas 0, locacoes 0, vendas 0, propostas 0.";
            Assert.Contains(esperado, log.Snapshot());
        }
    }
}
