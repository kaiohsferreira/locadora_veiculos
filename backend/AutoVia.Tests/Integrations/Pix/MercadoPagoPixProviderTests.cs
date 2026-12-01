using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Communication.Pix;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Pix;
using AutoVia.Integrations.Interfaces;
using AutoVia.Integrations.Requests.Pix;
using AutoVia.Integrations.Services.Pix;
using AutoVia.Tests.Fakes;
using System.Globalization;
using System.Text.Json;

namespace AutoVia.Tests.Integrations.Pix
{
    public class MercadoPagoPixProviderTests
    {
        private const string TokenSecreto = "APP_USR-token-secreto-123";
        private const string Referencia = "PED-2026-0001";
        private const string CpfDoPagador = "12345678901";
        private const string EmailDoPagador = "maria@exemplo.com";
        private const string MensagemComSegredosNaCriacao = "falha com " + TokenSecreto + " para o CPF " + CpfDoPagador + " e o e-mail " + EmailDoPagador;
        private const string CpfPontuado = "123.456.789-01";
        private const string EmailEmOutraCaixa = "MARIA@Exemplo.COM";
        private const string EmailCodificado = "maria%40exemplo.com";
        private const string CorpoCriacaoValido = "{\"id\":123456789,\"status\":\"pending\",\"status_detail\":\"pending_waiting_transfer\",\"transaction_amount\":10.5,\"external_reference\":\"PED-2026-0001\",\"date_of_expiration\":\"2026-11-05T11:00:00.000-03:00\",\"point_of_interaction\":{\"transaction_data\":{\"qr_code\":\"00020126COPIA-E-COLA\",\"qr_code_base64\":\"iVBORw0KGgo=\",\"ticket_url\":\"https://www.mercadopago.com.br/ticket\"}}}";

        // ------------------------------------------------------------------
        // Escopo de teste: IComunicacaoService roteirizado (sem rede).
        // ------------------------------------------------------------------

        private sealed record RespostaRoteirizada(int StatusCode, string? Corpo, bool FalhaRede, bool Timeout);

        private sealed class ComunicacaoRoteirizada : IComunicacaoService
        {
            private readonly Queue<RespostaRoteirizada> _roteiro = new Queue<RespostaRoteirizada>();

            public List<RequestInfo> Requisicoes { get; } = new List<RequestInfo>();

            public Exception? ExcecaoLancada { get; set; }

            public void Responder(int statusCode, string? corpo = null)
            {
                _roteiro.Enqueue(new RespostaRoteirizada(statusCode, corpo, false, false));
            }

            public void FalharRede()
            {
                _roteiro.Enqueue(new RespostaRoteirizada(0, null, true, false));
            }

            public void Expirar()
            {
                _roteiro.Enqueue(new RespostaRoteirizada(0, null, true, true));
            }

            public Task<RequestResponse<T>> SendAsync<T>(RequestInfo request, CancellationToken cancellationToken = default)
            {
                Requisicoes.Add(request);

                if (ExcecaoLancada != null)
                {
                    throw ExcecaoLancada;
                }

                RespostaRoteirizada roteiro = _roteiro.Dequeue();

                RequestResponse<T> resposta = new RequestResponse<T>
                {
                    StatusCode = roteiro.StatusCode,
                    RawContent = roteiro.Corpo,
                    IsNetworkFailure = roteiro.FalhaRede || roteiro.Timeout,
                    IsTimeout = roteiro.Timeout,
                    Attempts = 1
                };

                bool sucessoHttp = roteiro.StatusCode >= 200 && roteiro.StatusCode <= 299;

                if (!sucessoHttp || roteiro.FalhaRede || roteiro.Timeout)
                {
                    resposta.ErrorMessage = roteiro.Timeout
                        ? ConstantsMessageIntegration.ErroComunicacaoTimeout
                        : roteiro.FalhaRede
                            ? ConstantsMessageIntegration.ErroComunicacaoFalhaRede
                            : ConstantsMessage.ErroIntegracaoExterna;

                    return Task.FromResult(resposta);
                }

                try
                {
                    resposta.Data = string.IsNullOrWhiteSpace(roteiro.Corpo)
                        ? default
                        : IntegrationSerializer.Deserialize<T>(roteiro.Corpo);
                    resposta.IsSuccess = true;
                }
                catch (JsonException)
                {
                    resposta.IsSuccess = false;
                    resposta.ErrorMessage = ConstantsMessageIntegration.ErroComunicacaoDesserializar;
                }

                return Task.FromResult(resposta);
            }
        }

