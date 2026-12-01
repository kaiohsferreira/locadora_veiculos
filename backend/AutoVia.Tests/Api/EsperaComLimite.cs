using System;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Espera com limite para os testes que dependem do corte por tempo (o Abort libera a tarefa). Se o corte nunca acontecer,
    /// o teste falha em poucos segundos com a mensagem de limite, em vez de travar a execucao da suite.
    /// </summary>
    internal static class EsperaComLimite
    {
        /// <summary>Limite da espera, em segundos. Num corte real o tempo e de milissegundos; o limite so serve a uma regressao.</summary>
        private const int SegundosDeLimite = 5;

        /// <summary>Mensagem da falha quando o corte nao chega dentro do limite.</summary>
        private const string MensagemSemCorteNoLimite = "O corte por tempo maximo nao aconteceu dentro do limite do teste: a espera foi encerrada para a suite nao travar.";

        /// <summary>Espera a tarefa com limite e devolve o resultado; falha com a mensagem de limite se o tempo vencer.</summary>
        public static async Task<T> AguardarAsync<T>(Task<T> tarefa)
        {
            Task limite = Task.Delay(TimeSpan.FromSeconds(SegundosDeLimite));
            Task concluida = await Task.WhenAny(tarefa, limite);
            Assert.True(ReferenceEquals(concluida, tarefa), MensagemSemCorteNoLimite);

            return await tarefa;
        }

        /// <summary>Espera a tarefa sem resultado com limite; falha com a mensagem de limite se o tempo vencer.</summary>
        public static async Task AguardarAsync(Task tarefa)
        {
            Task limite = Task.Delay(TimeSpan.FromSeconds(SegundosDeLimite));
            Task concluida = await Task.WhenAny(tarefa, limite);
            Assert.True(ReferenceEquals(concluida, tarefa), MensagemSemCorteNoLimite);

            await tarefa;
        }
    }
}
