using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using System.Globalization;
using System.Text.Json.Nodes;
using Xunit;

namespace AutoVia.Tests.Postgres.Encerramento
{
    /// <summary>
    /// Encerramento da locacao em PostgreSQL real (LocacaoRepository.EncerrarAtomicamenteAsync): a cobranca que faltava casa pelo
    /// identificador do pagamento da apuracao. Provas: apuracao com ligacao em aberto reaproveita a propria cobranca; valor relido do
    /// pagamento ligado diferente do total recusa sem gravar; encerramento repetido nao cria nem quita de novo; apuracao sem ligacao
    /// trata a paga de mesmo valor como a da apuracao. A espera real de trava e o contexto rastreado estao em EncerramentoDevolucaoPgTests.
    /// As leituras de conferencia usam o contexto da locadora da locacao. So roda com AUTOVIA_TESTE_PG_CONEXAO.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class EncerramentoCobrancaFaltantePgTests
    {
        private const decimal ValorFaltante = 300m;
        private const int KmChegada = 30100;
        private static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);
        private static readonly string TrechoFixoCasamentoPorValor = ConstantsMessage.LogDevolucaoCasamentoPorValor.Substring(0, ConstantsMessage.LogDevolucaoCasamentoPorValor.IndexOf('{'));

        /// <summary>Locacao EM_ANDAMENTO com apuracao SEM ligacao a pagamento (apuracao anterior a ligacao) e a locadora dela.</summary>
        private sealed record Preparado(CenarioPostgres Cenario, int IdLocadora, int IdLocacao, int IdVeiculo, int IdAtendente);

        [FatoPostgres]
        public async Task ApuracaoComLigacaoEmAbertoReaproveitaENaoCriaASegunda()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            Preparado p = await PrepararAsync(cenario);
            EncerramentoRegistro registro = RegistroFaltante(p, false);
            int idOutroPedido = await PagamentoAsync(p, ValorFaltante, StatusPagamento.PENDENTE);
            await VincularApuracaoAsync(p, idOutroPedido);

            ResultadoEncerramento resultado = await EncerrarAsync(p, registro);

