using AutoVia.Core.ServicesInterface;
using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Tests.Fakes
{
    /// <summary>Chamada recebida pelo servico de mentira: os valores crus que o controller repassou.</summary>
    public sealed record ChamadaAvisoWebhook(string? XSignature, string? XRequestId, string? DataId, string? Tipo);

    /// <summary>
    /// IPagamentoWebhookService de teste para o teste HTTP: registra cada chamada com os valores crus e lanca a excecao que o
    /// teste preparou (401, 400, 502...). Nao consulta o provedor nem o banco.
    /// </summary>
    public class FakePagamentoWebhookService : IPagamentoWebhookService
    {
        /// <summary>Chamadas recebidas, na ordem (inclusive as que lancaram).</summary>
        public List<ChamadaAvisoWebhook> Chamadas { get; } = new List<ChamadaAvisoWebhook>();

        /// <summary>Excecao que a proxima chamada lanca. Nula: a chamada termina sem erro (aviso tratado).</summary>
        public Exception? Excecao { get; set; }

        public Task ProcessarAvisoMercadoPagoAsync(string? xSignature, string? xRequestId, string? dataId, string? tipo, CancellationToken cancellationToken = default)
        {
            Chamadas.Add(new ChamadaAvisoWebhook(xSignature, xRequestId, dataId, tipo));

            if (Excecao != null)
            {
                throw Excecao;
            }

            return Task.CompletedTask;
        }
    }
}
