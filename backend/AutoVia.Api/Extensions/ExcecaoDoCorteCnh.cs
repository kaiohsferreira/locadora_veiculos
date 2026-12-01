using Microsoft.AspNetCore.Connections;
using System;
using System.Threading;

namespace AutoVia.Api.Extensions
{
    /// <summary>
    /// Decisao pura da excecao do corte da leitura da CNH (regra de 01/12/2026, pedida pela reconferencia da ciberseguranca e
    /// do engenheiro). E "do corte" somente quando, em alguma excecao da cadeia de InnerException: (a) ha uma
    /// ConnectionAbortedException; ou (b) ha uma OperationCanceledException (ou derivada) cujo CancellationToken e o token da
    /// requisicao abortada informado, desde que esse token possa ser cancelado e esteja cancelado. IOException simples, inclusive
    /// FileNotFoundException, EndOfStreamException e BadHttpRequestException (que deriva de IOException), NAO e do corte, e nem
    /// cancelamento de outra origem: esses casos seguem o caminho normal e o ErrorHandlingMiddleware decide o log.
    /// </summary>
    public static class ExcecaoDoCorteCnh
    {
        /// <summary>
        /// Verdadeiro quando a excecao, ou alguma interna dela, e do corte da leitura da CNH, pela regra da classe.
        /// </summary>
        /// <param name="excecao">Excecao que a acao lancou ou guardou; pode ser nula.</param>
        /// <param name="requisicaoAbortada">Token de requisicao abortada (HttpContext.RequestAborted), guardado antes de executar a acao.</param>
        public static bool Eh(Exception? excecao, CancellationToken requisicaoAbortada)
        {
            bool tokenDaRequisicaoCancelado = requisicaoAbortada.CanBeCanceled && requisicaoAbortada.IsCancellationRequested;

            for (Exception? atual = excecao; atual != null; atual = atual.InnerException)
            {
                if (atual is ConnectionAbortedException)
                {
                    return true;
                }

                if (atual is OperationCanceledException cancelamento
                    && tokenDaRequisicaoCancelado
                    && cancelamento.CancellationToken == requisicaoAbortada)
                {
                    return true;
                }
            }

            return false;
        }
    }
}
