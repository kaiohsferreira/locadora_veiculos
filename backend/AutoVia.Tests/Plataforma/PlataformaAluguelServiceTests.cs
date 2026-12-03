using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Profiles;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Regras do servico de alugueis da plataforma com repositorio em memoria: codigo e diarias pela regra pronta, ATRASADA com o
    /// mesmo agora da contagem e da linha, locacao originada, 404 so com o id no registro, periodo aplicado e registro sem placa
    /// nem valor. O filtro e o SQL ficam nos testes de consulta e de PostgreSQL.
    /// </summary>
    public class PlataformaAluguelServiceTests
    {
        private const string PlacaSecreta = "PLACA-SECRETA-1";

        /// <summary>Digitos de um valor do detalhe de locacao (987,65). Nenhum id do teste contem "987".</summary>
        private const string DigitosValorLocacao = "987";

        /// <summary>Digitos de um valor do detalhe de reserva (654,32). Nenhum id do teste contem "654".</summary>
        private const string DigitosValorReserva = "654";
        private const int IdReservaInexistente = 42;
        private const int IdLocacaoInexistente = 43;

        private static readonly DateTime Agora = new DateTime(2026, 6, 10, 10, 0, 0);
        private static readonly DateOnly Hoje = new DateOnly(2026, 6, 10);

        private static IMapper CriarMapper()
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<PlataformaComprasProfile>(), NullLoggerFactory.Instance);

            return configuracao.CreateMapper();
        }

        private static PlataformaReservaLinha CriarReserva(int id, DateTime retirada, DateTime devolucao)
        {
            return new PlataformaReservaLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdReserva = id,
                DataReserva = new DateTime(2026, 5, 20, 9, 0, 0),
                DataRetiradaPrevista = retirada,
                DataDevolucaoPrevista = devolucao,
                NomeCategoria = "Economico",
                Situacao = StatusReserva.CANCELADA,
                ValorEstimado = 200m
            };
        }

        private static PlataformaLocacaoLinha CriarLocacao(int id, StatusLocacao situacao, DateTime retirada, DateTime devolucaoPrevista)
        {
            return new PlataformaLocacaoLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdLocacao = id,
                IdReserva = 7,
                DataRetirada = retirada,
                DataDevolucaoPrevista = devolucaoPrevista,
                Situacao = situacao,
                ValorDiaria = 100m,
                ValorTotal = 300m
            };
        }

        private static PlataformaReservaDetalheLinha CriarDetalheReserva(int id)
        {
            return new PlataformaReservaDetalheLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdReserva = id,
                DataReserva = new DateTime(2026, 5, 20, 9, 0, 0),
                DataRetiradaPrevista = new DateTime(2026, 6, 1, 10, 0, 0),
                DataDevolucaoPrevista = new DateTime(2026, 6, 3, 10, 0, 0),
                NomeCategoria = "Economico",
                Situacao = StatusReserva.CANCELADA,
                ValorEstimado = 200m,
                AnoModelo = 2024,
                Cor = "Branca",
                Placa = PlacaSecreta
            };
        }

        private static PlataformaLocacaoDetalheLinha CriarDetalheLocacao(int id)
        {
            return new PlataformaLocacaoDetalheLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdLocacao = id,
                IdReserva = 7,
                DataRetirada = new DateTime(2026, 6, 1, 10, 0, 0),
                DataDevolucaoPrevista = new DateTime(2026, 6, 3, 10, 0, 0),
                Situacao = StatusLocacao.EM_ANDAMENTO,
                ValorDiaria = 100m,
                ValorTotal = 987.65m,
                AnoModelo = 2024,
                Cor = "Branca",
                Placa = PlacaSecreta,
                KmSaida = 1000,
                KmChegada = null
            };
        }

        private static FiltroPlataformaReservaVO FiltroReserva()
        {
            return new FiltroPlataformaReservaVO { Pagina = 1, TamanhoPagina = 20 };
        }

        private static FiltroPlataformaLocacaoVO FiltroLocacao()
        {
            return new FiltroPlataformaLocacaoVO { Pagina = 1, TamanhoPagina = 20 };
        }

        [Fact]
        public async Task ListarReservas_CodigoEDiariasVemDaRegraPronta()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            repositorio.Reservas.Add(CriarReserva(7, new DateTime(2026, 6, 1, 10, 0, 0), new DateTime(2026, 6, 3, 10, 0, 0)));
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> resposta = await servico.ListarReservasAsync(FiltroReserva());

            ReturnPlataformaReservaLinhaVO item = resposta.Itens.Single();
            Assert.Equal(RegrasReserva.FormateCodigoReserva(7), item.Codigo);
            Assert.Equal(2, item.Diarias);
        }

        /// <summary>Total zero: a listagem nao e chamada e a pagina sai vazia.</summary>
        [Fact]
        public async Task ListarReservas_TotalZero_NaoChamaAListagem()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> resposta = await servico.ListarReservasAsync(FiltroReserva());

            Assert.Empty(resposta.Itens);
            Assert.Equal(0, resposta.Total);
            Assert.Equal(0, repositorio.ListagensReservas);
        }

        /// <summary>Relogio que avanca a cada leitura: o servico le Agora uma vez no pedido e a consulta recebe esse mesmo valor.</summary>
        [Fact]
        public async Task ListarLocacoes_LeAgoraUmaVezERepassaOMesmoValorAoRepositorio()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            FakeRelogioQueAvanca relogio = new FakeRelogioQueAvanca(Agora);
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), relogio);

            await servico.ListarLocacoesAsync(new FiltroPlataformaLocacaoVO { Pagina = 1, TamanhoPagina = 20 });

            Assert.Equal(1, relogio.Leituras);
            Assert.Equal(Agora, repositorio.ConsultasLocacoes.First().Agora);
        }

        /// <summary>Pagina 3 de 20 por pagina: o repositorio recebe o deslocamento 40 e a quantidade 20.</summary>
        [Fact]
        public async Task ListarReservas_RepassaDeslocamentoEQuantidadeDaPagina()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            await servico.ListarReservasAsync(new FiltroPlataformaReservaVO { Pagina = 3, TamanhoPagina = 20 });

            PlataformaReservaConsulta consulta = repositorio.ConsultasReservas.First();
            Assert.Equal(40, consulta.Deslocamento);
            Assert.Equal(20, consulta.Quantidade);
        }

        /// <summary>Situacao em aberto (ATIVA ou CONFIRMADA) sem datas: nenhum periodo chega ao repositorio nem volta na resposta.</summary>
        [Theory]
        [InlineData(StatusReserva.ATIVA)]
        [InlineData(StatusReserva.CONFIRMADA)]
        public async Task ListarReservas_SituacaoEmAbertoSemDatas_NaoAplicaPeriodo(StatusReserva situacao)
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));
            FiltroPlataformaReservaVO filtro = FiltroReserva();
            filtro.Situacao = situacao;

            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> resposta = await servico.ListarReservasAsync(filtro);

            PlataformaReservaConsulta consulta = repositorio.ConsultasReservas.First();
            Assert.Equal(situacao, consulta.Situacao);
            Assert.Null(consulta.De);
            Assert.Null(consulta.Ate);
            Assert.Null(resposta.De);
            Assert.Null(resposta.Ate);
        }

        /// <summary>Sem datas e fora de aberto, o periodo sao os ultimos dias contando hoje; o periodo aplicado volta na pagina.</summary>
        [Fact]
        public async Task ListarReservas_SemDatas_AplicaOsUltimosDiasContandoHoje()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> resposta = await servico.ListarReservasAsync(FiltroReserva());

            PlataformaReservaConsulta consulta = repositorio.ConsultasReservas.First();
            Assert.Equal(Hoje, consulta.Ate);
            Assert.Equal(Hoje.AddDays(-29), consulta.De);
            Assert.Equal(consulta.De, resposta.De);
            Assert.Equal(consulta.Ate, resposta.Ate);
        }

        /// <summary>Locacao em andamento com a devolucao prevista ja passada: a situacao exibida e ATRASADA, com o agora da consulta.</summary>
        [Fact]
        public async Task ListarLocacoes_EmAndamentoComDevolucaoPassada_ExibeAtrasada()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            repositorio.Locacoes.Add(CriarLocacao(3, StatusLocacao.EM_ANDAMENTO, new DateTime(2026, 6, 1, 10, 0, 0), new DateTime(2026, 6, 5, 10, 0, 0)));
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO> resposta = await servico.ListarLocacoesAsync(FiltroLocacao());

            Assert.Equal(StatusLocacao.ATRASADA, resposta.Itens.Single().Situacao);
            Assert.All(repositorio.ConsultasLocacoes, (PlataformaLocacaoConsulta consulta) => Assert.Equal(Agora, consulta.Agora));
        }

        /// <summary>Locacao em andamento com a devolucao ainda no futuro continua EM_ANDAMENTO.</summary>
        [Fact]
        public async Task ListarLocacoes_EmAndamentoNoPrazo_FicaEmAndamento()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            repositorio.Locacoes.Add(CriarLocacao(4, StatusLocacao.EM_ANDAMENTO, new DateTime(2026, 6, 8, 10, 0, 0), new DateTime(2026, 6, 12, 10, 0, 0)));
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO> resposta = await servico.ListarLocacoesAsync(FiltroLocacao());

            Assert.Equal(StatusLocacao.EM_ANDAMENTO, resposta.Itens.Single().Situacao);
        }

        /// <summary>Situacao em aberto nao tem limite de data: a consulta sai sem periodo.</summary>
        [Fact]
        public async Task ListarLocacoes_SituacaoEmAberto_NaoAplicaPeriodo()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));
            FiltroPlataformaLocacaoVO filtro = FiltroLocacao();
            filtro.Situacao = StatusLocacao.EM_ANDAMENTO;

            ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO> resposta = await servico.ListarLocacoesAsync(filtro);

            PlataformaLocacaoConsulta consulta = repositorio.ConsultasLocacoes.First();
            Assert.Null(consulta.De);
            Assert.Null(consulta.Ate);
            Assert.Null(resposta.De);
        }

        /// <summary>Com as duas datas informadas, vale o periodo informado e a locadora passa para a consulta.</summary>
        [Fact]
        public async Task ListarReservas_ComPeriodoELocadora_PassaOsDoisParaAConsulta()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));
            FiltroPlataformaReservaVO filtro = FiltroReserva();
            filtro.IdLocadora = 5;
            filtro.De = new DateOnly(2026, 1, 1);
            filtro.Ate = new DateOnly(2026, 1, 31);

            await servico.ListarReservasAsync(filtro);

            PlataformaReservaConsulta consulta = repositorio.ConsultasReservas.First();
            Assert.Equal(5, consulta.IdLocadora);
            Assert.Equal(new DateOnly(2026, 1, 1), consulta.De);
            Assert.Equal(new DateOnly(2026, 1, 31), consulta.Ate);
        }

        /// <summary>A locacao originada da reserva entra no detalhe com o id e a situacao ja calculada (ATRASADA).</summary>
        [Fact]
        public async Task ObterReserva_ComLocacaoOriginadaAtrasada_InformaIdESituacao()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            repositorio.DetalhesReservas.Add(7, CriarDetalheReserva(7));
            repositorio.OriginadasPorReserva.Add(7, new PlataformaLocacaoOriginadaLinha
            {
                IdLocacao = 9,
                Situacao = StatusLocacao.EM_ANDAMENTO,
                DataRetirada = new DateTime(2026, 6, 1, 10, 0, 0),
                DataDevolucaoPrevista = new DateTime(2026, 6, 3, 10, 0, 0)
            });
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            ReturnPlataformaReservaDetalheVO detalhe = await servico.ObterReservaAsync(7);

            Assert.Equal(9, detalhe.IdLocacaoOriginada);
            Assert.Equal(StatusLocacao.ATRASADA, detalhe.SituacaoLocacaoOriginada);
            Assert.Equal(PlacaSecreta, detalhe.Placa);
        }

        /// <summary>Reserva sem locacao: o detalhe sai sem locacao originada.</summary>
        [Fact]
        public async Task ObterReserva_SemLocacao_NaoInformaOriginada()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            repositorio.DetalhesReservas.Add(8, CriarDetalheReserva(8));
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), new FakeLogService(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            ReturnPlataformaReservaDetalheVO detalhe = await servico.ObterReservaAsync(8);

            Assert.Null(detalhe.IdLocacaoOriginada);
        }

        /// <summary>
        /// Reserva inexistente: 404 com a mensagem da reserva, e o unico registro e a linha NAO_ENCONTRADA com operador e id 42
        /// (igualdade com o texto do registro, nao so um trecho). A linha nao leva nada alem disso.
        /// </summary>
        [Fact]
        public async Task ObterReserva_Inexistente_Responde404ERegistraSoOId()
        {
            FakeLogService log = new FakeLogService();
            PlataformaAluguelService servico = new PlataformaAluguelService(new FakePlataformaAluguelRepository(), CriarMapper(), log, ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => servico.ObterReservaAsync(IdReservaInexistente));

            Assert.Equal(ConstantsMessage.ErroReservaNaoEncontrada, excecao.Message);
            string esperado = string.Format(ConstantsMessage.LogPlataformaReservaNaoEncontrada, ContextoEmpresaDeTeste.IdFuncionarioPadrao, IdReservaInexistente);
            Assert.Equal(new List<string> { esperado }, log.Snapshot());
        }

        /// <summary>
        /// Locacao inexistente: 404 com a mensagem da locacao, e o unico registro e a linha NAO_ENCONTRADA com operador e id 43
        /// (igualdade com o texto do registro, nao so um trecho). A linha nao leva nada alem disso.
        /// </summary>
        [Fact]
        public async Task ObterLocacao_Inexistente_Responde404ComAMensagemDaLocacao()
        {
            FakeLogService log = new FakeLogService();
            PlataformaAluguelService servico = new PlataformaAluguelService(new FakePlataformaAluguelRepository(), CriarMapper(), log, ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => servico.ObterLocacaoAsync(IdLocacaoInexistente));

            Assert.Equal(ConstantsMessage.ErroLocacaoNaoEncontrada, excecao.Message);
            string esperado = string.Format(ConstantsMessage.LogPlataformaLocacaoNaoEncontrada, ContextoEmpresaDeTeste.IdFuncionarioPadrao, IdLocacaoInexistente);
            Assert.Equal(new List<string> { esperado }, log.Snapshot());
        }

        /// <summary>
        /// O registro do detalhe de locacao e exatamente a linha DETALHE com operador e id (sem placa e sem valor). O valor do
        /// fake e 987,65: procura-se pelos digitos "987", que nao aparecem em nenhum id, para nao depender da cultura.
        /// </summary>
        [Fact]
        public async Task ObterLocacao_RegistroNaoLevaPlacaNemValor()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            repositorio.DetalhesLocacoes.Add(3, CriarDetalheLocacao(3));
            FakeLogService log = new FakeLogService();
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), log, ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            ReturnPlataformaLocacaoDetalheVO detalhe = await servico.ObterLocacaoAsync(3);

            Assert.Equal(PlacaSecreta, detalhe.Placa);
            Assert.Equal(1000, detalhe.KmSaida);
            List<string> entradas = log.Snapshot();
            string esperado = string.Format(ConstantsMessage.LogPlataformaLocacaoDetalhe, ContextoEmpresaDeTeste.IdFuncionarioPadrao, 3);
            Assert.Equal(new List<string> { esperado }, entradas);
            Assert.DoesNotContain(entradas, (string entrada) => entrada.Contains(PlacaSecreta, StringComparison.Ordinal));
            Assert.DoesNotContain(entradas, (string entrada) => entrada.Contains(DigitosValorLocacao, StringComparison.Ordinal));
        }

        /// <summary>
        /// O registro do detalhe de reserva e exatamente a linha DETALHE com operador e id, sem placa e sem valor estimado (654,32,
        /// procurado pelos digitos "654").
        /// </summary>
        [Fact]
        public async Task ObterReserva_RegistroNaoLevaPlacaNemValor()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            PlataformaReservaDetalheLinha linha = CriarDetalheReserva(7);
            linha.ValorEstimado = 654.32m;
            repositorio.DetalhesReservas.Add(7, linha);
            FakeLogService log = new FakeLogService();
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), log, ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            ReturnPlataformaReservaDetalheVO detalhe = await servico.ObterReservaAsync(7);

            Assert.Equal(PlacaSecreta, detalhe.Placa);
            List<string> entradas = log.Snapshot();
            string esperado = string.Format(ConstantsMessage.LogPlataformaReservaDetalhe, ContextoEmpresaDeTeste.IdFuncionarioPadrao, 7);
            Assert.Equal(new List<string> { esperado }, entradas);
            Assert.DoesNotContain(entradas, (string entrada) => entrada.Contains(PlacaSecreta, StringComparison.Ordinal));
            Assert.DoesNotContain(entradas, (string entrada) => entrada.Contains(DigitosValorReserva, StringComparison.Ordinal));
        }

        /// <summary>
        /// O registro da listagem de locacoes e exatamente a linha LISTAR (operador, TODAS, NENHUM, pagina, itens e total). Os
        /// valores da linha (987,65 e 654,32) nao aparecem em nenhuma entrada.
        /// </summary>
        [Fact]
        public async Task ListarLocacoes_RegistroTraz_SoContagensEFiltros_SemValorNemPlaca()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            PlataformaLocacaoLinha linha = CriarLocacao(3, StatusLocacao.EM_ANDAMENTO, new DateTime(2026, 6, 8, 10, 0, 0), new DateTime(2026, 6, 12, 10, 0, 0));
            linha.ValorTotal = 987.65m;
            linha.ValorDiaria = 654.32m;
            repositorio.Locacoes.Add(linha);
            FakeLogService log = new FakeLogService();
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), log, ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            await servico.ListarLocacoesAsync(FiltroLocacao());

            List<string> entradas = log.Snapshot();
            string esperado = string.Format(
                ConstantsMessage.LogPlataformaLocacoesListar,
                ContextoEmpresaDeTeste.IdFuncionarioPadrao,
                ConstantsValues.LocadoraTodasNoRegistro,
                ConstantsValues.FiltroRegistroNenhum,
                1,
                1,
                1);
            Assert.Equal(new List<string> { esperado }, entradas);
            Assert.DoesNotContain(entradas, (string entrada) => entrada.Contains(DigitosValorLocacao, StringComparison.Ordinal));
            Assert.DoesNotContain(entradas, (string entrada) => entrada.Contains("654", StringComparison.Ordinal));
            Assert.DoesNotContain(entradas, (string entrada) => entrada.Contains(PlacaSecreta, StringComparison.Ordinal));
        }

        /// <summary>
        /// O registro da listagem de reservas e exatamente a linha LISTAR (operador, TODAS, NENHUM, pagina, itens e total). O valor
        /// estimado da linha (654,32) nao aparece em nenhuma entrada.
        /// </summary>
        [Fact]
        public async Task ListarReservas_RegistroTraz_SoContagensEFiltros_SemValorNemPlaca()
        {
            FakePlataformaAluguelRepository repositorio = new FakePlataformaAluguelRepository();
            PlataformaReservaLinha linha = CriarReserva(7, new DateTime(2026, 6, 1, 10, 0, 0), new DateTime(2026, 6, 3, 10, 0, 0));
            linha.ValorEstimado = 654.32m;
            repositorio.Reservas.Add(linha);
            FakeLogService log = new FakeLogService();
            PlataformaAluguelService servico = new PlataformaAluguelService(repositorio, CriarMapper(), log, ContextoEmpresaDeTeste.Criar(), new FakeRelogio(Agora));

            await servico.ListarReservasAsync(FiltroReserva());

            List<string> entradas = log.Snapshot();
            string esperado = string.Format(
                ConstantsMessage.LogPlataformaReservasListar,
                ContextoEmpresaDeTeste.IdFuncionarioPadrao,
                ConstantsValues.LocadoraTodasNoRegistro,
                ConstantsValues.FiltroRegistroNenhum,
                1,
                1,
                1);
            Assert.Equal(new List<string> { esperado }, entradas);
            Assert.DoesNotContain(entradas, (string entrada) => entrada.Contains(DigitosValorReserva, StringComparison.Ordinal));
            Assert.DoesNotContain(entradas, (string entrada) => entrada.Contains(PlacaSecreta, StringComparison.Ordinal));
        }
    }
}
