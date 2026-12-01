using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Communication.Pix;
using AutoVia.Integrations.Entities;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Pix;
using AutoVia.Integrations.Services;
using AutoVia.Tests.Fakes;
using FluentValidation;
using Microsoft.Extensions.Caching.Memory;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Tests.Cobranca
{
    /// <summary>
    /// Fluxo do aviso do Mercado Pago (PagamentoWebhookService; P7-BE-03, RF-33) com fakes: integracao PAGAMENTO em memoria
    /// (FakeIntegrationRepository, resolvedor real), gateway de consulta, repositorio de cobrancas, relogio e log. Prova a ordem
    /// (assinatura antes de qualquer consulta e da baixa), cada decisao da baixa, os 502 com texto fixo sem o nome da chave, os
    /// 400 do data.id e o log sem dado sensivel. O SQL da trava e provado em PagamentoConsultasSqlTests; a corrida real no
    /// PostgreSQL fica para o roteiro manual.
    /// </summary>
    public class PagamentoWebhookServiceTests
    {
        private const string SegredoDeTeste = "segredo-de-teste-inventado-123";
        private const string IdProvedor = "123456789";
        private const string OutroIdProvedor = "987654321";
        private const string IdTransacaoDiferente = "ID-ANTIGO-PIX";
        private const string ReferenciaDaCobranca = "PAG-12";
        private const string ReferenciaComSufixo = "PAG-12-20261130101500";
        private const string ReferenciaDeOutroPagamento = "PAG-99";
        private const string ReferenciaCaucao = "CAUCAO-RES-9";
        private const string ReferenciaDeOutroSistema = "OUTRO-SISTEMA-1";
        private const string RequestIdDoTeste = "req-teste-1";
        private const string TsDoTeste = "1798761600";
        private const string TipoReembolso = "refund";
        private const string TipoEmMaiusculas = "PAYMENT";
        private const string DataIdAbc = "abc";
        private const string DataIdComVirgula = "1,2";
        private const string DataIdComVinteEUmDigitos = "123456789012345678901";
        private const string ValorMarcadorNaoDefinido = ConstantsValues.MarcadorValorNaoDefinido;
        private const string DataIdAlheio = "999";
        private const string AssinaturaComSegredoAlheio = "segredo-trocado-por-outro-123";
        private const string ValorV1Zerado = "0000000000000000000000000000000000000000000000000000000000000000";
        private const string FormatoAssinatura = "{0}={1},{2}={3}";
        private const string FormatoV1 = "{0}={1}";
        private const string DataIdDeEmenda = "123456789;ts:1742505638";
        private const string SegredoDoVetorDoContrato = "segredo-de-teste-webhook";
        private const string ManifestoAssinadoDoOutroAviso = "id:123456789;ts:1742505638;";
        private const string V1DoManifestoAssinadoDoOutroAviso = "fe9295817d1742c79bedd91f66c5ef5a88a124544b4224fccd1e7ff751ca47ff";
        private const string TsComLetra = "1798x61600";
        private const string CopiaEColaSecreta = "00020126COPIA-SECRETA-DO-PIX";
        private const string QrSecreto = "QR-BASE64-SECRETO";
        private const string NomePagador = "Maria Souza";
        private const string EmailPagador = "maria@exemplo.com";
        private const string CpfPagador = "12345678901";
        private const int IdCobranca = 12;
        private const int IdClienteDoTeste = 7;
        private const int IdLocacaoDaCobranca = 1;
        private const int IdCobrancaDeOutroPagamento = 99;
        private const decimal ValorDaCobranca = 395.60m;
        private static readonly DateTime Agora = new DateTime(2026, 11, 30, 10, 0, 0);
        private static readonly DateTime PagoEmDoTeste = new DateTime(2026, 11, 30, 9, 15, 0);

        /// <summary>Cenario com integracao PAGAMENTO em memoria: o segredo informado (nulo = chave ausente) e o resto de fakes.</summary>
        private sealed class Cenario
        {
            public Cenario(string? segredo = SegredoDeTeste)
            {
                Log = new FakeLogService();
                Integracoes = new FakeIntegrationRepository();
                Integracoes.Add(CriarIntegracao(segredo));
                Resolver = new IntegrationResolver(Integracoes, new MemoryCache(new MemoryCacheOptions()), Log);
                Gateway = new FakePixGateway { Agora = Agora };
                Repositorio = new FakePagamentoRepository();
                Relogio = new FakeRelogio(Agora);
                Servico = new PagamentoWebhookService(Repositorio, Gateway, Resolver, Relogio, Log);
            }

            public FakeLogService Log { get; }

            public FakeIntegrationRepository Integracoes { get; }

            public IntegrationResolver Resolver { get; }

            public FakePixGateway Gateway { get; }

            public FakePagamentoRepository Repositorio { get; }

            public FakeRelogio Relogio { get; }

            public PagamentoWebhookService Servico { get; }
        }

        private static Integration CriarIntegracao(string? segredo)
        {
            Integration integration = new Integration
            {
                IdIntegration = 1,
                Codigo = ConstantsIntegration.Pagamento,
                Nome = "Pagamento",
                Ambiente = AmbienteIntegracao.PRODUCAO,
                BaseUrl = "https://sandbox.exemplo.com.br",
                TimeoutMs = 15000,
                Ativo = true
            };

            if (segredo != null)
            {
                integration.Settings.Add(new IntegrationSetting { Chave = ConstantsWebhookPix.ChaveWebhookSecret, Valor = segredo, Protegido = true });
            }

            return integration;
        }

        /// <summary>Semeia a cobranca PIX de uma locacao do cliente, com o id do provedor gravado (ou o que o teste informar).</summary>
        private static Pagamento SemearCobranca(FakePagamentoRepository repositorio, StatusPagamento status = StatusPagamento.PENDENTE, string? idTransacao = IdProvedor, TipoPagamento tipo = TipoPagamento.DIARIA)
        {
            Cliente cliente = new Cliente { IdCliente = IdClienteDoTeste, Nome = NomePagador, Cpf = CpfPagador, Email = EmailPagador };
            Locacao locacao = new Locacao { IdLocacao = IdLocacaoDaCobranca, IdCliente = IdClienteDoTeste, Cliente = cliente, Veiculo = new Veiculo { Marca = "Fiat", Modelo = "Toro" } };
            repositorio.Locacoes.Add(locacao);

            Pagamento cobranca = new Pagamento
            {
                IdPagamento = IdCobranca,
                IdLocacao = locacao.IdLocacao,
                Tipo = tipo,
                Valor = ValorDaCobranca,
                DataVencimento = new DateOnly(2026, 11, 22),
                Status = status,
                IdTransacao = idTransacao,
                Locacao = locacao
            };
            repositorio.Pagamentos.Add(cobranca);

            return cobranca;
        }

        /// <summary>Resposta do provedor para a consulta: status, referencia, valor e data de aprovacao, com o copia e cola e o QR que nunca vao para o log.</summary>
        private static PixCobrancaResultado Resultado(PixStatusCobranca status = PixStatusCobranca.PAGA, string referencia = ReferenciaDaCobranca, decimal valor = ValorDaCobranca, bool semDataDeAprovacao = false, string identificador = IdProvedor)
        {
            return new PixCobrancaResultado
            {
                IdentificadorProvedor = identificador,
                ReferenciaExterna = referencia,
                Valor = valor,
                Status = status,
                PagoEm = semDataDeAprovacao ? null : PagoEmDoTeste,
                CopiaECola = CopiaEColaSecreta,
                QrCodeBase64 = QrSecreto
            };
        }

        /// <summary>Assinatura do teste: o HMAC do manifesto (com o data.id e o x-request-id) pelo segredo de teste, como o Mercado Pago manda.</summary>
        private static string Assinatura(string? dataId, string? requestId = RequestIdDoTeste, string segredo = SegredoDeTeste)
        {
            AssinaturaWebhookMercadoPago.PartesAssinatura partes = new AssinaturaWebhookMercadoPago.PartesAssinatura(TsDoTeste, string.Empty, requestId);
            string manifesto = AssinaturaWebhookMercadoPago.MontarManifesto(partes, dataId);
            string v1 = HmacSignature.ComputeHex(manifesto, segredo);

            return string.Format(CultureInfo.InvariantCulture, FormatoAssinatura, ConstantsWebhookPix.ParTs, TsDoTeste, ConstantsWebhookPix.ParV1, v1);
        }

        private static Task ProcessarAsync(Cenario cenario, string? xSignature, string? xRequestId, string? dataId, string? tipo = ConstantsValues.TipoAvisoPagamento)
        {
            return cenario.Servico.ProcessarAvisoMercadoPagoAsync(xSignature, xRequestId, dataId, tipo);
        }

        /// <summary>Aviso valido para a cobranca do teste: assinatura conferida, data.id do provedor e tipo payment.</summary>
        private static Task ProcessarAvisoValidoAsync(Cenario cenario)
        {
            return ProcessarAsync(cenario, Assinatura(IdProvedor), RequestIdDoTeste, IdProvedor);
        }

        private static string Formatada(string modelo, params object[] argumentos)
        {
            return string.Format(CultureInfo.InvariantCulture, modelo, argumentos);
        }

        private static bool Registrou(FakeLogService log, string trecho)
        {
            return log.Entries.Any(entrada => entrada.Contains(trecho, StringComparison.Ordinal));
        }

        /// <summary>Verdadeiro quando o trecho foi gravado como ERRO (Write), e nao so como informacao (WriteInfo).</summary>
        private static bool RegistrouComoErro(FakeLogService log, string trecho)
        {
            return log.Erros.Any(entrada => entrada.Contains(trecho, StringComparison.Ordinal));
        }

        // --- Decisao da baixa (cobranca gravada ou nao) ---

        [Fact]
        public async Task AvisoValido_BaixaACobrancaComPixEADataDaAprovacao()
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            await ProcessarAvisoValidoAsync(cenario);

            DateOnly? dataEsperada = DateOnly.FromDateTime(PagoEmDoTeste);
            Assert.Equal(StatusPagamento.PAGO, cobranca.Status);
            Assert.Equal(ConstantsValues.FormaPix, cobranca.Forma);
            Assert.Equal(dataEsperada, cobranca.DataPagamento);
            Assert.Equal(1, cenario.Repositorio.BaixasPorAviso);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoBaixado, IdCobranca, IdProvedor)));
        }

        [Fact]
        public async Task AvisoValido_ReferenciaComSufixoDeValidade_TambemBaixa()
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado(referencia: ReferenciaComSufixo);

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(StatusPagamento.PAGO, cobranca.Status);
        }

        /// <summary>
        /// PIX recuperado (C2, 30/11/2026): a cobranca ficou com o PIX novo (id_transacao = identificador do PIX novo) e o provedor
        /// devolve a referencia PAG-{id}-C{identificador do PIX cancelado}. O aviso desse PIX novo baixa a cobranca.
        /// </summary>
        [Fact]
        public async Task AvisoValido_PixRecuperadoComReferenciaComSufixoC_TambemBaixa()
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio, idTransacao: OutroIdProvedor);
            const string referenciaDoPixRecuperado = "PAG-12-C123456789";
            Assert.Equal(referenciaDoPixRecuperado, RegrasPagamento.ReferenciaDoPixCancelado(IdCobranca, IdProvedor));
            cenario.Gateway.RespostaConsulta = _ => Resultado(referencia: referenciaDoPixRecuperado, identificador: OutroIdProvedor);

            await ProcessarAsync(cenario, Assinatura(OutroIdProvedor), RequestIdDoTeste, OutroIdProvedor);

            Assert.Equal(StatusPagamento.PAGO, cobranca.Status);
            Assert.Equal(1, cenario.Repositorio.BaixasPorAviso);
            Assert.Empty(cenario.Log.Erros);
        }

        /// <summary>PIX recuperado de outra cobranca (PAG-99-C...) nao baixa esta cobranca (id da referencia diferente).</summary>
        [Fact]
        public async Task AvisoComReferenciaCDeOutraCobranca_NaoBaixaEsta()
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio, idTransacao: OutroIdProvedor);
            cenario.Gateway.RespostaConsulta = _ => Resultado(referencia: "PAG-99-C123456789", identificador: OutroIdProvedor);

            await ProcessarAsync(cenario, Assinatura(OutroIdProvedor), RequestIdDoTeste, OutroIdProvedor);

            Assert.Equal(StatusPagamento.PENDENTE, cobranca.Status);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoIgnorado, IdCobrancaDeOutroPagamento, OutroIdProvedor, ConstantsValues.MotivoAvisoNaoENosso)));
        }

        [Fact]
        public async Task AvisoRepetido_JaPago_NaoMudaANotaDaCobranca()
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio, StatusPagamento.PAGO);
            DateOnly? dataAnterior = new DateOnly(2026, 11, 25);
            cobranca.DataPagamento = dataAnterior;
            cobranca.Forma = ConstantsValues.FormaCartao;
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(dataAnterior, cobranca.DataPagamento);
            Assert.Equal(ConstantsValues.FormaCartao, cobranca.Forma);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoJaPago, IdCobranca)));
            Assert.Empty(cenario.Log.Erros);
        }

        [Fact]
        public async Task Caucao_ReferenciaDeCaucao_RespondeSemTocarNoBanco()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio, tipo: TipoPagamento.CAUCAO);
            cenario.Gateway.RespostaConsulta = _ => Resultado(referencia: ReferenciaCaucao);

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(0, cenario.Repositorio.BaixasPorAviso);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoIgnorado, ConstantsValues.MarcadorCobrancaNaoIdentificada, IdProvedor, ConstantsValues.MotivoAvisoCaucao)));
            Assert.Empty(cenario.Log.Erros);
        }

        [Fact]
        public async Task Caucao_CobrancaDeCaucaoComReferenciaPix_NaoGravaNada()
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio, tipo: TipoPagamento.CAUCAO);
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(StatusPagamento.PENDENTE, cobranca.Status);
            Assert.Equal(1, cenario.Repositorio.BaixasPorAviso);
            Assert.Empty(cenario.Log.Erros);
        }

        [Fact]
        public async Task ValorDiferente_NaoBaixaEMarcaParaTratarAMao()
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado(valor: ValorDaCobranca + 1m);

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(StatusPagamento.PENDENTE, cobranca.Status);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoDivergente, IdCobranca, IdProvedor, ConstantsValues.MotivoAvisoValorDivergente)));
        }

        [Fact]
        public async Task IdTransacaoDiferente_NaoBaixaEMarcaParaTratarAMao()
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio, idTransacao: IdTransacaoDiferente);
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(StatusPagamento.PENDENTE, cobranca.Status);
            Assert.True(RegistrouComoErro(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoDivergente, IdCobranca, IdProvedor, ConstantsValues.MotivoAvisoIdentificadorDivergente)));
        }

        [Fact]
        public async Task ReferenciaDeOutroPagamento_NaoBaixaAEstaCobranca()
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado(referencia: ReferenciaDeOutroPagamento);

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(StatusPagamento.PENDENTE, cobranca.Status);
            Assert.Equal(1, cenario.Repositorio.BaixasPorAviso);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoIgnorado, IdCobrancaDeOutroPagamento, IdProvedor, ConstantsValues.MotivoAvisoNaoENosso)));
        }

        [Fact]
        public async Task ReferenciaDeOutroSistema_NaoEncostaNoBanco()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado(referencia: ReferenciaDeOutroSistema);

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(0, cenario.Repositorio.BaixasPorAviso);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoIgnorado, ConstantsValues.MarcadorCobrancaNaoIdentificada, IdProvedor, ConstantsValues.MotivoAvisoNaoENosso)));
            Assert.Empty(cenario.Log.Erros);
        }

        [Fact]
        public async Task PagamentoDesconhecido_RespondeSemErroENaoBaixa()
        {
            Cenario cenario = new Cenario();
            cenario.Gateway.RespostaConsulta = _ => Resultado(referencia: ReferenciaDaCobranca);

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(1, cenario.Repositorio.BaixasPorAviso);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoIgnorado, IdCobranca, IdProvedor, ConstantsValues.MotivoAvisoNaoENosso)));
            Assert.Empty(cenario.Log.Erros);
        }

        [Fact]
        public async Task PagoEmNulo_UsaADataDeHojeDoRelogioERegistra()
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado(semDataDeAprovacao: true);

            await ProcessarAvisoValidoAsync(cenario);

            DateOnly? dataDeHoje = DateOnly.FromDateTime(Agora);
            Assert.Equal(StatusPagamento.PAGO, cobranca.Status);
            Assert.Equal(dataDeHoje, cobranca.DataPagamento);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoSemDataDeAprovacao, IdCobranca)));
        }

        [Theory]
        [InlineData(PixStatusCobranca.AGUARDANDO_PAGAMENTO)]
        [InlineData(PixStatusCobranca.CANCELADA)]
        [InlineData(PixStatusCobranca.OUTRO)]
        public async Task ProvedorNaoDisseAprovado_NaoBaixaERegistraOEstadoDoProvedor(PixStatusCobranca status)
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado(status: status);

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(StatusPagamento.PENDENTE, cobranca.Status);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoIgnorado, IdCobranca, IdProvedor, ConstantsValues.MotivoAvisoEstadoDoProvedor)));
            Assert.Empty(cenario.Log.Erros);
        }

        [Fact]
        public async Task ValorDiferente_RegistraComoErroNaoComoInformacao()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado(valor: ValorDaCobranca + 1m);

            await ProcessarAvisoValidoAsync(cenario);

            Assert.True(RegistrouComoErro(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoDivergente, IdCobranca, IdProvedor, ConstantsValues.MotivoAvisoValorDivergente)));
        }

        [Fact]
        public async Task BaixaNormal_RegistraSoInformacaoESemErro()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            await ProcessarAvisoValidoAsync(cenario);

            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoBaixado, IdCobranca, IdProvedor)));
            Assert.Empty(cenario.Log.Erros);
        }

        [Fact]
        public async Task CobrancaCancelada_NaoBaixaEMarcaComoDivergente()
        {
            Cenario cenario = new Cenario();
            Pagamento cobranca = SemearCobranca(cenario.Repositorio, StatusPagamento.CANCELADO);
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(StatusPagamento.CANCELADO, cobranca.Status);
            Assert.True(RegistrouComoErro(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoDivergente, IdCobranca, IdProvedor, ConstantsValues.MotivoAvisoEstadoDaCobranca)));
        }

        [Fact]
        public async Task FalhaDaBaixa_RelancaEDeixaORegistroDeErro()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Repositorio.FalharBaixaPorAviso = true;
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            await Assert.ThrowsAsync<InvalidOperationException>(() => ProcessarAvisoValidoAsync(cenario));

            Assert.True(Registrou(cenario.Log, ConstantsMessage.ErroWebhookPagamento));
        }

        // --- Provedor: nao conhece (200) ou falha (502 com texto fixo) ---

        [Theory]
        [InlineData(true)]
        [InlineData(false)]
        public async Task ProvedorNaoConhece_RespondeSemBaixaEMarcaComoIgnorado(bool naoEncontrado)
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.ExcecaoConsulta = CriarExcecaoDeNegocio(naoEncontrado);

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(0, cenario.Repositorio.BaixasPorAviso);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoIgnorado, ConstantsValues.MarcadorCobrancaNaoIdentificada, IdProvedor, ConstantsValues.MotivoAvisoProvedorNaoConhece)));
        }

        [Theory]
        [InlineData(ConstantsMessage.ErroPixProvedorIndisponivel)]
        [InlineData(ConstantsMessage.ErroPixRespostaInesperada)]
        [InlineData(ConstantsMessage.ErroPixConsultarCobranca)]
        public async Task ProvedorFalha_RespondeCom502ComTextoFixoSemBaixa(string mensagemDoGateway)
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            IntegrationException causaDoProvedor = new IntegrationException(ConstantsIntegration.Pagamento, mensagemDoGateway);
            cenario.Gateway.ExcecaoConsulta = causaDoProvedor;

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => ProcessarAvisoValidoAsync(cenario));

            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoIndisponivel, excecao.Message);
            Assert.NotNull(excecao.InnerException);
            Assert.Same(causaDoProvedor, excecao.InnerException);
            Assert.Equal(0, cenario.Repositorio.BaixasPorAviso);
        }

        // --- Segredo: ausente, vazio ou com o marcador (502 sem o nome da chave) ---

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData(ValorMarcadorNaoDefinido)]
        public async Task SegredoIndisponivel_Responde502ComTextoFixoSemONomeDaChave(string? segredo)
        {
            Cenario cenario = new Cenario(segredo);
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => ProcessarAvisoValidoAsync(cenario));

            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoIndisponivel, excecao.Message);
            Assert.DoesNotContain(ConstantsWebhookPix.ChaveWebhookSecret, excecao.Message);
            Assert.NotNull(excecao.InnerException);
            Assert.IsType<IntegrationException>(excecao.InnerException);
            // O 502 nao e registrado pelo servico: o ErrorHandlingMiddleware registra uma vez, com a cadeia (contrato A8).
            Assert.Empty(cenario.Log.Erros);
            Assert.Empty(cenario.Gateway.Consultas);
            Assert.Equal(0, cenario.Repositorio.BaixasPorAviso);
        }

        /// <summary>
        /// Contrato A8: a cadeia da excecao (o que o middleware grava) nao leva o valor do segredo, nem ts, v1 ou x-request-id.
        /// O nome da chave pode aparecer no log; o valor, nunca.
        /// </summary>
        [Fact]
        public async Task FalhaDoProvedor_CadeiaDaExcecaoNaoLevaSegredoNemAssinatura()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.ExcecaoConsulta = new IntegrationException(ConstantsIntegration.Pagamento, ConstantsMessage.ErroPixProvedorIndisponivel);
            string xSignature = Assinatura(IdProvedor);
            string v1 = xSignature.Substring(xSignature.LastIndexOf('=') + 1);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => ProcessarAsync(cenario, xSignature, RequestIdDoTeste, IdProvedor));

            string cadeia = excecao.ToString();
            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoIndisponivel, excecao.Message);
            Assert.DoesNotContain(SegredoDeTeste, cadeia);
            Assert.DoesNotContain(TsDoTeste, cadeia);
            Assert.DoesNotContain(v1, cadeia);
            Assert.DoesNotContain(RequestIdDoTeste, cadeia);
        }

        /// <summary>Contrato A10: espaco e quebra de linha no fim do segredo gravado nao derrubam a assinatura valida.</summary>
        [Theory]
        [InlineData(" ")]
        [InlineData("\r\n")]
        [InlineData("\t \n")]
        public async Task SegredoComEspacosNoFim_ConfereAAssinatura(string sufixo)
        {
            Cenario cenario = new Cenario(SegredoDeTeste + sufixo);
            Pagamento cobranca = SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            await ProcessarAvisoValidoAsync(cenario);

            Assert.Equal(StatusPagamento.PAGO, cobranca.Status);
            Assert.Equal(1, cenario.Repositorio.BaixasPorAviso);
        }

        /// <summary>
        /// Contrato A2: cancelamento pedido pelo chamador sobe sem registro de erro no log (o servico nao trata isso como falha).
        /// </summary>
        [Fact]
        public async Task CancelamentoPeloChamador_SobeSemRegistrarErro()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.ExcecaoConsulta = new OperationCanceledException();
            using CancellationTokenSource cancelamento = new CancellationTokenSource();
            cancelamento.Cancel();

            await Assert.ThrowsAnyAsync<OperationCanceledException>(() => cenario.Servico.ProcessarAvisoMercadoPagoAsync(Assinatura(IdProvedor), RequestIdDoTeste, IdProvedor, ConstantsValues.TipoAvisoPagamento, cancelamento.Token));

            Assert.Empty(cenario.Log.Erros);
        }

        // --- Assinatura: recusada antes de qualquer consulta ---

        [Fact]
        public async Task AssinaturaInvalida_NaoChamaOGatewayNemORepositorio()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado();
            string assinaturaComV1Zerado = Formatada(FormatoAssinatura, ConstantsWebhookPix.ParTs, TsDoTeste, ConstantsWebhookPix.ParV1, ValorV1Zerado);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => ProcessarAsync(cenario, assinaturaComV1Zerado, RequestIdDoTeste, IdProvedor));

            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoAssinaturaInvalida, excecao.Message);
            Assert.Empty(cenario.Gateway.Consultas);
            Assert.Equal(0, cenario.Repositorio.BaixasPorAviso);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoAssinaturaRecusada, ConstantsWebhookPix.MotivoHmac)));
        }

        [Fact]
        public async Task SegredoDeOutraLoja_NaoPassaNoHmac()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            await Assert.ThrowsAsync<UnauthorizedException>(() => ProcessarAsync(cenario, Assinatura(IdProvedor, segredo: AssinaturaComSegredoAlheio), RequestIdDoTeste, IdProvedor));

            Assert.Empty(cenario.Gateway.Consultas);
            Assert.Equal(0, cenario.Repositorio.BaixasPorAviso);
        }

        [Fact]
        public async Task DataIdTrocadoNaQuery_NaoPassaNoHmac()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);

            await Assert.ThrowsAsync<UnauthorizedException>(() => ProcessarAsync(cenario, Assinatura(DataIdAlheio), RequestIdDoTeste, IdProvedor));

            Assert.Empty(cenario.Gateway.Consultas);
        }

        [Fact]
        public async Task AssinaturaAusente_NaoLeOSegredoNemConsulta()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => ProcessarAsync(cenario, null, RequestIdDoTeste, IdProvedor));

            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoAssinaturaInvalida, excecao.Message);
            Assert.Equal(0, cenario.Integracoes.QueryCount);
            Assert.Empty(cenario.Gateway.Consultas);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoAssinaturaRecusada, ConstantsWebhookPix.MotivoAusente)));
        }

        [Fact]
        public async Task RequestIdInvalido_RecusaSemLerOSegredo()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);

            await Assert.ThrowsAsync<UnauthorizedException>(() => ProcessarAsync(cenario, Assinatura(IdProvedor), "req com espaco", IdProvedor));

            Assert.Equal(0, cenario.Integracoes.QueryCount);
            Assert.Empty(cenario.Gateway.Consultas);
        }

        // --- Tipo e data.id (depois da assinatura) ---

        [Fact]
        public async Task TipoDiferenteDePayment_RespondeSemConsultarOProvedor()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);

            await ProcessarAsync(cenario, Assinatura(IdProvedor), RequestIdDoTeste, IdProvedor, TipoReembolso);

            Assert.Empty(cenario.Gateway.Consultas);
            Assert.Equal(0, cenario.Repositorio.BaixasPorAviso);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoIgnorado, ConstantsValues.MarcadorCobrancaNaoIdentificada, IdProvedor, ConstantsValues.MotivoAvisoTipoDoAviso)));
        }

        [Fact]
        public async Task TipoEmMaiusculas_E_PagamentoEConsultado()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            await ProcessarAsync(cenario, Assinatura(IdProvedor), RequestIdDoTeste, IdProvedor, TipoEmMaiusculas);

            Assert.Single(cenario.Gateway.Consultas);
        }

        /// <summary>
        /// Contrato A3: data.id presente fora de 1 a 20 digitos (repetido, letras, 21 digitos) e 401 com o motivo FORMATO, ANTES
        /// do segredo: nada e lido nem consultado, mesmo com HMAC que confere.
        /// </summary>
        [Theory]
        [InlineData(DataIdAbc)]
        [InlineData(DataIdComVirgula)]
        [InlineData(DataIdComVinteEUmDigitos)]
        public async Task DataIdComFormatoInvalido_Responde401ComMotivoFormatoAntesDoSegredo(string dataId)
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => ProcessarAsync(cenario, Assinatura(dataId), RequestIdDoTeste, dataId));

            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoAssinaturaInvalida, excecao.Message);
            Assert.Equal(0, cenario.Integracoes.QueryCount);
            Assert.Empty(cenario.Gateway.Consultas);
            Assert.Equal(0, cenario.Repositorio.BaixasPorAviso);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoAssinaturaRecusada, ConstantsWebhookPix.MotivoFormato)));
        }

        /// <summary>
        /// Contrato A3 e A9: data.id ausente segue (o manifesto sai sem o par); com HMAC valido, o 400 do projeto, com log de
        /// informacao de texto fixo e sem erro.
        /// </summary>
        [Theory]
        [InlineData(null)]
        [InlineData("")]
        public async Task DataIdAusente_ComAssinaturaValida_Responde400ComLogDeInformacao(string? dataId)
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => ProcessarAsync(cenario, Assinatura(dataId), RequestIdDoTeste, dataId));

            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoAvisoInvalido, excecao.Errors.First().ErrorMessage);
            Assert.Empty(cenario.Gateway.Consultas);
            Assert.True(Registrou(cenario.Log, ConstantsMessage.LogWebhookPagamentoAvisoInvalido));
            Assert.Empty(cenario.Log.Erros);
        }

        /// <summary>
        /// Contrato A3: ataque de emenda. O data.id e "123456789;ts:1742505638" (sem o ponto e virgula final), sem x-request-id e
        /// sem ts. O manifesto que o servico montaria com esse valor e EXATAMENTE o manifesto assinado do outro aviso, e o HMAC
        /// conferiria (as asserções abaixo mostram a colisão). O que barra e o formato do data.id (so digitos), conferido ANTES do
        /// segredo: 401 sem ler o segredo, sem gateway e sem repositorio.
        /// </summary>
        [Fact]
        public async Task DataIdDeEmenda_ComAssinaturaDeOutroAviso_Responde401SemChamarNada()
        {
            Cenario cenario = new Cenario(SegredoDoVetorDoContrato);
            SemearCobranca(cenario.Repositorio);
            string v1DeOutroAviso = HmacSignature.ComputeHex(ManifestoAssinadoDoOutroAviso, SegredoDoVetorDoContrato);
            Assert.Equal(V1DoManifestoAssinadoDoOutroAviso, v1DeOutroAviso);
            AssinaturaWebhookMercadoPago.PartesAssinatura partesDoAtaque = new AssinaturaWebhookMercadoPago.PartesAssinatura(null, v1DeOutroAviso, null);
            string manifestoDoAtaque = AssinaturaWebhookMercadoPago.MontarManifesto(partesDoAtaque, DataIdDeEmenda);
            Assert.Equal(ManifestoAssinadoDoOutroAviso, manifestoDoAtaque);
            Assert.True(AssinaturaWebhookMercadoPago.ConferirHmac(partesDoAtaque, DataIdDeEmenda, SegredoDoVetorDoContrato));
            string xSignature = Formatada(FormatoV1, ConstantsWebhookPix.ParV1, v1DeOutroAviso);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => ProcessarAsync(cenario, xSignature, null, DataIdDeEmenda));

            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoAssinaturaInvalida, excecao.Message);
            Assert.Equal(0, cenario.Integracoes.QueryCount);
            Assert.Empty(cenario.Gateway.Consultas);
            Assert.Equal(0, cenario.Repositorio.BaixasPorAviso);
        }

        /// <summary>
        /// Contrato A3: ts presente com letra. Recusado no formato, ANTES do segredo: 401 com o motivo FORMATO, sem ler a
        /// configuracao, sem gateway e sem repositorio.
        /// </summary>
        [Fact]
        public async Task TsComLetra_Responde401SemLerOSegredoNemConsultar()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            string xSignature = Formatada(FormatoAssinatura, ConstantsWebhookPix.ParTs, TsComLetra, ConstantsWebhookPix.ParV1, ValorV1Zerado);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => ProcessarAsync(cenario, xSignature, RequestIdDoTeste, IdProvedor));

            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoAssinaturaInvalida, excecao.Message);
            Assert.Equal(0, cenario.Integracoes.QueryCount);
            Assert.Empty(cenario.Gateway.Consultas);
            Assert.Equal(0, cenario.Repositorio.BaixasPorAviso);
            Assert.True(Registrou(cenario.Log, Formatada(ConstantsMessage.LogWebhookPagamentoAssinaturaRecusada, ConstantsWebhookPix.MotivoFormato)));
        }

        /// <summary>Contrato testes_que_entram: assinatura invalida com type diferente de payment responde 401 (nao 200).</summary>
        [Fact]
        public async Task AssinaturaInvalida_ComTipoDiferente_Responde401()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            string assinaturaComV1Zerado = Formatada(FormatoAssinatura, ConstantsWebhookPix.ParTs, TsDoTeste, ConstantsWebhookPix.ParV1, ValorV1Zerado);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => ProcessarAsync(cenario, assinaturaComV1Zerado, RequestIdDoTeste, IdProvedor, TipoReembolso));

            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoAssinaturaInvalida, excecao.Message);
            Assert.Empty(cenario.Gateway.Consultas);
        }

        /// <summary>Contrato testes_que_entram: assinatura invalida com data.id invalido responde 401 (nao 400).</summary>
        [Fact]
        public async Task AssinaturaInvalida_ComDataIdInvalido_Responde401NaoRespondeBadRequest()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            string assinaturaComV1Zerado = Formatada(FormatoAssinatura, ConstantsWebhookPix.ParTs, TsDoTeste, ConstantsWebhookPix.ParV1, ValorV1Zerado);

            await Assert.ThrowsAsync<UnauthorizedException>(() => ProcessarAsync(cenario, assinaturaComV1Zerado, RequestIdDoTeste, DataIdAbc));

            Assert.Empty(cenario.Gateway.Consultas);
        }

        /// <summary>Contrato A11: type nulo, vazio ou em branco segue como payment (consulta o provedor).</summary>
        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("   ")]
        public async Task TipoNuloVazioOuEmBranco_SegueComoPayment(string? tipo)
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado();

            await ProcessarAsync(cenario, Assinatura(IdProvedor), RequestIdDoTeste, IdProvedor, tipo);

            Assert.Single(cenario.Gateway.Consultas);
        }

        /// <summary>Contrato A12: o marcador de cobranca nao identificada sai com acento, so para o log.</summary>
        [Fact]
        public void MarcadorDaCobrancaNaoIdentificada_TemAcento()
        {
            Assert.Equal("não identificada", ConstantsValues.MarcadorCobrancaNaoIdentificada);
        }

        /// <summary>Contrato testes_que_entram: a recusa da assinatura nao leva ts, v1 nem x-request-id ao log.</summary>
        [Fact]
        public async Task RecusaDaAssinatura_LogSemTsV1NemRequestId()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            string assinaturaComV1Zerado = Formatada(FormatoAssinatura, ConstantsWebhookPix.ParTs, TsDoTeste, ConstantsWebhookPix.ParV1, ValorV1Zerado);

            await Assert.ThrowsAsync<UnauthorizedException>(() => ProcessarAsync(cenario, assinaturaComV1Zerado, RequestIdDoTeste, IdProvedor));

            Assert.NotEmpty(cenario.Log.Entries);
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(TsDoTeste, StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(ValorV1Zerado, StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(RequestIdDoTeste, StringComparison.Ordinal));
        }

        // --- Log sem dado sensivel ---

        [Fact]
        public async Task Log_NaoLevaAssinaturaRequestIdSegredoNemCopiaNemQr()
        {
            Cenario cenario = new Cenario();
            SemearCobranca(cenario.Repositorio);
            cenario.Gateway.RespostaConsulta = _ => Resultado();
            string xSignature = Assinatura(IdProvedor);

            await ProcessarAsync(cenario, xSignature, RequestIdDoTeste, IdProvedor);

            Assert.NotEmpty(cenario.Log.Entries);
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(xSignature, StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(RequestIdDoTeste, StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(SegredoDeTeste, StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(CopiaEColaSecreta, StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(QrSecreto, StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(NomePagador, StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(CpfPagador, StringComparison.Ordinal));
            Assert.DoesNotContain(cenario.Log.Entries, entrada => entrada.Contains(EmailPagador, StringComparison.Ordinal));
        }

        private static Exception CriarExcecaoDeNegocio(bool naoEncontrado)
        {
            if (naoEncontrado)
            {
                return new NotFoundException(ConstantsMessage.ErroPagamentoNaoEncontrado);
            }

            return new BusinessException(ConstantsMessage.ErroPixCancelarCobrancaPaga);
        }
    }
}
