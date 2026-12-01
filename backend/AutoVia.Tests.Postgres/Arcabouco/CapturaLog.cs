using Microsoft.Extensions.Logging;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>Uma entrada capturada do log real (ILogService -> ILogger -> este provedor).</summary>
    public sealed record RegistroCapturado(LogLevel Nivel, string Categoria, string Mensagem, Exception? Excecao);

    /// <summary>
    /// Provedor de log que guarda o que chega. Entra no host de teste no lugar dos provedores de console, para a suite
    /// provar que o log do servico ILogService chegou ao destino (e nao so que o metodo foi chamado).
    /// Escrita sob trava: as requisicoes concorrentes registram em threads diferentes.
    /// </summary>
    public sealed class CapturaLog : ILoggerProvider
    {
        private readonly object _trava = new object();
        private readonly List<RegistroCapturado> _registros = new List<RegistroCapturado>();

        /// <summary>Copia das entradas capturadas, na ordem em que chegaram.</summary>
        public List<RegistroCapturado> Snapshot()
        {
            lock (_trava)
            {
                return new List<RegistroCapturado>(_registros);
            }
        }

        /// <summary>Quantas entradas de erro (Error ou superior) chegaram com a mensagem indicada no texto formatado.</summary>
        public int ContarErrosComTexto(string texto)
        {
            lock (_trava)
            {
                int total = 0;

                foreach (RegistroCapturado registro in _registros)
                {
                    if (registro.Nivel >= LogLevel.Error && registro.Mensagem.Contains(texto, StringComparison.Ordinal))
                    {
                        total++;
                    }
                }

                return total;
            }
        }

        /// <summary>Cria o logger que alimenta esta captura.</summary>
        public ILogger CreateLogger(string categoryName)
        {
            return new LoggerCapturador(this, categoryName);
        }

        /// <summary>Nada a liberar: a captura vive com o teste.</summary>
        public void Dispose()
        {
        }

        internal void Adicionar(RegistroCapturado registro)
        {
            lock (_trava)
            {
                _registros.Add(registro);
            }
        }

        private sealed class LoggerCapturador : ILogger
        {
            private readonly CapturaLog _captura;
            private readonly string _categoria;

            public LoggerCapturador(CapturaLog captura, string categoria)
            {
                _captura = captura;
                _categoria = categoria;
            }

            public IDisposable? BeginScope<TState>(TState state) where TState : notnull
            {
                return null;
            }

            public bool IsEnabled(LogLevel logLevel)
            {
                return logLevel != LogLevel.None;
            }

            public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
            {
                string mensagem = formatter(state, exception);

                _captura.Adicionar(new RegistroCapturado(logLevel, _categoria, mensagem, exception));
            }
        }
    }
}