        // ------------------------------------------------------------------
        // Helpers
        // ------------------------------------------------------------------

        private static ConfiguracaoIntegracao CriarConfiguracao(bool comToken = true, string? valorToken = TokenSecreto)
        {
            Dictionary<string, IntegrationSettingValue> settings = new Dictionary<string, IntegrationSettingValue>(StringComparer.OrdinalIgnoreCase)
            {
                { "provedor", new IntegrationSettingValue("MERCADOPAGO", false) }
            };

            if (comToken)
            {
                settings.Add("access_token", new IntegrationSettingValue(valorToken ?? string.Empty, true));
            }

            return new ConfiguracaoIntegracao(
                ConstantsIntegration.Pagamento,
                "Pagamento",
                AmbienteIntegracao.SANDBOX,
                "https://api.mercadopago.com",
                15000,
                settings);
        }

        private static PixCobrancaSolicitacao CriarSolicitacao()
        {
            return new PixCobrancaSolicitacao
            {
                ReferenciaExterna = Referencia,
                Valor = 10.5m,
                Descricao = "Diaria de locacao",
                Pagador = new PixPagador { Nome = "Maria da Silva", Email = "maria@exemplo.com", Documento = "12345678901" }
            };
        }

        private static MercadoPagoPixProvider CriarProvider(ComunicacaoRoteirizada comunicacao, FakeLogService logService)
        {
            return new MercadoPagoPixProvider(comunicacao, logService);
        }

        private static string CorpoStatus(string status, string? statusDetail)
        {
            return JsonSerializer.Serialize(new
            {
                id = 42,
                status = status,
                status_detail = statusDetail,
                transaction_amount = 10.5,
                external_reference = Referencia
            });
        }

        // ------------------------------------------------------------------
        // Criacao
        // ------------------------------------------------------------------

        [Fact]
        public async Task CriarAsync_RespostaValida_DevolveCobrancaAguardandoPagamento()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(201, CorpoCriacaoValido);
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            PixCobrancaResultado resultado = await provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600);

