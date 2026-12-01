using AutoVia.Core.ServicesInterface;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// IRelogio que o teste controla: o servidor de teste usa esta data como "agora" (data de negocio do servico e
    /// validade do PIX). Avancar muda o relogio sem esperar o tempo real.
    /// </summary>
    public sealed class RelogioAvancavel : IRelogio
    {
        private readonly object _trava = new object();
        private DateTime _agora;

        /// <summary>Cria o relogio com a data inicial do cenario.</summary>
        public RelogioAvancavel(DateTime agora)
        {
            _agora = agora;
        }

        /// <summary>Data e hora local devolvidas como "agora" (leitura sob trava).</summary>
        public DateTime Agora
        {
            get
            {
                lock (_trava)
                {
                    return _agora;
                }
            }
        }

        /// <summary>Soma o intervalo informado ao relogio.</summary>
        public void Avancar(TimeSpan intervalo)
        {
            lock (_trava)
            {
                _agora = _agora.Add(intervalo);
            }
        }

        /// <summary>Fixa o relogio numa data (usado para voltar ou escolher o dia do cenario).</summary>
        public void Definir(DateTime agora)
        {
            lock (_trava)
            {
                _agora = agora;
            }
        }
    }
}