            Assert.True(resultado.Criada);
            Assert.Equal(idOutroPedido, resultado.IdPagamentoCobrancaFaltante);
            Assert.Equal(1, await ContarCobrancasExtrasAsync(p));
            Assert.Empty(LinhasDeCasamento(p));
        }

        [FatoPostgres]
        public async Task ValorRelidoDoPagamentoLigadoDiferenteDoTotalRecusaSemGravar()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            Preparado p = await PrepararAsync(cenario);
            EncerramentoRegistro registro = RegistroFaltante(p, true);
            int idVinculado = await PagamentoAsync(p, ValorFaltante, StatusPagamento.PENDENTE);
            await VincularApuracaoAsync(p, idVinculado);
            await AlterarValorPorForaAsync(p, idVinculado, 120m);

            BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => EncerrarAsync(p, registro));

            Assert.Equal(ConstantsMessage.ErroApuracaoCobrancasExtrasConflito, erro.Message);
            Assert.Equal(120m, await LerValorAsync(p, idVinculado));
            Assert.Equal(StatusPagamento.PENDENTE, await LerStatusAsync(p, idVinculado));
            Assert.Equal(StatusLocacao.EM_ANDAMENTO, await LerStatusLocacaoAsync(p));
            Assert.Equal(1, await ContarCobrancasExtrasAsync(p));
        }

        [FatoPostgres]
        public async Task EncerramentoRepetidoComLocacaoJaFinalizada_NaoCriaNemQuitaDeNovo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            Preparado p = await PrepararAsync(cenario);
            EncerramentoRegistro registro = RegistroFaltante(p, false);

            ResultadoEncerramento primeiro = await EncerrarAsync(p, registro);
            ResultadoEncerramento repetido = await EncerrarAsync(p, registro);

            Assert.True(primeiro.Criada);
            Assert.False(repetido.Criada);
            Assert.Equal(primeiro.IdPagamentoCobrancaFaltante, await LerIdCobrancaApuracaoAsync(p));
            Assert.Equal(1, await ContarCobrancasExtrasAsync(p));
        }

        [FatoPostgres]
        public async Task ApuracaoSemLigacaoComPagaDeMesmoValor_TrataAPagaComoADaApuracaoELiga()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            Preparado p = await PrepararAsync(cenario);
            EncerramentoRegistro registro = RegistroFaltante(p, false);
            int idPaga = await PagamentoAsync(p, ValorFaltante, StatusPagamento.PAGO);

            ResultadoEncerramento resultado = await EncerrarAsync(p, registro);

            Assert.True(resultado.Criada);
            Assert.Equal(idPaga, resultado.IdPagamentoCobrancaFaltante);
            Assert.Equal(1, await ContarCobrancasExtrasAsync(p));
            Assert.Equal(idPaga, await LerIdCobrancaApuracaoAsync(p));
            string esperado = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogDevolucaoCasamentoPorValor, p.IdLocacao, idPaga);
            List<RegistroCapturado> linhas = LinhasDeCasamento(p);
            Assert.Single(linhas);
            Assert.EndsWith(esperado, linhas[0].Mensagem, StringComparison.Ordinal);
        }

        [FatoPostgres]
        public async Task ApuracaoComLigacaoEmAbertoAPagaSemLigacaoDoMesmoValorNaoSubstitui()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            Preparado p = await PrepararAsync(cenario);
            EncerramentoRegistro registro = RegistroFaltante(p, false);
            int idLigada = await PagamentoAsync(p, ValorFaltante, StatusPagamento.PENDENTE);
            await VincularApuracaoAsync(p, idLigada);
            await PagamentoAsync(p, ValorFaltante, StatusPagamento.PAGO);

            ResultadoEncerramento resultado = await EncerrarAsync(p, registro);

            Assert.True(resultado.Criada);
            Assert.Equal(idLigada, resultado.IdPagamentoCobrancaFaltante);
            Assert.Equal(2, await ContarCobrancasExtrasAsync(p));
            Assert.Equal(idLigada, await LerIdCobrancaApuracaoAsync(p));
        }

        [FatoPostgres]
        public async Task ApuracaoSemObjetoResultado_EncerraSemErroECriaACobrancaSemLigacao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            Preparado p = await PrepararAsync(cenario, "{}");
            EncerramentoRegistro registro = RegistroFaltante(p, false);

            ResultadoEncerramento resultado = await EncerrarAsync(p, registro);

            Assert.True(resultado.Criada);
            Assert.NotNull(resultado.IdPagamentoCobrancaFaltante);
            Assert.Equal(1, await ContarCobrancasExtrasAsync(p));
            Assert.Empty(LinhasDeCasamento(p));
        }

        /// <summary>Locadora, categoria, veiculo LOCADO, locacao EM_ANDAMENTO, vistorias, configuracao e apuracao (snapshot informado; sem ligacao por padrao).</summary>
        private static async Task<Preparado> PrepararAsync(CenarioPostgres cenario, string snapshot = "{\"Resultado\":{\"IdPagamentoLancado\":null}}")
        {
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            DateTime agora = cenario.Relogio.Agora;
            int idVeiculo;
            int idLocacao;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idVeiculo = await Semente.VeiculoAsync(db, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9301), StatusVeiculo.LOCADO, null, agora);
                idLocacao = await Semente.LocacaoEmAndamentoAsync(db, idVeiculo, mundo.IdClienteA1, mundo.IdAtendenteA, agora);
                ConfiguracaoCobrancaExtra configuracao = new ConfiguracaoCobrancaExtra
                {
                    IdEmpresa = mundo.IdLocadoraA, IdCategoria = mundo.IdCategoria, Versao = 1, BaseFranquia = ConstantsMessage.CobrancasExtrasTotal,
                    FranquiaKm = 50, ValorKmExcedente = 2m, ValorTanqueCompleto = 200m, ToleranciaAtrasoMinutos = 30,
                    UnidadeAtraso = ConstantsMessage.CobrancasExtrasHora, FracionamentoAtraso = ConstantsMessage.CobrancasExtrasProporcional,
                    ValorUnidadeAtraso = 20m, BaseAvarias = ConstantsMessage.CobrancasExtrasEstimativaVistoria, CreatedAt = agora, UpdatedAt = agora
                };
                db.ConfiguracoesCobrancasExtras.Add(configuracao);
                await db.SaveChangesAsync();
                Vistoria entrada = NovaVistoria(agora, idLocacao, mundo.IdAtendenteA, TipoVistoria.ENTRADA);
                Vistoria saida = NovaVistoria(agora, idLocacao, mundo.IdAtendenteA, TipoVistoria.SAIDA);
                db.Vistorias.AddRange(entrada, saida);
                await db.SaveChangesAsync();
                db.ApuracoesCobrancasExtras.Add(new ApuracaoCobrancaExtra
                {
                    IdLocacao = idLocacao, IdConfiguracao = configuracao.IdConfiguracao, VersaoConfiguracao = 1,
                    IdVistoriaEntrada = entrada.IdVistoria, IdVistoriaSaida = saida.IdVistoria, IdFuncionario = mundo.IdAtendenteA,
                    DataHora = agora, VersaoSnapshot = 1, Total = ValorFaltante, SnapshotJson = snapshot,
                    CreatedAt = agora, UpdatedAt = agora
                });
                await db.SaveChangesAsync();
            }

            return new Preparado(cenario, mundo.IdLocadoraA, idLocacao, idVeiculo, mundo.IdAtendenteA);
        }

        private static Vistoria NovaVistoria(DateTime agora, int idLocacao, int idFuncionario, TipoVistoria tipo)
        {
            return new Vistoria
            {
                IdLocacao = idLocacao, IdFuncionario = idFuncionario, Tipo = tipo, DataHora = agora, KmRegistrado = KmChegada - 100,
                ComparacaoRealizada = false, CreatedAt = agora, UpdatedAt = agora
            };
        }

        private static EncerramentoRegistro RegistroFaltante(Preparado p, bool retida)
        {
            DateTime agora = p.Cenario.Relogio.Agora;
            EncerramentoRegistro registro = new EncerramentoRegistro
            {
                IdLocacao = p.IdLocacao, IdVeiculo = p.IdVeiculo, DataDevolucaoEfetiva = agora, KmChegada = KmChegada, ValorTotal = ValorFaltante,
                Agora = agora, Hoje = DateOnly.FromDateTime(agora), LancarCobrancaFaltante = true, ValorCobrancaFaltante = ValorFaltante,
                CobrancaFaltanteRetida = retida, LancarDiaria = false, ValorDiaria = 0m
            };
            return registro;
        }

        /// <summary>Linhas do log real que anunciam o casamento por valor. O LogService grava "[origem] mensagem", entao confere-se o trecho fixo da constante.</summary>
        private static List<RegistroCapturado> LinhasDeCasamento(Preparado p)
        {
            List<RegistroCapturado> todas = p.Cenario.Fabrica.Log.Snapshot();
            return todas.Where(x => x.Mensagem.Contains(TrechoFixoCasamentoPorValor, StringComparison.Ordinal)).ToList();
        }

        /// <summary>Encerra pelo repositorio real, com o contexto da locadora da locacao (escopo ligado) e o log real capturado pela fabrica.</summary>
        private static async Task<ResultadoEncerramento> EncerrarAsync(Preparado p, EncerramentoRegistro registro)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.IdLocadora);
            using LoggerFactory fabricaDeLog = new LoggerFactory(new List<ILoggerProvider> { p.Cenario.Fabrica.Log });
            LocacaoRepository repositorio = new LocacaoRepository(db, new LogService(new Logger<LogService>(fabricaDeLog)));
            ResultadoEncerramento resultado = await repositorio.EncerrarAtomicamenteAsync(registro);
            return resultado;
        }

        private static async Task<int> PagamentoAsync(Preparado p, decimal valor, StatusPagamento status)
        {
            DateTime agora = p.Cenario.Relogio.Agora;
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.IdLocadora);
            Pagamento pagamento = new Pagamento
            {
                IdLocacao = p.IdLocacao, IdVenda = null, Tipo = TipoPagamento.COBRANCA_EXTRA, Valor = valor, Status = status,
                DataVencimento = DateOnly.FromDateTime(agora), CreatedAt = agora, UpdatedAt = agora
            };
            if (status == StatusPagamento.PAGO)
            {
                pagamento.DataPagamento = DateOnly.FromDateTime(agora);
                pagamento.Forma = ConstantsValues.FormaCartao;
            }
            db.Pagamentos.Add(pagamento);
            await db.SaveChangesAsync();
            return pagamento.IdPagamento;
        }

        /// <summary>Grava na apuracao o identificador do pagamento lancado, como o encerramento faz depois de criar a cobranca.</summary>
        private static async Task VincularApuracaoAsync(Preparado p, int idPagamento)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.IdLocadora);
            ApuracaoCobrancaExtra apuracao = await db.ApuracoesCobrancasExtras.SingleAsync(x => x.IdLocacao == p.IdLocacao);
            JsonObject raiz = JsonNode.Parse(apuracao.SnapshotJson)!.AsObject();
            raiz["Resultado"]!.AsObject()["IdPagamentoLancado"] = JsonValue.Create(idPagamento);
            apuracao.SnapshotJson = raiz.ToJsonString();
            await db.SaveChangesAsync();
        }

        private static async Task AlterarValorPorForaAsync(Preparado p, int idPagamento, decimal valor)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.IdLocadora);
            Pagamento pagamento = await db.Pagamentos.SingleAsync(x => x.IdPagamento == idPagamento);
            pagamento.Valor = valor;
            await db.SaveChangesAsync();
        }

        private static async Task<int> ContarCobrancasExtrasAsync(Preparado p)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.IdLocadora);
            return await db.Pagamentos.CountAsync(x => x.IdLocacao == p.IdLocacao && x.Tipo == TipoPagamento.COBRANCA_EXTRA);
        }

        private static async Task<decimal> LerValorAsync(Preparado p, int idPagamento)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.IdLocadora);
            return (await db.Pagamentos.AsNoTracking().SingleAsync(x => x.IdPagamento == idPagamento)).Valor;
        }

        private static async Task<StatusPagamento> LerStatusAsync(Preparado p, int idPagamento)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.IdLocadora);
            return (await db.Pagamentos.AsNoTracking().SingleAsync(x => x.IdPagamento == idPagamento)).Status;
        }

        private static async Task<StatusLocacao> LerStatusLocacaoAsync(Preparado p)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.IdLocadora);
            return (await db.Locacoes.AsNoTracking().SingleAsync(x => x.IdLocacao == p.IdLocacao)).Status;
        }

        /// <summary>Identificador do pagamento gravado na apuracao (ligacao com a cobranca da apuracao).</summary>
        private static async Task<int?> LerIdCobrancaApuracaoAsync(Preparado p)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.IdLocadora);
            string snapshot = await db.ApuracoesCobrancasExtras.AsNoTracking().Where(x => x.IdLocacao == p.IdLocacao).Select(x => x.SnapshotJson).SingleAsync();
            JsonObject raiz = JsonNode.Parse(snapshot)!.AsObject();
            return raiz["Resultado"]!.AsObject()["IdPagamentoLancado"]?.GetValue<int>();
        }
    }
}
