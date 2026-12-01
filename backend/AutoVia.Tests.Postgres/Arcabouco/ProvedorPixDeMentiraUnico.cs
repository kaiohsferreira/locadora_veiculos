using System.Collections.Concurrent;
using System.Threading;
using AutoVia.Core.ServicesInterface;
using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Communication.Pix;
using AutoVia.Integrations.Helpers.Pix;
using AutoVia.Integrations.Interfaces;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Provedor de PIX de MENTIRA com o nome do FAKE ("FAKE"), registrado no lugar dele pela fabrica quando o cenario pede.
    /// Dois modos:
    /// - por referencia (padrao): a mesma referencia devolve a mesma cobranca, como o FAKE real (usado pelas provas de
    ///   recuperacao de cancelamento, que dependem de o provedor devolver a cobranca cancelada para a mesma referencia);
    /// - identificador unico por chamada: cada criacao gera um identificador novo, como o Mercado Pago sem chave de
    ///   idempotencia (usado pela corrida de geracao, em que o PIX perdedor precisa ser descartado de verdade).
    /// Cancelar uma cobranca nao paga a deixa CANCELADA SEM validade (como o provedor real devolve).
    /// </summary>
    public sealed class ProvedorPixDeMentiraUnico : IPixProvider
    {
        /// <summary>Prefixo do identificador unico gerado por chamada.</summary>
        public const long PrimeiroIdentificadorNumerico = 900000L;

        private long _sequencia = PrimeiroIdentificadorNumerico;

        private readonly ConcurrentDictionary<string, PixCobrancaResultado> _cobrancas = new ConcurrentDictionary<string, PixCobrancaResultado>();
        private readonly ConcurrentDictionary<string, string> _idPorReferencia = new ConcurrentDictionary<string, string>();
        private readonly IRelogio _relogio;
        private readonly bool _identificadorUnicoPorChamada;

        /// <summary>Cria o provedor com o relogio do cenario e o modo de identificador.</summary>
        public ProvedorPixDeMentiraUnico(IRelogio relogio, bool identificadorUnicoPorChamada)
        {
            _relogio = relogio;
            _identificadorUnicoPorChamada = identificadorUnicoPorChamada;
        }

        /// <summary>Nome usado pela selecao de provedor da API (o mesmo do FAKE).</summary>
        public string Nome => ConstantsPix.ProvedorFake;

        /// <summary>Quantas cobrancas foram criadas de verdade no provedor (chamadas que nao caíram na mesma referencia).</summary>
        public int Criadas => _cobrancas.Count;

        /// <summary>Quantas cobrancas estao AGUARDANDO_PAGAMENTO agora (o que ficou "vivo" no provedor).</summary>
        public int Vivas
        {
            get
            {
                int total = 0;

                foreach (PixCobrancaResultado cobranca in _cobrancas.Values)
                {
                    if (cobranca.Status == PixStatusCobranca.AGUARDANDO_PAGAMENTO)
                    {
                        total++;
                    }
                }

                return total;
            }
        }

        /// <summary>Referencia gravada na cobranca do identificador informado (vazia se nao existe).</summary>
        public string ReferenciaDe(string identificador)
        {
            return _cobrancas.TryGetValue(identificador, out PixCobrancaResultado? cobranca) && cobranca != null ? cobranca.ReferenciaExterna : string.Empty;
        }

        /// <summary>Quantas cobrancas do pagamento informado (referencia PAG-{id} ou PAG-{id}-...) estao vivas (AGUARDANDO_PAGAMENTO).</summary>
        public int VivasDaCobranca(int idPagamento)
        {
            string exata = "PAG-" + idPagamento.ToString(System.Globalization.CultureInfo.InvariantCulture);
            string prefixo = exata + "-";
            int total = 0;

            foreach (PixCobrancaResultado cobranca in _cobrancas.Values)
            {
                bool mesmaCobranca = cobranca.ReferenciaExterna == exata || cobranca.ReferenciaExterna.StartsWith(prefixo, StringComparison.Ordinal);

                if (mesmaCobranca && cobranca.Status == PixStatusCobranca.AGUARDANDO_PAGAMENTO)
                {
                    total++;
                }
            }

            return total;
        }

        /// <summary>Status guardado da cobranca do identificador informado (nulo se nao existe).</summary>
        public PixStatusCobranca? StatusDe(string identificador)
        {
            return _cobrancas.TryGetValue(identificador, out PixCobrancaResultado? cobranca) && cobranca != null ? cobranca.Status : null;
        }

        /// <summary>Cancela no provedor de mentira a cobranca informada (simula o cancelamento feito fora do banco, na corrida).</summary>
        public void CancelarPeloTeste(string identificador)
        {
            PixCobrancaResultado cobranca = _cobrancas[identificador];

            if (cobranca.Status == PixStatusCobranca.AGUARDANDO_PAGAMENTO)
            {
                cobranca.Status = PixStatusCobranca.CANCELADA;
                cobranca.ExpiraEm = null;
            }
        }

        /// <summary>Marca a cobranca como paga no provedor de mentira, com a data de aprovacao (o que o cliente faria no banco do PIX).</summary>
        public void MarcarComoPagaPeloTeste(string identificador)
        {
            PixCobrancaResultado cobranca = _cobrancas[identificador];
            cobranca.Status = PixStatusCobranca.PAGA;
            cobranca.PagoEm = _relogio.Agora;
        }

        /// <summary>Cria a cobranca (ou devolve a existente da mesma referencia, no modo por referencia).</summary>
        public Task<PixCobrancaResultado> CriarAsync(ConfiguracaoIntegracao configuracao, PixCobrancaSolicitacao solicitacao, int expiracaoSegundos, CancellationToken cancellationToken = default)
        {
            if (!_identificadorUnicoPorChamada && _idPorReferencia.TryGetValue(solicitacao.ReferenciaExterna, out string? existente) && existente != null)
            {
                return Task.FromResult(_cobrancas[existente]);
            }

            string identificador = _identificadorUnicoPorChamada
                ? Interlocked.Increment(ref _sequencia).ToString(System.Globalization.CultureInfo.InvariantCulture)
                : Interlocked.Increment(ref _sequencia).ToString(System.Globalization.CultureInfo.InvariantCulture);

            PixCobrancaResultado cobranca = new PixCobrancaResultado
            {
                IdentificadorProvedor = identificador,
                ReferenciaExterna = solicitacao.ReferenciaExterna,
                Status = PixStatusCobranca.AGUARDANDO_PAGAMENTO,
                Valor = solicitacao.Valor,
                CopiaECola = "00020126" + identificador,
                QrCodeBase64 = "QR" + identificador,
                ExpiraEm = _relogio.Agora.AddSeconds(expiracaoSegundos),
                Provedor = Nome
            };

            _cobrancas[identificador] = cobranca;
            _idPorReferencia[solicitacao.ReferenciaExterna] = identificador;

            return Task.FromResult(cobranca);
        }

        /// <summary>Devolve o estado guardado da cobranca.</summary>
        public Task<PixCobrancaResultado> ConsultarAsync(ConfiguracaoIntegracao configuracao, string identificadorProvedor, CancellationToken cancellationToken = default)
        {
            PixCobrancaResultado cobranca = _cobrancas[identificadorProvedor];

            return Task.FromResult(cobranca);
        }

        /// <summary>Cancela a cobranca se ainda nao foi paga e devolve o estado resultante.</summary>
        public Task<PixCobrancaResultado> CancelarAsync(ConfiguracaoIntegracao configuracao, string identificadorProvedor, CancellationToken cancellationToken = default)
        {
            CancelarPeloTeste(identificadorProvedor);

            return Task.FromResult(_cobrancas[identificadorProvedor]);
        }
    }
}
