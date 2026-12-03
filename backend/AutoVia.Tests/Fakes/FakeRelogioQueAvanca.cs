using AutoVia.Core.ServicesInterface;
using System;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// IRelogio que avanca a cada leitura de Agora (um minuto por leitura) e conta as leituras. Serve para provar que o servico
    /// le o relogio uma vez por pedido e repassa o mesmo valor ao repositorio.
    /// </summary>
    public class FakeRelogioQueAvanca : IRelogio
    {
        private readonly DateTime _inicio;
        private int _leituras;

        public FakeRelogioQueAvanca(DateTime inicio)
        {
            _inicio = inicio;
        }

        /// <summary>Quantas vezes Agora foi lido.</summary>
        public int Leituras => _leituras;

        /// <summary>Cada leitura devolve o instante seguinte (um minuto depois da leitura anterior).</summary>
        public DateTime Agora
        {
            get
            {
                DateTime valor = _inicio.AddMinutes(_leituras);
                _leituras++;

                return valor;
            }
            set
            {
            }
        }
    }
}