            Assert.Equal("123456789", resultado.IdentificadorProvedor);
            Assert.Equal(Referencia, resultado.ReferenciaExterna);
            Assert.Equal(PixStatusCobranca.AGUARDANDO_PAGAMENTO, resultado.Status);
            Assert.Equal(10.5m, resultado.Valor);
            Assert.Equal("00020126COPIA-E-COLA", resultado.CopiaECola);
            Assert.Equal("iVBORw0KGgo=", resultado.QrCodeBase64);
            Assert.Equal("https://www.mercadopago.com.br/ticket", resultado.UrlCobranca);
            Assert.Equal(ConstantsPix.ProvedorMercadoPago, resultado.Provedor);
            Assert.Equal(DateTimeOffset.Parse("2026-11-05T11:00:00.000-03:00", CultureInfo.InvariantCulture).ToLocalTime().DateTime, resultado.ExpiraEm);
            Assert.Null(resultado.PagoEm);
            Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(HttpMethod.Post, comunicacao.Requisicoes[0].Method);
        }

        [Fact]
        public async Task CriarAsync_SemAccessToken_LancaIntegrationExceptionComAChaveEFazNadaNaRede()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(comToken: false), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsPix.ChaveAccessToken, excecao.Chave);
            Assert.Empty(comunicacao.Requisicoes);
        }

        [Fact]
        public async Task CriarAsync_AccessTokenDefinirNoBanco_LancaIntegrationExceptionComAChave()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(valorToken: ConstantsValues.MarcadorValorNaoDefinido), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsPix.ChaveAccessToken, excecao.Chave);
            Assert.Empty(comunicacao.Requisicoes);
        }

        [Theory]
        [InlineData(400)]
        [InlineData(422)]
        public async Task CriarAsync_RecusadaPeloProvedor_LancaBusinessExceptionSemCorpoDoProvedor(int statusCode)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            string corpoRecusa = "{\"message\":\"pagador Maria Souza CPF 12345678901 maria@exemplo.com token " + TokenSecreto + "\"}";
            comunicacao.Responder(statusCode, corpoRecusa);
            FakeLogService log = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, log);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixCobrancaRecusada, excecao.Message);
            Assert.DoesNotContain("12345678901", excecao.Message);
            Assert.DoesNotContain("maria@exemplo.com", excecao.Message);
            Assert.DoesNotContain(TokenSecreto, excecao.Message);
            string registros = string.Join("\n", log.Snapshot());
            Assert.DoesNotContain("12345678901", registros);
            Assert.DoesNotContain("maria@exemplo.com", registros);
            Assert.DoesNotContain("Maria Souza", registros);
            Assert.DoesNotContain(TokenSecreto, registros);
            Assert.Contains(ConstantsMessage.LogPixRecusadaPeloProvedor.Replace("{0}", statusCode.ToString()), registros);
        }

        [Theory]
        [InlineData(401)]
        [InlineData(403)]
        public async Task CriarAsync_CredenciaisRecusadas_LancaIntegrationException(int statusCode)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(statusCode, "{\"message\":\"unauthorized\"}");
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixCredenciaisRecusadas, excecao.Message);
            Assert.DoesNotContain(TokenSecreto, excecao.Message);
        }

        [Fact]
        public async Task CriarAsync_LimiteDeRequisicoes_LancaIntegrationException()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(429, "{}");
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixLimiteRequisicoes, excecao.Message);
        }

        [Theory]
        [InlineData(500)]
        [InlineData(503)]
        public async Task CriarAsync_ProvedorIndisponivel_LancaIntegrationException(int statusCode)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(statusCode, "{}");
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixProvedorIndisponivel, excecao.Message);
        }

        [Fact]
        public async Task CriarAsync_FalhaDeRede_LancaIntegrationExceptionDeRede()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.FalharRede();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessageIntegration.ErroComunicacaoFalhaRede, excecao.Message);
        }

        [Fact]
        public async Task CriarAsync_Timeout_LancaIntegrationExceptionDeTimeout()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Expirar();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessageIntegration.ErroComunicacaoTimeout, excecao.Message);
        }

        [Fact]
        public async Task CriarAsync_CorpoSemIdentificador_LancaRespostaInesperada()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(201, "{\"status\":\"pending\",\"transaction_amount\":10.5}");
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixRespostaInesperada, excecao.Message);
        }

        [Fact]
        public async Task CriarAsync_CorpoSemQrCodeOuCopiaECola_LancaRespostaInesperada()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(201, "{\"id\":1,\"status\":\"pending\",\"transaction_amount\":10.5}");
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixRespostaInesperada, excecao.Message);
        }

        [Fact]
        public async Task CriarAsync_CorpoNaoJson_LancaRespostaInesperada()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200, "isto nao e json");
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixRespostaInesperada, excecao.Message);
        }

        [Fact]
        public async Task CriarAsync_SemExternalReference_LancaRespostaInesperadaSemUsarAReferenciaDoPedido()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(201, CorpoCriacaoValido.Replace(",\"external_reference\":\"PED-2026-0001\"", string.Empty));
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixRespostaInesperada, excecao.Message);
            Assert.Contains(logService.Entries, entrada => entrada.Contains(ConstantsMessage.ErroPixRespostaInesperada));
        }

        [Fact]
        public async Task CriarAsync_SemTransactionAmount_LancaRespostaInesperadaSemUsarOValorDoPedido()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(201, CorpoCriacaoValido.Replace("\"transaction_amount\":10.5,", string.Empty));
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixRespostaInesperada, excecao.Message);
            Assert.Contains(logService.Entries, entrada => entrada.Contains(ConstantsMessage.ErroPixRespostaInesperada));
        }

        [Fact]
        public async Task CriarAsync_ExpiraEmEmUtcEmMenosTresEMaisZeroDoMesmoInstante_DaOMesmoHorario()
        {
            string corpoUtcZ = CorpoCriacaoValido.Replace("2026-11-05T11:00:00.000-03:00", "2026-11-05T14:00:00.000Z");
            string corpoUtcMaisZero = CorpoCriacaoValido.Replace("2026-11-05T11:00:00.000-03:00", "2026-11-05T14:00:00.000+00:00");

            PixCobrancaResultado deMenosTres = await RetornoDeCriacao(CorpoCriacaoValido);
            PixCobrancaResultado utcZ = await RetornoDeCriacao(corpoUtcZ);
            PixCobrancaResultado utcMaisZero = await RetornoDeCriacao(corpoUtcMaisZero);

            Assert.NotNull(deMenosTres.ExpiraEm);
            Assert.Equal(deMenosTres.ExpiraEm, utcZ.ExpiraEm);
            Assert.Equal(deMenosTres.ExpiraEm, utcMaisZero.ExpiraEm);
        }

        private static async Task<PixCobrancaResultado> RetornoDeCriacao(string corpo)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(201, corpo);
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            return await provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600);
        }

        [Fact]
        public async Task CriarAsync_ExcecaoInesperada_LogaEEnvolveEmIntegrationExceptionComInner()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.ExcecaoLancada = new InvalidOperationException("falha interna simulada");
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixCriarCobranca, excecao.Message);
            Assert.NotNull(excecao.InnerException);
            Assert.IsNotType<InvalidOperationException>(excecao.InnerException);
            Assert.Contains(typeof(InvalidOperationException).FullName!, excecao.InnerException!.Message);
            Assert.Contains("falha interna simulada", excecao.InnerException.Message);
            Assert.Contains(logService.Entries, entrada => entrada.Contains(ConstantsMessage.ErroPixCriarCobranca));
        }

        /// <summary>C3 (30/11/2026): na criacao, o log e o IntegrationException que sobe nao levam token, CPF nem e-mail.</summary>
        [Fact]
        public async Task CriarAsync_ExcecaoComSegredos_NaoVazaTokenCpfNemEmailNoLogNemNoErroQueSobe()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.ExcecaoLancada = new InvalidOperationException(MensagemComSegredosNaCriacao);
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            AfirmarSegredosMascarados(excecao, logService, new[] { TokenSecreto, CpfDoPagador, EmailDoPagador });
            Assert.Contains(typeof(InvalidOperationException).FullName!, excecao.InnerException!.Message);
            Assert.Contains("falha com", excecao.InnerException.Message);
        }

        /// <summary>L1 (30/11/2026): a lista de valores sensiveis do pedido de criacao leva as variantes do CPF e do e-mail, e o token.</summary>
        [Fact]
        public void MontarValoresSensiveis_PedidoDeCriacao_TemAsVariantesDoCpfEDoEmail()
        {
            RequestInfo requisicao = MercadoPagoPixRequest.Criar(CriarConfiguracao(), TokenSecreto, CriarSolicitacao(), 3600, new DateTime(2026, 11, 30, 10, 0, 0));

            Assert.Contains(CpfDoPagador, requisicao.SensitiveValues);
            Assert.Contains("123.456.789-01", requisicao.SensitiveValues);
            Assert.Contains("123456789-01", requisicao.SensitiveValues);
            Assert.Contains("123.456.78901", requisicao.SensitiveValues);
            Assert.Contains(EmailDoPagador, requisicao.SensitiveValues);
            Assert.Contains(EmailCodificado, requisicao.SensitiveValues);
            Assert.Contains(TokenSecreto, requisicao.SensitiveValues);
        }

        /// <summary>
        /// L1 (30/11/2026): o log da resposta inesperada (RegistrarRespostaInesperada, que usa a lista do pedido) sai mascarado
        /// quando o status ecoado pelo provedor traz o CPF pontuado, um CPF parcial ou o e-mail codificado em URL.
        /// </summary>
        [Theory]
        [InlineData("123.456.789-01")]
        [InlineData("123456789-01")]
        [InlineData("123.456.78901")]
        [InlineData("maria%40exemplo.com")]
        public async Task RespostaSemReferencia_LogDoStatusSaiMascarado(string statusProvedor)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200, "{\"id\":42,\"status\":\"" + statusProvedor + "\",\"transaction_amount\":10.5}");
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.NotEmpty(logService.Entries);
            Assert.DoesNotContain(logService.Entries, entrada => entrada.Contains(statusProvedor));
            Assert.DoesNotContain(logService.Erros, entrada => entrada.Contains(statusProvedor));
        }

        /// <summary>L1/L2 (30/11/2026): CPF com pontuacao parcial (so o traco ou so os pontos) sai mascarado no log e no erro.</summary>
        [Theory]
        [InlineData("123456789-01")]
        [InlineData("123.456.78901")]
        public async Task CriarAsync_ExcecaoComCpfComPontuacaoParcial_NaoVazaNoLogNemNoErro(string cpfParcial)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.ExcecaoLancada = new InvalidOperationException("falha com " + cpfParcial);
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            AfirmarSegredosMascarados(excecao, logService, new[] { cpfParcial });
        }

        /// <summary>Relogio que falha: a excecao sai da montagem da requisicao, antes de ela ser atribuida (C3 reforco, 30/11/2026).</summary>
        private sealed class RelogioQueFalha : IRelogio
        {
            private readonly Exception _erro;

            public RelogioQueFalha(Exception erro)
            {
                _erro = erro;
            }

            public DateTime Agora => throw _erro;
        }

        /// <summary>
        /// C3 reforco (30/11/2026): o CPF pontuado, o e-mail em outra caixa e o e-mail codificado em URL nao saem no log nem no
        /// IntegrationException que sobe. A mascara cobre as variantes do mesmo valor.
        /// </summary>
        [Fact]
        public async Task CriarAsync_ExcecaoComVariantesDoCpfEDoEmail_NaoVazaNoLogNemNoErro()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.ExcecaoLancada = new InvalidOperationException("falha com " + CpfPontuado + ", " + CpfDoPagador + ", " + EmailEmOutraCaixa + " e " + EmailCodificado);
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            AfirmarSegredosMascarados(excecao, logService, new[] { CpfPontuado, CpfDoPagador, EmailEmOutraCaixa, EmailCodificado, EmailDoPagador });
            Assert.Contains(typeof(InvalidOperationException).FullName!, excecao.InnerException!.Message);
        }

        /// <summary>
        /// C3 reforco (30/11/2026): a excecao lancada na montagem da requisicao (antes da atribuicao) sai mascarada, com o
        /// token, o CPF, o e-mail e as variantes. Antes a lista ficava na requisicao, que nao existia nesse ponto.
        /// </summary>
        [Fact]
        public async Task CriarAsync_FalhaNaMontagemDaRequisicao_SaiMascaradaComOsValoresProtegidos()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            FakeLogService logService = new FakeLogService();
            string mensagem = "falha na montagem com " + TokenSecreto + ", " + CpfPontuado + ", " + EmailEmOutraCaixa + " e " + EmailCodificado;
            MercadoPagoPixProvider provider = new MercadoPagoPixProvider(comunicacao, logService, new RelogioQueFalha(new InvalidOperationException(mensagem)));

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            AfirmarSegredosMascarados(excecao, logService, new[] { TokenSecreto, CpfPontuado, CpfDoPagador, EmailEmOutraCaixa, EmailCodificado, EmailDoPagador });
            Assert.Contains(typeof(InvalidOperationException).FullName!, excecao.InnerException!.Message);
            Assert.Empty(comunicacao.Requisicoes);
        }

        /// <summary>C3 (30/11/2026): na consulta, o token nao sai no log nem no IntegrationException que sobe.</summary>
        [Fact]
        public async Task ConsultarAsync_ExcecaoComSegredos_NaoVazaOTokenNoLogNemNoErroQueSobe()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.ExcecaoLancada = new InvalidOperationException("falha com " + TokenSecreto + " na consulta");
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.ConsultarAsync(CriarConfiguracao(), "42"));

            AfirmarSegredosMascarados(excecao, logService, new[] { TokenSecreto });
            Assert.Contains(typeof(InvalidOperationException).FullName!, excecao.InnerException!.Message);
            Assert.Contains("na consulta", excecao.InnerException.Message);
        }

        /// <summary>C3 (30/11/2026): no cancelamento, o token nao sai no log nem no IntegrationException que sobe.</summary>
        [Fact]
        public async Task CancelarAsync_ExcecaoComSegredos_NaoVazaOTokenNoLogNemNoErroQueSobe()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.ExcecaoLancada = new InvalidOperationException("falha com " + TokenSecreto + " no cancelamento");
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CancelarAsync(CriarConfiguracao(), "42"));

            AfirmarSegredosMascarados(excecao, logService, new[] { TokenSecreto });
            Assert.Contains(typeof(InvalidOperationException).FullName!, excecao.InnerException!.Message);
            Assert.Contains("no cancelamento", excecao.InnerException.Message);
        }

        /// <summary>
        /// Confere que nenhum segredo aparece no log (mensagem e cadeia completa), no ToString do IntegrationException que sobe nem
        /// no da excecao interna, e que a excecao interna e uma copia mascarada (nunca a crua).
        /// </summary>
        private static void AfirmarSegredosMascarados(IntegrationException excecao, FakeLogService logService, string[] segredos)
        {
            Assert.NotNull(excecao.InnerException);
            Assert.IsNotType<InvalidOperationException>(excecao.InnerException);
            Assert.Contains(ConstantsIntegration.Mascara, excecao.InnerException.Message);

            foreach (string segredo in segredos)
            {
                Assert.DoesNotContain(segredo, excecao.ToString());
                Assert.DoesNotContain(segredo, excecao.InnerException.ToString());
                Assert.DoesNotContain(logService.Entries, entrada => entrada.Contains(segredo));
                Assert.DoesNotContain(logService.Erros, entrada => entrada.Contains(segredo));
            }

            Assert.Contains(logService.Erros, entrada => entrada.Contains(excecao.Message));
        }

        // ------------------------------------------------------------------
        // Consulta e cancelamento
        // ------------------------------------------------------------------

        [Fact]
        public async Task ConsultarAsync_NaoEncontrada_LancaNotFoundException()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(404, "{\"message\":\"not found\"}");
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => provider.ConsultarAsync(CriarConfiguracao(), "999"));

            Assert.Equal(ConstantsMessage.ErroPixCobrancaNaoEncontrada, excecao.Message);
        }

        [Theory]
        [InlineData("pending", null, PixStatusCobranca.AGUARDANDO_PAGAMENTO)]
        [InlineData("approved", null, PixStatusCobranca.PAGA)]
        [InlineData("cancelled", "expired", PixStatusCobranca.EXPIRADA)]
        [InlineData("cancelled", null, PixStatusCobranca.CANCELADA)]
        [InlineData("rejected", null, PixStatusCobranca.RECUSADA)]
        public async Task ConsultarAsync_MapeiaStatusDoMercadoPago(string status, string? statusDetail, PixStatusCobranca esperado)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200, CorpoStatus(status, statusDetail));
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            PixCobrancaResultado resultado = await provider.ConsultarAsync(CriarConfiguracao(), "42");

            Assert.Equal(esperado, resultado.Status);
            Assert.Equal("42", resultado.IdentificadorProvedor);
            Assert.Equal(Referencia, resultado.ReferenciaExterna);
            Assert.Equal(HttpMethod.Get, comunicacao.Requisicoes[0].Method);
        }

        [Fact]
        public async Task ConsultarAsync_Aprovada_InformaDataDoPagamentoEmHoraLocal()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            string corpo = "{\"id\":42,\"status\":\"approved\",\"transaction_amount\":10.5,\"date_approved\":\"2026-11-05T10:30:00.000-03:00\"}";
            comunicacao.Responder(200, corpo);
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            PixCobrancaResultado resultado = await provider.ConsultarAsync(CriarConfiguracao(), "42");

            Assert.Equal(DateTimeOffset.Parse("2026-11-05T10:30:00.000-03:00", CultureInfo.InvariantCulture).ToLocalTime().DateTime, resultado.PagoEm);
        }

        [Fact]
        public async Task CancelarAsync_EnviaPutEDevolveCancelada()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            string corpo = "{\"id\":42,\"status\":\"cancelled\",\"transaction_amount\":10.5,\"external_reference\":\"PED-2026-0001\"}";
            comunicacao.Responder(200, corpo);
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            PixCobrancaResultado resultado = await provider.CancelarAsync(CriarConfiguracao(), "42");

            Assert.Equal(PixStatusCobranca.CANCELADA, resultado.Status);
            Assert.Equal(HttpMethod.Put, comunicacao.Requisicoes[0].Method);
        }

        [Fact]
        public async Task CriarAsync_NaoVazaOTokenNasMensagensDeErro()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(401, "{\"message\":\"" + TokenSecreto + "\"}");
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.DoesNotContain(TokenSecreto, excecao.Message);
            Assert.DoesNotContain(logService.Entries, entrada => entrada.Contains(TokenSecreto));
        }

        // ------------------------------------------------------------------
        // Motivo de recusa: e-mail e CPF do pagador nunca voltam ao chamador.
        // ------------------------------------------------------------------

        [Fact]
        public async Task CriarAsync_RecusadaQueEcoaEmailECpf_NaoDevolveOCorpoDoProvedorNaMensagem()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(400, "{\"message\":\"pagador maria@exemplo.com cpf 12345678901 recusado\"}");
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixCobrancaRecusada, excecao.Message);
            Assert.DoesNotContain("maria@exemplo.com", excecao.Message);
            Assert.DoesNotContain("12345678901", excecao.Message);
        }

        // ------------------------------------------------------------------
        // Log de resposta inesperada: so campos permitidos.
        // ------------------------------------------------------------------

        [Fact]
        public async Task CriarAsync_StatusNaoMapeado_RegistraSoCamposPermitidos()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(201, "{\"id\":42,\"status\":\"em_analise_interna\",\"transaction_amount\":10.5,\"point_of_interaction\":{\"transaction_data\":{\"qr_code\":\"COPIA-SECRETA-999\",\"qr_code_base64\":\"QRSECRETO888\"}}}");
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixRespostaInesperada, excecao.Message);

            string registro = Assert.Single(logService.Entries);
            Assert.Contains(ConstantsMessage.ErroPixRespostaInesperada, registro);
            Assert.Contains("integração PAGAMENTO", registro);
            Assert.Contains("provedor MERCADOPAGO", registro);
            Assert.Contains("HTTP 201", registro);
            Assert.Contains("status do provedor em_analise_interna", registro);
            Assert.Contains("identificador 42", registro);
            Assert.DoesNotContain("COPIA-SECRETA-999", registro);
            Assert.DoesNotContain("QRSECRETO888", registro);
            Assert.DoesNotContain(TokenSecreto, registro);
            Assert.DoesNotContain("maria@exemplo.com", registro);
            Assert.DoesNotContain("12345678901", registro);
        }

        [Fact]
        public async Task ConsultarAsync_StatusHttpNaoTratado_RegistraRespostaInesperada()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(418, "{\"message\":\"chaleira\"}");
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.ConsultarAsync(CriarConfiguracao(), "42"));

            Assert.Equal(ConstantsMessage.ErroPixRespostaInesperada, excecao.Message);

            string registro = Assert.Single(logService.Entries);
            Assert.Contains("HTTP 418", registro);
            Assert.Contains("identificador 42", registro);
            Assert.DoesNotContain(TokenSecreto, registro);
        }

        // ------------------------------------------------------------------
        // Cancelamento (OperationCanceledException): so o pedido do chamador vira cancelamento.
        // ------------------------------------------------------------------

        [Fact]
        public async Task CriarAsync_OperacaoCanceladaSemPedidoDoChamador_VireIntegrationException()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada
            {
                ExcecaoLancada = new OperationCanceledException("tempo esgotado internamente")
            };
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixCriarCobranca, excecao.Message);
        }

        [Fact]
        public async Task CriarAsync_CancelamentoPedidoPeloChamador_PropagaOperationCanceled()
        {
            using CancellationTokenSource cancelamento = new CancellationTokenSource();
            cancelamento.Cancel();

            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada
            {
                ExcecaoLancada = new OperationCanceledException(cancelamento.Token)
            };
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            await Assert.ThrowsAsync<OperationCanceledException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600, cancelamento.Token));
        }

        // ------------------------------------------------------------------
        // P7-BE-03 (D1 e O-1 de 30/11/2026): piso de 30 minutos mais 60 s de folga na validade enviada.
        // ------------------------------------------------------------------

        [Theory]
        [InlineData(900, 1860)]
        [InlineData(1800, 1860)]
        [InlineData(1900, 1900)]
        [InlineData(3600, 3600)]
        public async Task CriarAsync_ExpiracaoEnviadaRespeitaOPisoDeTrintaMinutosMaisFolga(int expiracaoPedida, int esperadoSegundos)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(201, CorpoCriacaoValido);
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            DateTimeOffset antes = DateTimeOffset.Now;
            await provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), expiracaoPedida);
            DateTimeOffset depois = DateTimeOffset.Now;

            MercadoPagoCriarPagamentoRequest corpo = Assert.IsType<MercadoPagoCriarPagamentoRequest>(comunicacao.Requisicoes[0].Body);
            DateTimeOffset expiraEnviada = DateTimeOffset.ParseExact(corpo.DateOfExpiration, ConstantsPix.MercadoPagoFormatoDataExpiracao, CultureInfo.InvariantCulture);

            // A data sai com milissegundos (fff): aceita ate 1 ms abaixo do instante exato, e nunca acima do limite superior.
            Assert.True(expiraEnviada >= antes.AddSeconds(esperadoSegundos).AddMilliseconds(-1));
            Assert.True(expiraEnviada <= depois.AddSeconds(esperadoSegundos));
        }

        // ------------------------------------------------------------------
        // P7-BE-03: status do Mercado Pago fora do mapa. Na consulta vira OUTRO (sem log); na criacao e no cancelamento segue 502.
        // ------------------------------------------------------------------

        [Theory]
        [InlineData("refunded")]
        [InlineData("in_process")]
        [InlineData("charged_back")]
        [InlineData("authorized")]
        public async Task ConsultarAsync_StatusForaDoMapa_DevolveOutroSemLogDeRespostaInesperada(string status)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200, CorpoStatus(status, null));
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            PixCobrancaResultado resultado = await provider.ConsultarAsync(CriarConfiguracao(), "42");

            Assert.Equal(PixStatusCobranca.OUTRO, resultado.Status);
            Assert.Empty(logService.Entries);
        }

        [Fact]
        public async Task CriarAsync_StatusForaDoMapa_ContinuaRespostaInesperada()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(201, CorpoCriacaoValido.Replace("\"status\":\"pending\"", "\"status\":\"in_process\""));
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            Assert.Equal(ConstantsMessage.ErroPixRespostaInesperada, excecao.Message);
            Assert.Contains(logService.Entries, entrada => entrada.Contains(ConstantsMessage.ErroPixRespostaInesperada));
        }

        /// <summary>C1 (30/11/2026): a data de expiracao que vai ao Mercado Pago sai do relogio do projeto (hora local do relogio, sem a hora real).</summary>
        [Fact]
        public async Task CriarAsync_DataDeExpiracaoDoPedido_SaiDoRelogioDoProjeto()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(201, CorpoCriacaoValido);
            MercadoPagoPixProvider provider = new MercadoPagoPixProvider(comunicacao, new FakeLogService(), new FakeRelogio(new DateTime(2030, 1, 1, 10, 0, 0)));

            await provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600);

            MercadoPagoCriarPagamentoRequest corpo = Assert.IsType<MercadoPagoCriarPagamentoRequest>(comunicacao.Requisicoes[0].Body);
            Assert.Contains("2030-01-01T11:00:00.000", corpo.DateOfExpiration);
        }

        /// <summary>C3 (30/11/2026): excecao do provedor com token, CPF e e-mail. Criar e a unica chamada com CPF e e-mail do pagador.</summary>
        [Fact]
        public async Task CriarAsync_ExcecaoComSegredos_LogENaoLevamTokenCpfNemEmail()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada { ExcecaoLancada = new InvalidOperationException(MensagemComSegredosNaCriacao) };
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CriarAsync(CriarConfiguracao(), CriarSolicitacao(), 3600));

            AfirmarSemSegredos(logService, TokenSecreto, CpfDoPagador, EmailDoPagador);
        }

        /// <summary>C3 (30/11/2026): a consulta nao leva CPF nem e-mail; o token nao pode sair no log nem na excecao que sobe.</summary>
        [Fact]
        public async Task ConsultarAsync_ExcecaoComToken_LogENaoLevaOToken()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada { ExcecaoLancada = new InvalidOperationException("falha com " + TokenSecreto) };
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.ConsultarAsync(CriarConfiguracao(), "42"));

            AfirmarSemSegredos(logService, TokenSecreto);
        }

        /// <summary>C3 (30/11/2026): o cancelamento tambem mascara o token no log e na excecao que sobe.</summary>
        [Fact]
        public async Task CancelarAsync_ExcecaoComToken_LogENaoLevaOToken()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada { ExcecaoLancada = new InvalidOperationException("falha com " + TokenSecreto) };
            FakeLogService logService = new FakeLogService();
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, logService);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CancelarAsync(CriarConfiguracao(), "42"));

            AfirmarSemSegredos(logService, TokenSecreto);
        }

        /// <summary>Confere que nenhum dos segredos aparece no log (mensagem e excecao gravada), e que o log foi mascarado. A excecao que sobe mantem a original por dentro (teste de InnerException).</summary>
        private static void AfirmarSemSegredos(FakeLogService logService, params string[] segredos)
        {
            List<string> textos = new List<string>(logService.Entries);
            textos.AddRange(logService.Erros);

            foreach (string texto in textos)
            {
                foreach (string segredo in segredos)
                {
                    Assert.DoesNotContain(segredo, texto);
                }
            }

            Assert.Single(logService.Erros);
            Assert.Contains(ConstantsIntegration.Mascara, logService.Erros[0]);
        }

        [Fact]
        public async Task CancelarAsync_StatusForaDoMapa_ContinuaRespostaInesperada()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200, CorpoStatus("in_process", null));
            MercadoPagoPixProvider provider = CriarProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => provider.CancelarAsync(CriarConfiguracao(), "42"));

            Assert.Equal(ConstantsMessage.ErroPixRespostaInesperada, excecao.Message);
        }
    }
}
