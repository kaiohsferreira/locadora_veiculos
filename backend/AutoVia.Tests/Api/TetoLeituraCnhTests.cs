using AutoVia.Api.Extensions;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Helpers;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Teto da leitura da CNH (lote 4 de 30/11/2026, ajustes P1 e P2 da revisao de ciberseguranca): teto geral, leituras
    /// simultaneas, UMA por IP e tempo maximo total. Chave ausente, zero ou negativa cai no padrao. Tempos curtos
    /// (milissegundos) no lugar de Thread.Sleep: o teste espera o abort, nao o relogio.
    /// </summary>
    public class TetoLeituraCnhTests
    {
        private const string IpUm = "10.0.0.1";
        private const string IpDois = "10.0.0.2";

        private static IConfiguration Configurar(string chave, string? valor)
        {
            Dictionary<string, string?> valores = new Dictionary<string, string?> { { chave, valor } };

            return new ConfigurationBuilder().AddInMemoryCollection(valores).Build();
        }

        private static TetoLeituraCnh CriarComTempo(TimeSpan tempoMaximo)
        {
            return new TetoLeituraCnh(60, 4, TimeSpan.FromMinutes(1), tempoMaximo);
        }

        /// <summary>Confere que as quatro vagas do total estao livres (e as ocupa, para ver que estao la).</summary>
        private static void AfirmarQuatroVagasLivres(TetoLeituraCnh teto)
        {
            for (int i = 0; i < ConstantsValues.LeiturasCnhSimultaneasPadrao; i++)
            {
                Assert.True(teto.TentarOcupar());
            }

            Assert.False(teto.TentarOcupar());
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-5")]
        public void LeiturasSimultaneas_ChaveAusenteZeroOuNegativa_CaiNoPadraoDeQuatro(string? valor)
        {
            using TetoLeituraCnh teto = new TetoLeituraCnh(Configurar(ConstantsValues.ChaveLeiturasCnhSimultaneas, valor));

            AfirmarQuatroVagasLivres(teto);
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-5")]
        public void TetoPorMinuto_ChaveAusenteZeroOuNegativa_CaiNoPadraoDeSessenta(string? valor)
        {
            using TetoLeituraCnh teto = new TetoLeituraCnh(Configurar(ConstantsValues.ChaveTetoLeituraCnhPorMinuto, valor));

            for (int i = 0; i < ConstantsValues.TetoLeituraCnhPorMinutoPadrao; i++)
            {
                Assert.True(teto.TentarEntrarNaJanela());
            }

            Assert.False(teto.TentarEntrarNaJanela());
        }

        /// <summary>P1 (30/11/2026): tempo maximo chega da configuracao; ausente, zero ou negativo cai em 30 segundos.</summary>
        [Theory]
        [InlineData(null, 30)]
        [InlineData("0", 30)]
        [InlineData("-5", 30)]
        [InlineData("45", 45)]
        public void TempoMaximo_ChaveAusenteZeroOuNegativa_CaiNoPadraoDe30Segundos(string? valor, int esperadoSegundos)
        {
            using TetoLeituraCnh teto = new TetoLeituraCnh(Configurar(ConstantsValues.ChaveTempoMaximoLeituraCnhSegundos, valor));

            Assert.Equal(TimeSpan.FromSeconds(esperadoSegundos), teto.TempoMaximo);
        }

        [Fact]
        public void LeiturasSimultaneas_LiberadaUma_VoltaUmaVaga()
        {
            using TetoLeituraCnh teto = new TetoLeituraCnh(2, 2, TimeSpan.FromMinutes(1));
            Assert.True(teto.TentarOcupar());
            Assert.True(teto.TentarOcupar());
            Assert.False(teto.TentarOcupar());

            teto.Liberar();

            Assert.True(teto.TentarOcupar());
        }

        [Fact]
        public void TetoPorMinuto_ConfiguradoEmTres_RecusaAQuarta()
        {
            using TetoLeituraCnh teto = new TetoLeituraCnh(Configurar(ConstantsValues.ChaveTetoLeituraCnhPorMinuto, "3"));

            Assert.True(teto.TentarEntrarNaJanela());
            Assert.True(teto.TentarEntrarNaJanela());
            Assert.True(teto.TentarEntrarNaJanela());
            Assert.False(teto.TentarEntrarNaJanela());
        }

        /// <summary>
        /// Tempo estourado e a acao termina sem lancar (como o MVC, em que a excecao vem no contexto): ExecutarAsync devolve
        /// verdadeiro, o Abort foi chamado e as vagas do total e do IP voltam.
        /// </summary>
        [Fact]
        public async Task ExecutarAsync_TempoEstouradoAcaoTerminaSemLancar_DevolveVerdadeiroEAbortou()
        {
            using TetoLeituraCnh teto = CriarComTempo(TimeSpan.FromMilliseconds(50));
            TaskCompletionSource segurar = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            bool abortada = false;

            bool estourou = await teto.ExecutarAsync(IpUm, teto.TempoMaximo, () =>
            {
                abortada = true;
                segurar.TrySetResult();
            }, () => EsperaComLimite.AguardarAsync(segurar.Task));

            Assert.True(abortada);
            Assert.True(estourou);
            Assert.True(teto.TentarOcupar(IpUm));
            teto.Liberar(IpUm);
            AfirmarQuatroVagasLivres(teto);
        }

        /// <summary>
        /// Tempo estourado e a acao lanca InvalidOperationException: a excecao segue para o chamador (ninguem a engole aqui) e as
        /// vagas do total e do IP voltam.
        /// </summary>
        [Fact]
        public async Task ExecutarAsync_TempoEstouradoAcaoLancaInvalidOperation_PropagaEDevolveAsVagas()
        {
            using TetoLeituraCnh teto = CriarComTempo(TimeSpan.FromMilliseconds(50));
            TaskCompletionSource segurar = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

            await Assert.ThrowsAsync<InvalidOperationException>(() => teto.ExecutarAsync(IpUm, teto.TempoMaximo, () => segurar.TrySetResult(), async () =>
            {
                await EsperaComLimite.AguardarAsync(segurar.Task);

                throw new InvalidOperationException("falha depois do estouro");
            }));

            Assert.True(teto.TentarOcupar(IpUm));
            teto.Liberar(IpUm);
            AfirmarQuatroVagasLivres(teto);
        }

        /// <summary>
        /// Tempo estourado e a acao lanca cancelamento: o cancelamento tambem segue para o chamador (ninguem o engole aqui) e as
        /// vagas do total e do IP voltam.
        /// </summary>
        [Fact]
        public async Task ExecutarAsync_TempoEstouradoAcaoLancaCancelamento_PropagaEDevolveAsVagas()
        {
            using TetoLeituraCnh teto = CriarComTempo(TimeSpan.FromMilliseconds(50));
            TaskCompletionSource segurar = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

            await Assert.ThrowsAsync<OperationCanceledException>(() => teto.ExecutarAsync(IpUm, teto.TempoMaximo, () => segurar.TrySetResult(), async () =>
            {
                await EsperaComLimite.AguardarAsync(segurar.Task);

                throw new OperationCanceledException();
            }));

            Assert.True(teto.TentarOcupar(IpUm));
            teto.Liberar(IpUm);
            AfirmarQuatroVagasLivres(teto);
        }

        /// <summary>E1 (30/11/2026): a acao que termina dentro do tempo devolve falso e nao aborta nada.</summary>
        [Fact]
        public async Task ExecutarAsync_AcaoDentroDoTempo_DevolveFalsoSemAbortar()
        {
            using TetoLeituraCnh teto = CriarComTempo(TimeSpan.FromSeconds(30));
            bool abortada = false;

            bool estourou = await teto.ExecutarAsync(IpUm, teto.TempoMaximo, () => abortada = true, () => Task.CompletedTask);

            Assert.False(estourou);
            Assert.False(abortada);
            Assert.True(teto.TentarOcupar(IpUm));
            teto.Liberar(IpUm);
            AfirmarQuatroVagasLivres(teto);
        }

        /// <summary>P2 (30/11/2026): segunda leitura simultanea do mesmo IP e recusada; a de outro IP passa.</summary>
        [Fact]
        public async Task ExecutarAsync_SegundaLeituraDoMesmoIp_Recusada_OutroIpPassa()
        {
            using TetoLeituraCnh teto = CriarComTempo(TimeSpan.FromSeconds(30));
            TaskCompletionSource segurar = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            Task primeira = teto.ExecutarAsync(IpUm, teto.TempoMaximo, () => { }, () => segurar.Task);

            await Assert.ThrowsAsync<LimiteExcedidoException>(() => teto.ExecutarAsync(IpUm, teto.TempoMaximo, () => { }, () => Task.CompletedTask));

            bool outroIpPassou = false;
            await teto.ExecutarAsync(IpDois, teto.TempoMaximo, () => { }, () =>
            {
                outroIpPassou = true;
                return Task.CompletedTask;
            });

            Assert.True(outroIpPassou);
            segurar.SetResult();
            await primeira;
        }

        /// <summary>P2 (30/11/2026): a vaga volta quando a acao falha com excecao comum.</summary>
        [Fact]
        public async Task ExecutarAsync_ExcecaoDaAcao_DevolveAsVagas()
        {
            using TetoLeituraCnh teto = CriarComTempo(TimeSpan.FromSeconds(30));

            await Assert.ThrowsAsync<InvalidOperationException>(() => teto.ExecutarAsync(IpUm, teto.TempoMaximo, () => { }, () => throw new InvalidOperationException("falha")));

            Assert.True(teto.TentarOcupar(IpUm));
            teto.Liberar(IpUm);
            AfirmarQuatroVagasLivres(teto);
        }

        /// <summary>P2 (30/11/2026): a vaga volta quando a acao e cancelada (do total e a do IP, E5).</summary>
        [Fact]
        public async Task ExecutarAsync_Cancelamento_DevolveAsVagas()
        {
            using TetoLeituraCnh teto = CriarComTempo(TimeSpan.FromSeconds(30));

            await Assert.ThrowsAsync<OperationCanceledException>(() => teto.ExecutarAsync(IpUm, teto.TempoMaximo, () => { }, () => throw new OperationCanceledException()));

            Assert.True(teto.TentarOcupar(IpUm));
            teto.Liberar(IpUm);
            AfirmarQuatroVagasLivres(teto);
        }

        /// <summary>Sem vaga do total, a recusa acontece antes de qualquer leitura: a acao nao roda.</summary>
        [Fact]
        public async Task ExecutarAsync_SemVagaDoTotal_RecusaSemExecutarAAcao()
        {
            using TetoLeituraCnh teto = CriarComTempo(TimeSpan.FromSeconds(30));
            for (int i = 0; i < ConstantsValues.LeiturasCnhSimultaneasPadrao; i++)
            {
                Assert.True(teto.TentarOcupar());
            }
            bool executou = false;

            await Assert.ThrowsAsync<LimiteExcedidoException>(() => teto.ExecutarAsync(IpUm, teto.TempoMaximo, () => { }, () =>
            {
                executou = true;
                return Task.CompletedTask;
            }));

            Assert.False(executou);
        }
    }
}
