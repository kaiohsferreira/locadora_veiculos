using AutoVia.Communication.CustomExceptions;
using AutoVia.Integrations.Communication.Seguradora;
using AutoVia.Integrations.Interfaces;
using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// ISeguradoraGateway em memória para os testes do sinistro: devolve o protocolo "PROT-" + referência, guarda os
    /// pedidos de abertura e devolve os eventos configurados na consulta. FalharAbertura e FalharConsulta simulam a
    /// seguradora fora do ar (IntegrationException).
    /// </summary>
    public class FakeSeguradoraGateway : ISeguradoraGateway
    {
        public List<SinistroAberturaSolicitacao> Aberturas { get; } = new List<SinistroAberturaSolicitacao>();

        public List<SinistroEventoSeguradora> EventosDaConsulta { get; } = new List<SinistroEventoSeguradora>();

        public bool FalharAbertura { get; set; }

        public bool FalharConsulta { get; set; }

        public Task<VigenciaApoliceResultado> ConsultarVigenciaAsync(string numeroApolice, DateOnly dataReferencia, CancellationToken cancellationToken = default)
        {
            return Task.FromResult(new VigenciaApoliceResultado { NumeroApolice = numeroApolice, DataReferencia = dataReferencia, Vigente = true, Provedor = "FAKE" });
        }

        public Task<SinistroSeguradoraResultado> AbrirSinistroAsync(SinistroAberturaSolicitacao solicitacao, CancellationToken cancellationToken = default)
        {
            if (FalharAbertura)
            {
                throw new IntegrationException("SEGURADORA", "Seguradora indisponível.");
            }

            Aberturas.Add(solicitacao);

            return Task.FromResult(new SinistroSeguradoraResultado
            {
                Protocolo = "PROT-" + solicitacao.ReferenciaExterna,
                ReferenciaExterna = solicitacao.ReferenciaExterna,
                Provedor = "FAKE"
            });
        }

        public Task<SinistroSeguradoraResultado> ConsultarSinistroAsync(string protocolo, CancellationToken cancellationToken = default)
        {
            if (FalharConsulta)
            {
                throw new IntegrationException("SEGURADORA", "Seguradora indisponível.");
            }

            return Task.FromResult(new SinistroSeguradoraResultado
            {
                Protocolo = protocolo,
                Eventos = new List<SinistroEventoSeguradora>(EventosDaConsulta),
                Provedor = "FAKE"
            });
        }
    }
}
