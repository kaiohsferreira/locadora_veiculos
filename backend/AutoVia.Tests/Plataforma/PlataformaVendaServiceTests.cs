using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Profiles;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Regras do servico de vendas e de propostas da plataforma com repositorio em memoria: periodo aplicado (venda sem datas e
    /// proposta ENVIADA em aberto), listagem so com total maior que zero, 404 com o registro do id e registro sem placa nem valor.
    /// O filtro e o SQL ficam nos testes de consulta e de PostgreSQL.
    /// </summary>
    public class PlataformaVendaServiceTests
    {
        private const string PlacaSecreta = "PLACA-SECRETA-1";
        private const string ValorSecreto = "987,65";
        private const string ValorSecretoInvariante = "987.65";
        private const string ValorSecretoSemSeparador = "98765";
        private const string ValorEntradaSecreta = "123,45";
        private const string ValorEntradaSecretaInvariante = "123.45";
        private const string ValorEntradaSecretaSemSeparador = "12345";
        private const string ValorParcelaSecreta = "67,89";
        private const string ValorParcelaSecretaInvariante = "67.89";
        private const string ValorParcelaSecretaSemSeparador = "6789";
        private const int IdFuncionarioRegistro = 77;
        private const int IdVendaRegistro = 9;
        private const int IdPropostaRegistro = 12;
        private const int DiasPeriodoPadrao = 30;
        private static readonly DateTime Agora = new DateTime(2026, 6, 10, 10, 0, 0);
        private static readonly DateOnly Hoje = new DateOnly(2026, 6, 10);

        private static IMapper CriarMapper()
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<PlataformaComprasProfile>(), NullLoggerFactory.Instance);

            return configuracao.CreateMapper();
        }

        private static IContextoEmpresa CriarContexto()
        {
            return ContextoEmpresaDeTeste.CriarComFuncionario(1, IdFuncionarioRegistro);
        }

        private static PlataformaVendaLinha CriarVenda(int id)
        {
            return new PlataformaVendaLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                MarcaVeiculo = "Marca",
                ModeloVeiculo = "Modelo",
                IdVenda = id,
                AnoModelo = 2024,
                DataVenda = new DateOnly(2026, 6, 1),
                FormaPagamento = FormaPagamentoVenda.FINANCIAMENTO,
                StatusDocumentacao = StatusDocumentacaoVenda.CONCLUIDA,
                ValorVenda = 987.65m
            };
        }

        private static PlataformaVendaDetalheLinha CriarDetalheVenda(int id)
        {
            return new PlataformaVendaDetalheLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdVenda = id,
                AnoModelo = 2024,
                DataVenda = new DateOnly(2026, 6, 1),
                FormaPagamento = FormaPagamentoVenda.FINANCIAMENTO,
                StatusDocumentacao = StatusDocumentacaoVenda.CONCLUIDA,
                ValorVenda = 987.65m,
                Cor = "Branca",
                Placa = PlacaSecreta,
                StatusVeiculo = StatusVeiculo.DISPONIVEL
            };
        }

        private static PlataformaPropostaLinha CriarProposta(int id, StatusPropostaCompra situacao)
        {
            return new PlataformaPropostaLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                MarcaVeiculo = "Marca",
                ModeloVeiculo = "Modelo",
                IdPropostaCompra = id,
                AnoModelo = 2024,
                DataProposta = new DateTime(2026, 6, 2, 9, 0, 0),
                Situacao = situacao,
                ValorVenda = 987.65m,
                ValorEntrada = 123.45m,
                NumeroParcelas = 12,
                ValorParcela = 67.89m
            };
        }

        private static PlataformaPropostaDetalheLinha CriarDetalheProposta(int id)
        {
            return new PlataformaPropostaDetalheLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdPropostaCompra = id,
                AnoModelo = 2024,
                DataProposta = new DateTime(2026, 6, 2, 9, 0, 0),
                Situacao = StatusPropostaCompra.ENVIADA,
                ValorVenda = 987.65m,
                ValorEntrada = 123.45m,
                NumeroParcelas = 12,
                ValorParcela = 67.89m,
                Cor = "Branca",
                Placa = PlacaSecreta,
                ValorUltimaParcela = 85m,
                StatusVeiculo = StatusVeiculo.DISPONIVEL
            };
        }

        private static FiltroPlataformaVendaVO FiltroVenda()
        {
            return new FiltroPlataformaVendaVO { Pagina = 1, TamanhoPagina = 20 };
        }

        private static FiltroPlataformaPropostaVO FiltroProposta()
        {
            return new FiltroPlataformaPropostaVO { Pagina = 1, TamanhoPagina = 20 };
        }

        [Fact]
        public async Task ListarVendas_MapeiaAsLinhasDoRepositorio()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            repositorio.Vendas.Add(CriarVenda(IdVendaRegistro));
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), new FakeLogService(), CriarContexto(), new FakeRelogio(Agora));

            ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO> resposta = await servico.ListarVendasAsync(FiltroVenda());

            ReturnPlataformaVendaLinhaVO item = resposta.Itens.Single();
            Assert.Equal(IdVendaRegistro, item.IdVenda);
            Assert.Equal(FormaPagamentoVenda.FINANCIAMENTO, item.FormaPagamento);
            Assert.Equal(StatusDocumentacaoVenda.CONCLUIDA, item.StatusDocumentacao);
        }

        /// <summary>Total zero: a listagem nao e chamada e a pagina sai vazia.</summary>
        [Fact]
        public async Task ListarVendas_TotalZero_NaoChamaAListagem()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), new FakeLogService(), CriarContexto(), new FakeRelogio(Agora));

            ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO> resposta = await servico.ListarVendasAsync(FiltroVenda());

            Assert.Empty(resposta.Itens);
            Assert.Equal(0, resposta.Total);
            Assert.Equal(0, repositorio.ListagensVendas);
        }

        /// <summary>Venda sem datas: o periodo sao os ultimos 30 dias contando hoje, na consulta e na pagina.</summary>
        [Fact]
        public async Task ListarVendas_SemDatas_UsaUltimos30DiasContandoHoje()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            FakeRelogioQueAvanca relogio = new FakeRelogioQueAvanca(Agora);
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), new FakeLogService(), CriarContexto(), relogio);

            ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO> resposta = await servico.ListarVendasAsync(FiltroVenda());

            PlataformaVendaConsulta consulta = repositorio.ConsultasVendas.First();
            Assert.Equal(Hoje.AddDays(-(DiasPeriodoPadrao - 1)), consulta.De);
            Assert.Equal(Hoje, consulta.Ate);
            Assert.Equal(consulta.De, resposta.De);
            Assert.Equal(consulta.Ate, resposta.Ate);
        }

        /// <summary>O agora e lido UMA vez por pedido: o periodo padrao e o da pagina saem do mesmo instante (se o relogio fosse lido duas vezes, este teste falharia).</summary>
        [Fact]
        public async Task ListarVendas_SemDatas_PeriodoERegistroSaemDoMesmoInstante()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            FakeRelogioQueAvanca relogio = new FakeRelogioQueAvanca(Agora);
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), new FakeLogService(), CriarContexto(), relogio);

            ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO> resposta = await servico.ListarVendasAsync(FiltroVenda());

            PlataformaVendaConsulta consulta = repositorio.ConsultasVendas.First();
            Assert.Equal(1, relogio.Leituras);
            Assert.Equal(DateOnly.FromDateTime(Agora), consulta.Ate);
            Assert.Equal(consulta.Ate, resposta.Ate);
        }

        /// <summary>Venda com as duas datas: vale o periodo informado, sem trocar por ultimos dias.</summary>
        [Fact]
        public async Task ListarVendas_ComPeriodoInformado_UsaOInformado()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), new FakeLogService(), CriarContexto(), new FakeRelogio(Agora));
            FiltroPlataformaVendaVO filtro = FiltroVenda();
            filtro.De = new DateOnly(2026, 3, 1);
            filtro.Ate = new DateOnly(2026, 3, 31);

            await servico.ListarVendasAsync(filtro);

            PlataformaVendaConsulta consulta = repositorio.ConsultasVendas.First();
            Assert.Equal(new DateOnly(2026, 3, 1), consulta.De);
            Assert.Equal(new DateOnly(2026, 3, 31), consulta.Ate);
        }

        /// <summary>Proposta ENVIADA sem datas: em aberto, sem periodo (nem na consulta nem na pagina).</summary>
        [Fact]
        public async Task ListarPropostas_EnviadaSemDatas_NaoAplicaPeriodo()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), new FakeLogService(), CriarContexto(), new FakeRelogio(Agora));
            FiltroPlataformaPropostaVO filtro = FiltroProposta();
            filtro.Situacao = StatusPropostaCompra.ENVIADA;

            ReturnPlataformaPaginaVO<ReturnPlataformaPropostaLinhaVO> resposta = await servico.ListarPropostasAsync(filtro);

            PlataformaPropostaConsulta consulta = repositorio.ConsultasPropostas.First();
            Assert.Null(consulta.De);
            Assert.Null(consulta.Ate);
            Assert.Null(resposta.De);
            Assert.Null(resposta.Ate);
        }

        /// <summary>Proposta fora de aberto sem datas: volta a valer os ultimos 30 dias.</summary>
        [Fact]
        public async Task ListarPropostas_RecusadaSemDatas_UsaUltimos30DiasContandoHoje()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            FakeRelogioQueAvanca relogio = new FakeRelogioQueAvanca(Agora);
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), new FakeLogService(), CriarContexto(), relogio);
            FiltroPlataformaPropostaVO filtro = FiltroProposta();
            filtro.Situacao = StatusPropostaCompra.RECUSADA;

            await servico.ListarPropostasAsync(filtro);

            PlataformaPropostaConsulta consulta = repositorio.ConsultasPropostas.First();
            Assert.Equal(Hoje.AddDays(-(DiasPeriodoPadrao - 1)), consulta.De);
            Assert.Equal(Hoje, consulta.Ate);
            Assert.Equal(1, relogio.Leituras);
        }

        /// <summary>Venda inexistente: 404 com a mensagem do registro e o registro informativo com o operador e o id.</summary>
        [Fact]
        public async Task ObterVenda_Inexistente_Lanca404ComRegistro()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            FakeLogService log = new FakeLogService();
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), log, CriarContexto(), new FakeRelogio(Agora));

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => servico.ObterVendaAsync(IdVendaRegistro));

            Assert.Equal(ConstantsMessage.ErroVendaNaoEncontrada, excecao.Message);
            string esperado = string.Format(ConstantsMessage.LogPlataformaVendaNaoEncontrada, IdFuncionarioRegistro, IdVendaRegistro);
            Assert.Equal(new List<string> { esperado }, log.Snapshot());
        }

        /// <summary>Proposta inexistente: 404 com a mensagem do registro e o registro informativo com o operador e o id.</summary>
        [Fact]
        public async Task ObterProposta_Inexistente_Lanca404ComRegistro()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            FakeLogService log = new FakeLogService();
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), log, CriarContexto(), new FakeRelogio(Agora));

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => servico.ObterPropostaAsync(IdPropostaRegistro));

            Assert.Equal(ConstantsMessage.ErroPropostaNaoEncontrada, excecao.Message);
            string esperado = string.Format(ConstantsMessage.LogPlataformaPropostaNaoEncontrada, IdFuncionarioRegistro, IdPropostaRegistro);
            Assert.Equal(new List<string> { esperado }, log.Snapshot());
        }

        /// <summary>O detalhe leva a placa na resposta, mas o registro nao leva a placa nem o valor.</summary>
        [Fact]
        public async Task ObterVenda_Existente_RegistroSemPlacaNemValor()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            repositorio.DetalhesVendas[IdVendaRegistro] = CriarDetalheVenda(IdVendaRegistro);
            FakeLogService log = new FakeLogService();
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), log, CriarContexto(), new FakeRelogio(Agora));

            ReturnPlataformaVendaDetalheVO detalhe = await servico.ObterVendaAsync(IdVendaRegistro);

            Assert.Equal(PlacaSecreta, detalhe.Placa);
            Assert.Contains(string.Format(ConstantsMessage.LogPlataformaVendaDetalhe, IdFuncionarioRegistro, IdVendaRegistro), log.Entries);
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(PlacaSecreta));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorSecreto));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorSecretoInvariante));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorSecretoSemSeparador));
        }

        /// <summary>A lista de vendas nao escreve o valor no registro, em nenhum dos formatos (com virgula, com ponto ou sem separador).</summary>
        [Fact]
        public async Task ListarVendas_RegistroSemValorEmNenhumFormato()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            repositorio.Vendas.Add(CriarVenda(IdVendaRegistro));
            FakeLogService log = new FakeLogService();
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), log, CriarContexto(), new FakeRelogioQueAvanca(Agora));

            await servico.ListarVendasAsync(FiltroVenda());

            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorSecreto));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorSecretoInvariante));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorSecretoSemSeparador));
        }

        /// <summary>A lista de propostas nao escreve nenhum valor (venda, entrada ou parcela) no registro, em nenhum dos formatos.</summary>
        [Fact]
        public async Task ListarPropostas_RegistroSemValorEmNenhumFormato()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            repositorio.Propostas.Add(CriarProposta(IdPropostaRegistro, StatusPropostaCompra.ENVIADA));
            FakeLogService log = new FakeLogService();
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), log, CriarContexto(), new FakeRelogioQueAvanca(Agora));

            await servico.ListarPropostasAsync(FiltroProposta());

            Assert.Contains(log.Entries, entrada => entrada.Contains("total 1"));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorSecreto));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorSecretoInvariante));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorSecretoSemSeparador));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorEntradaSecreta));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorEntradaSecretaInvariante));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorEntradaSecretaSemSeparador));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorParcelaSecreta));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorParcelaSecretaInvariante));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ValorParcelaSecretaSemSeparador));
        }

        /// <summary>A proposta com detalhe: a placa vai na resposta e nunca no registro.</summary>
        [Fact]
        public async Task ObterProposta_Existente_RegistroSemPlaca()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            repositorio.DetalhesPropostas[IdPropostaRegistro] = CriarDetalheProposta(IdPropostaRegistro);
            FakeLogService log = new FakeLogService();
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), log, CriarContexto(), new FakeRelogio(Agora));

            ReturnPlataformaPropostaDetalheVO detalhe = await servico.ObterPropostaAsync(IdPropostaRegistro);

            Assert.Equal(PlacaSecreta, detalhe.Placa);
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(PlacaSecreta));
        }

        /// <summary>Filtro de estagio: o registro diz so o nome do filtro aplicado, nunca o valor escolhido.</summary>
        [Fact]
        public async Task ListarVendas_RegistroDizOFiltroSemOValor()
        {
            FakePlataformaVendaRepository repositorio = new FakePlataformaVendaRepository();
            FakeLogService log = new FakeLogService();
            PlataformaVendaService servico = new PlataformaVendaService(repositorio, CriarMapper(), log, CriarContexto(), new FakeRelogio(Agora));
            FiltroPlataformaVendaVO filtro = FiltroVenda();
            filtro.Estagio = StatusDocumentacaoVenda.CONCLUIDA;

            await servico.ListarVendasAsync(filtro);

            Assert.Contains(log.Entries, entrada => entrada.Contains(ConstantsValues.FiltroRegistroEstagio));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(StatusDocumentacaoVenda.CONCLUIDA.ToString()));
        }
    }
}
