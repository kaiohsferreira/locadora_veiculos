using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Communication.Multas;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Multas;
using AutoVia.Integrations.Services.Multas;
using AutoVia.Tests.Fakes;
using AutoVia.Tests.Integrations.Google;
using Microsoft.Extensions.Hosting;

namespace AutoVia.Tests.Integrations.Multas
{
    public class FakeMultasProviderTests
    {
        [Theory]
        [InlineData("ABC1230", 0)]
        [InlineData("ABC1231", 1)]
        [InlineData("ABC1232", 2)]
        public async Task Consultar_RetornaQuantidadeDeterministicaNoPeriodo(string placa, int esperada)
        {
            DateTime inicio = new DateTime(2026, 11, 1, 10, 0, 0, DateTimeKind.Unspecified);
            DateTime fim = inicio.AddDays(5);
            FakeMultasProvider provider = new FakeMultasProvider(new GoogleProvaDeTeste.AmbienteFalso(Environments.Development), new FakeLogService());

            MultasConsultaResultado resultado = await provider.ConsultarInfracoesAsync(CriarConfiguracao(AmbienteIntegracao.SANDBOX), new MultasConsultaSolicitacao
            {
                Placa = placa, InicioLocal = inicio, FimLocal = fim
            });

            Assert.Equal(esperada, resultado.Infracoes.Count);
            Assert.All(resultado.Infracoes, infracao =>
            {
                Assert.InRange(infracao.DataHoraLocal, inicio, fim);
                Assert.True(infracao.Valor >= decimal.Zero);
                Assert.Equal(infracao.Valor, decimal.Round(infracao.Valor, ConstantsMultas.CasasDecimaisValor));
                Assert.StartsWith(ConstantsMultas.PrefixoIdentificadorFake, infracao.IdentificadorProvedor);
            });
        }

        [Fact]
        public async Task Consultar_MesmaEntrada_GeraIdentificadoresEstaveis()
        {
            DateTime inicio = new DateTime(2026, 11, 1, 10, 0, 0);
            MultasConsultaSolicitacao solicitacao = new MultasConsultaSolicitacao { Placa = "ABC1232", InicioLocal = inicio, FimLocal = inicio.AddDays(3) };
            FakeMultasProvider provider = new FakeMultasProvider(new GoogleProvaDeTeste.AmbienteFalso(Environments.Development), new FakeLogService());

            MultasConsultaResultado primeiro = await provider.ConsultarInfracoesAsync(CriarConfiguracao(AmbienteIntegracao.SANDBOX), solicitacao);
            MultasConsultaResultado segundo = await provider.ConsultarInfracoesAsync(CriarConfiguracao(AmbienteIntegracao.SANDBOX), solicitacao);

            Assert.Equal(
                primeiro.Infracoes.Select(infracao => infracao.IdentificadorProvedor),
                segundo.Infracoes.Select(infracao => infracao.IdentificadorProvedor));
        }

        [Fact]
        public async Task Consultar_IntervaloIgual_AdmiteInfracaoNoLimite()
        {
            DateTime limite = new DateTime(2026, 11, 1, 10, 0, 0);
            FakeMultasProvider provider = new FakeMultasProvider(new GoogleProvaDeTeste.AmbienteFalso(Environments.Development), new FakeLogService());

            MultasConsultaResultado resultado = await provider.ConsultarInfracoesAsync(CriarConfiguracao(AmbienteIntegracao.SANDBOX), new MultasConsultaSolicitacao
            {
                Placa = "ABC1231", InicioLocal = limite, FimLocal = limite
            });

            Assert.Single(resultado.Infracoes);
            Assert.Equal(limite, resultado.Infracoes[0].DataHoraLocal);
        }

        [Fact]
        public async Task Consultar_ForaDoSandbox_RejeitaFake()
        {
            FakeMultasProvider provider = new FakeMultasProvider(new GoogleProvaDeTeste.AmbienteFalso(Environments.Development), new FakeLogService());

            await Assert.ThrowsAsync<IntegrationException>(() => provider.ConsultarInfracoesAsync(
                CriarConfiguracao(AmbienteIntegracao.PRODUCAO),
                new MultasConsultaSolicitacao
                {
                    Placa = "ABC1231", InicioLocal = new DateTime(2026, 11, 1), FimLocal = new DateTime(2026, 11, 2)
                }));
        }

