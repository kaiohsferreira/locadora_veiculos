using AutoVia.Api.Extensions;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Filters;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Api.Filters
{
    /// <summary>
    /// Filtro de recurso da leitura da CNH. Roda antes do model binding e aplica as protecoes do TetoLeituraCnh.ExecutarAsync,
    /// na ordem: vaga do total e vaga do IP, teto por minuto e tempo maximo total (a conexao e abortada ao estourar, o que
    /// cancela a leitura do upload). A chave de IP e a mesma do limite por IP. A vaga volta em excecao e em cancelamento.
    /// A excecao que o MVC guarda da acao fica marcada como tratada somente quando as tres condicoes valem juntas: o tempo
    /// estourou, o Abort da conexao deu certo e a excecao e do corte (ExcecaoDoCorteCnh.Eh, com o token da requisicao). Qualquer
    /// outra excecao segue o caminho normal, para o ErrorHandlingMiddleware.
    /// </summary>
    public sealed class TetoLeituraCnhFilter : IAsyncResourceFilter
    {
        private readonly TetoLeituraCnh _teto;
        private readonly ILogService _logService;
        private readonly RegistroRecusasLimiteLeitura _registroRecusas;

        public TetoLeituraCnhFilter(TetoLeituraCnh teto, ILogService logService, RegistroRecusasLimiteLeitura registroRecusas)
        {
            _teto = teto;
            _logService = logService;
            _registroRecusas = registroRecusas;
        }

        /// <summary>Aplica as protecoes do teto e executa a acao dentro delas. A recusa conta no registro agregado (E7) e segue.</summary>
        public async Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
        {
            HttpContext httpContext = context.HttpContext;
            CancellationToken requisicaoAbortada = httpContext.RequestAborted;
            string chaveIp = ChaveIpLimite.Normalizar(httpContext.Connection.RemoteIpAddress);
            ResourceExecutedContext? executado = null;
            bool abortou = false;
            bool estourou;

            try
            {
                estourou = await _teto.ExecutarAsync(chaveIp, _teto.TempoMaximo, () => Volatile.Write(ref abortou, AbortarConexao(httpContext)), async () =>
                {
                    executado = await next();
                });
            }
            catch (LimiteExcedidoException)
            {
                _registroRecusas.RegistrarRecusaCnh();
                throw;
            }

            if (!estourou)
            {
                return;
            }

            _registroRecusas.RegistrarEstouroCnh();

            // Estouro, Abort que deu certo e excecao do corte, juntos: so entao a excecao fica tratada. Qualquer outra segue o caminho normal.
            if (Volatile.Read(ref abortou) && executado?.Exception != null && ExcecaoDoCorteCnh.Eh(executado.Exception, requisicaoAbortada))
            {
                executado.ExceptionHandled = true;
            }
        }

        /// <summary>Derruba a conexao do estouro. Roda na thread do temporizador: falha vira log, e o retorno diz se a conexao caiu.</summary>
        private bool AbortarConexao(HttpContext httpContext)
        {
            try
            {
                httpContext.Abort();

                return true;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroDocumentoAbortarLeituraCnh, GetType().ToString());

                return false;
            }
        }
    }
}
