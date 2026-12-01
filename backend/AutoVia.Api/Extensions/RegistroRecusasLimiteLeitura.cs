using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using System;
using System.Globalization;

namespace AutoVia.Api.Extensions
{
    /// <summary>
    /// Registro AGREGADO das recusas 429 da rota publica de leitura de arquivo e da leitura da CNH, e tambem dos estouros do
    /// tempo maximo da leitura da CNH (informacao, nao erro). Um registro por minuto, no maximo, por motivo, com a contagem
    /// desde o ultimo registro. A primeira ocorrencia grava na hora. Nao leva IP, chave nem URL, e nao guarda um contador por
    /// IP (cresceria com IP forjado).
    /// </summary>
    public sealed class RegistroRecusasLimiteLeitura
    {
        private readonly ILogService _logService;
        private readonly TimeProvider _relogio;
        private readonly object _trava = new object();
        private readonly ContadorDeRecusas _porIp = new ContadorDeRecusas();
        private readonly ContadorDeRecusas _teto = new ContadorDeRecusas();
        private readonly ContadorDeRecusas _cnh = new ContadorDeRecusas();
        private readonly ContadorDeRecusas _estouroCnh = new ContadorDeRecusas();

        public RegistroRecusasLimiteLeitura(ILogService logService, TimeProvider relogio)
        {
            _logService = logService;
            _relogio = relogio;
        }

        /// <summary>E7 (30/11/2026): conta uma recusa do teto da leitura da CNH (vaga, teto por minuto ou IP) e registra agregado; sem IP e sem dado pessoal.</summary>
        public void RegistrarRecusaCnh()
        {
            Registrar(_cnh, ConstantsMessage.LogLeituraCnhRecusaLimite, true);
        }

        /// <summary>
        /// S5c (30/11/2026): conta um estouro do tempo maximo da leitura da CNH, com contador e texto proprios, so com a
        /// quantidade. Gravado como informacao (nao e erro): o estouro e o corte esperado, nao falha do sistema.
        /// </summary>
        public void RegistrarEstouroCnh()
        {
            Registrar(_estouroCnh, ConstantsMessage.LogLeituraCnhEstouroTempo, false);
        }

        /// <summary>Conta uma recusa do limite por IP e registra (agregado) quando passou o intervalo do ultimo registro.</summary>
        public void RegistrarPorIp()
        {
            Registrar(_porIp, ConstantsMessage.LogArmazenamentoLeituraLimitePorIp, true);
        }

        /// <summary>Conta uma recusa do teto da rota e registra (agregado) quando passou o intervalo do ultimo registro.</summary>
        public void RegistrarTeto()
        {
            Registrar(_teto, ConstantsMessage.LogArmazenamentoLeituraTetoDaRota, true);
        }

        /// <summary>Soma a ocorrencia no motivo e grava o registro agregado quando o intervalo ja passou (como erro ou informacao). Seguro para chamadas simultaneas.</summary>
        private void Registrar(ContadorDeRecusas contador, string modeloMensagem, bool comoErro)
        {
            try
            {
                int contagem = 0;
                bool gravar = false;

                lock (_trava)
                {
                    contador.RecusasDesdeUltimoRegistro++;
                    DateTimeOffset agora = _relogio.GetLocalNow();

                    if (contador.UltimoRegistro == null
                        || agora - contador.UltimoRegistro.Value >= TimeSpan.FromSeconds(ConstantsValues.IntervaloRegistroRecusaLimiteSegundos))
                    {
                        gravar = true;
                        contagem = contador.RecusasDesdeUltimoRegistro;
                        contador.RecusasDesdeUltimoRegistro = 0;
                        contador.UltimoRegistro = agora;
                    }
                }

                if (gravar)
                {
                    string mensagem = string.Format(CultureInfo.InvariantCulture, modeloMensagem, contagem);

                    if (comoErro)
                    {
                        _logService.Write(mensagem, ConstantsMessage.ErroLimiteRequisicoes, GetType().ToString());
                    }
                    else
                    {
                        _logService.WriteInfo(mensagem, GetType().ToString());
                    }
                }
            }
            catch (Exception ex)
            {
                _logService.Write(ex.GetType().Name, ConstantsMessage.ErroInterno, GetType().ToString());
            }
        }

        /// <summary>Contagem de um motivo e o instante do ultimo registro gravado (nulo antes do primeiro).</summary>
        private sealed class ContadorDeRecusas
        {
            public int RecusasDesdeUltimoRegistro { get; set; }

            public DateTimeOffset? UltimoRegistro { get; set; }
        }
    }
}