        [Fact]
        public async Task Consultar_HospedagemProduction_RecusaComTravaSemGerarInfracao()
        {
            FakeMultasProvider provider = new FakeMultasProvider(new GoogleProvaDeTeste.AmbienteFalso(Environments.Production), new FakeLogService());

            IntegrationException erro = await Assert.ThrowsAsync<IntegrationException>(() => provider.ConsultarInfracoesAsync(
                CriarConfiguracao(AmbienteIntegracao.SANDBOX),
                CriarSolicitacao("ABC1231")));

            Assert.Equal(ConstantsMessage.ErroMultasFakeForaDoDesenvolvimento, erro.Message);
            Assert.Equal(ConstantsMultas.ChaveProvedor, erro.Chave);
            Assert.Equal(ConstantsIntegration.Multas, erro.CodigoIntegracao);
        }

        [Fact]
        public async Task Consultar_HospedagemStaging_RecusaComTravaSemGerarInfracao()
        {
            FakeMultasProvider provider = new FakeMultasProvider(new GoogleProvaDeTeste.AmbienteFalso(Environments.Staging), new FakeLogService());

            IntegrationException erro = await Assert.ThrowsAsync<IntegrationException>(() => provider.ConsultarInfracoesAsync(
                CriarConfiguracao(AmbienteIntegracao.SANDBOX),
                CriarSolicitacao("ABC1231")));

            Assert.Equal(ConstantsMessage.ErroMultasFakeForaDoDesenvolvimento, erro.Message);
            Assert.Equal(ConstantsMultas.ChaveProvedor, erro.Chave);
            Assert.Equal(ConstantsIntegration.Multas, erro.CodigoIntegracao);
        }

        [Fact]
        public async Task Consultar_DevelopmentComAmbienteNaoSandbox_RecusaComTextoDaTrava()
        {
            FakeMultasProvider provider = new FakeMultasProvider(new GoogleProvaDeTeste.AmbienteFalso(Environments.Development), new FakeLogService());

            IntegrationException erro = await Assert.ThrowsAsync<IntegrationException>(() => provider.ConsultarInfracoesAsync(
                CriarConfiguracao(AmbienteIntegracao.PRODUCAO),
                CriarSolicitacao("ABC1231")));

            Assert.Equal(ConstantsMessage.ErroMultasFakeForaDoDesenvolvimento, erro.Message);
        }

        [Fact]
        public async Task Consultar_TravaVemAntesDaValidacao_ForaDeDevelopmentDevolveTextoDaTrava()
        {
            FakeMultasProvider provider = new FakeMultasProvider(new GoogleProvaDeTeste.AmbienteFalso(Environments.Production), new FakeLogService());

            IntegrationException erro = await Assert.ThrowsAsync<IntegrationException>(() => provider.ConsultarInfracoesAsync(
                CriarConfiguracao(AmbienteIntegracao.SANDBOX),
                CriarSolicitacao("PLACA-INVALIDA")));

            Assert.Equal(ConstantsMessage.ErroMultasFakeForaDoDesenvolvimento, erro.Message);
            Assert.NotEqual(ConstantsMessage.ErroMultasSolicitacaoInvalida, erro.Message);
        }

        private static MultasConsultaSolicitacao CriarSolicitacao(string placa)
        {
            DateTime inicio = new DateTime(2026, 11, 1, 10, 0, 0);

            return new MultasConsultaSolicitacao { Placa = placa, InicioLocal = inicio, FimLocal = inicio.AddDays(1) };
        }

        private static ConfiguracaoIntegracao CriarConfiguracao(AmbienteIntegracao ambiente)
        {
            return new ConfiguracaoIntegracao(
                ConstantsIntegration.Multas,
                "Consulta de multas",
                ambiente,
                "https://sandbox.multas.exemplo.com.br",
                ConstantsIntegration.TimeoutPadraoMs,
                new Dictionary<string, IntegrationSettingValue>());
        }
    }
}