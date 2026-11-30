using AutoVia.Core.ServicesInterface;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// ILogService em memoria: guarda o que foi logado para os testes conferirem. Escrita sob trava, porque o servico
    /// hospedado da recuperacao registra em outra thread; Snapshot devolve uma copia segura para leitura nos testes.
    /// Entries guarda tudo (erro e informacao). Erros guarda so o que foi gravado como ERRO (Write), com a cadeia completa
    /// da excecao (ToString, como o log real grava): WriteInfo nao entra la.
    /// </summary>
    public class FakeLogService : ILogService
    {
        private readonly object _trava = new object();

        /// <summary>Entradas gravadas, na ordem. Para ler enquanto outra thread escreve, use Snapshot.</summary>
        public List<string> Entries { get; } = new List<string>();

        /// <summary>Entradas gravadas como erro (Write), com a cadeia completa das excecoes. WriteInfo nao entra aqui.</summary>
        public List<string> Erros { get; } = new List<string>();

        /// <summary>Copia das entradas, lida sob trava.</summary>
        public List<string> Snapshot()
        {
            lock (_trava)
            {
                return new List<string>(Entries);
            }
        }

        public void Write(string message, string friendlyMessage, string source)
        {
            string entrada = $"{friendlyMessage} | {message}";

            Gravar(entrada, entrada);
        }

        public void Write(Exception exception, string friendlyMessage, string source)
        {
            Gravar($"{friendlyMessage} | {exception.Message}", $"{friendlyMessage} | {exception}");
        }

        public void WriteInfo(string message, string source)
        {
            Gravar(message, null);
        }

        private void Gravar(string entrada, string? erro)
        {
            lock (_trava)
            {
                Entries.Add(entrada);

                if (erro != null)
                {
                    Erros.Add(erro);
                }
            }
        }
    }
}
