using AutoVia.Communication.CustomExceptions;
using AutoVia.Helpers;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.RateLimiting;
using System.Threading.Tasks;

namespace AutoVia.Api.Extensions
{
    /// <summary>
    /// Teto da leitura da CNH (lote 4 de 30/11/2026, ajustes P1 e M3 da revisao de ciberseguranca). Protecoes, nesta ordem,
    /// para cada leitura: (1) vaga do total (no maximo LeiturasCnhSimultaneas ao mesmo tempo) e vaga do IP (no maximo UMA
    /// leitura simultanea por IP, a mesma chave do limite por IP); (2) teto geral por minuto (janela fixa, sem IP); (3) tempo
    /// maximo total da leitura, do inicio ao fim da acao (inclui a leitura do upload). Passou do tempo, a conexao e abortada
    /// (o Kestrel cancela a leitura do corpo) e a vaga volta. Todas as vagas sao devolvidas em excecao e em cancelamento.
    /// Numeros em Clientes:TetoLeituraCnhPorMinuto (60), Clientes:LeiturasCnhSimultaneas (4) e
    /// Clientes:TempoMaximoLeituraCnhSegundos (30); zero ou negativo cai no padrao.
    /// </summary>
    public sealed class TetoLeituraCnh : IDisposable
    {
        private readonly FixedWindowRateLimiter _limitador;
        private readonly SemaphoreSlim _simultaneas;
        private readonly object _trava = new object();
        private readonly Dictionary<string, int> _ocupadasPorIp = new Dictionary<string, int>(StringComparer.Ordinal);

        /// <summary>Teto com os limites lidos da configuracao (zero ou negativo cai no padrao).</summary>
        public TetoLeituraCnh(IConfiguration configuration)
            : this(
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveTetoLeituraCnhPorMinuto, ConstantsValues.TetoLeituraCnhPorMinutoPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLeiturasCnhSimultaneas, ConstantsValues.LeiturasCnhSimultaneasPadrao),
                TimeSpan.FromMinutes(ConstantsValues.JanelaEmMinutosTetoLeituraCnh),
                TimeSpan.FromSeconds(AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveTempoMaximoLeituraCnhSegundos, ConstantsValues.TempoMaximoLeituraCnhSegundosPadrao)))
        {
        }

        /// <summary>Teto com limite por janela, leituras simultaneas e janela informados; tempo maximo no padrao de 30 segundos.</summary>
        public TetoLeituraCnh(int limitePorJanela, int simultaneas, TimeSpan janela)
            : this(limitePorJanela, simultaneas, janela, TimeSpan.FromSeconds(ConstantsValues.TempoMaximoLeituraCnhSegundosPadrao))
        {
        }

        /// <summary>Teto com limite por janela, leituras simultaneas, janela e tempo maximo informados (os testes usam tempos curtos).</summary>
        public TetoLeituraCnh(int limitePorJanela, int simultaneas, TimeSpan janela, TimeSpan tempoMaximo)
        {
            _limitador = new FixedWindowRateLimiter(new FixedWindowRateLimiterOptions
            {
                PermitLimit = limitePorJanela,
                Window = janela,
                QueueLimit = 0,
                AutoReplenishment = true
            });

            _simultaneas = new SemaphoreSlim(simultaneas, simultaneas);
            TempoMaximo = tempoMaximo;
        }

        /// <summary>Tempo maximo total de uma leitura, do inicio ao fim da acao.</summary>
        public TimeSpan TempoMaximo { get; }

        /// <summary>Tenta ocupar uma vaga do total (e, se informada a chave de IP, a vaga do IP). Falso quando nao ha vaga; nao espera.</summary>
        public bool TentarOcupar(string? chaveIp = null)
        {
            if (!_simultaneas.Wait(0))
            {
                return false;
            }

            if (chaveIp == null)
            {
                return true;
            }

            lock (_trava)
            {
                if (_ocupadasPorIp.TryGetValue(chaveIp, out int ocupadas) && ocupadas >= 1)
                {
                    _simultaneas.Release();

                    return false;
                }

                _ocupadasPorIp[chaveIp] = ocupadas + 1;
            }

            return true;
        }

        /// <summary>Devolve a vaga ocupada por TentarOcupar, com a mesma chave de IP (ou nula, quando nao havia IP).</summary>
        public void Liberar(string? chaveIp = null)
        {
            if (chaveIp != null)
            {
                lock (_trava)
                {
                    if (_ocupadasPorIp.TryGetValue(chaveIp, out int ocupadas) && ocupadas > 1)
                    {
                        _ocupadasPorIp[chaveIp] = ocupadas - 1;
                    }
                    else
                    {
                        _ocupadasPorIp.Remove(chaveIp);
                    }
                }
            }

            _simultaneas.Release();
        }

        /// <summary>Tenta uma entrada na janela do teto geral. Falso quando a janela atual esgotou o limite.</summary>
        public bool TentarEntrarNaJanela()
        {
            using RateLimitLease permissao = _limitador.AttemptAcquire(ConstantsValues.PermissoesPorEntradaTetoLeitura);
            return permissao.IsAcquired;
        }

        /// <summary>
        /// Executa uma leitura com as protecoes, na ordem: vaga do total e vaga do IP, teto por minuto e tempo maximo. A vaga
        /// e devolvida no finally, em excecao e em cancelamento. A recusa de vaga ou de janela vira LimiteExcedidoException,
        /// sem executar a acao. Passou do tempo maximo, chama 'abortar' (a conexao cai e o Kestrel cancela a leitura do corpo).
        /// A excecao da acao nunca e engolida aqui: sempre segue para o chamador. Quem decide o que fica tratado e so o
        /// TetoLeituraCnhFilter, com as tres condicoes juntas: o tempo estourou, o Abort deu certo e a excecao e do corte.
        /// </summary>
        /// <returns>
        /// Verdadeiro quando o tempo maximo estourou nesta leitura; falso quando terminou dentro do tempo. Se a acao lanca, nao
        /// ha retorno: a excecao segue para o chamador.
        /// </returns>
        public async Task<bool> ExecutarAsync(string chaveIp, TimeSpan tempoMaximo, Action abortar, Func<Task> acao)
        {
            if (!TentarOcupar(chaveIp))
            {
                throw new LimiteExcedidoException(ConstantsMessage.ErroLimiteRequisicoes);
            }

            bool estourou = false;

            try
            {
                if (!TentarEntrarNaJanela())
                {
                    throw new LimiteExcedidoException(ConstantsMessage.ErroLimiteRequisicoes);
                }

                using CancellationTokenSource limiteDeTempo = new CancellationTokenSource(tempoMaximo);
                using CancellationTokenRegistration registro = limiteDeTempo.Token.Register(abortar);

                await acao();

                estourou = limiteDeTempo.IsCancellationRequested;
            }
            finally
            {
                Liberar(chaveIp);
            }

            return estourou;
        }

        /// <summary>Libera o limitador e o semaforo (singleton, descartado pelo container ao encerrar).</summary>
        public void Dispose()
        {
            _limitador.Dispose();
            _simultaneas.Dispose();
        }
    }
}
