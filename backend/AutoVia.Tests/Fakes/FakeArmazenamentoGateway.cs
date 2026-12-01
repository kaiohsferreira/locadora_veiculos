using AutoVia.Communication.CustomExceptions;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Armazenamento;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Interfaces;

namespace AutoVia.Tests.Fakes
{
    public sealed class FakeArmazenamentoGateway : IArmazenamentoGateway
    {
        private readonly HashSet<string> _objetos = new HashSet<string>(StringComparer.Ordinal);
        public int UploadCount { get; private set; }
        public int DeleteCount { get; private set; }
        public int HeadCount { get; private set; }
        public bool FalharUpload { get; set; }
        public List<string> UploadKeys { get; } = new List<string>();

        /// <summary>Conteudo recebido em cada EnviarAsync, na ordem (prova que vai o arquivo recodificado, nao o original).</summary>
        public List<byte[]> UploadConteudos { get; } = new List<byte[]>();

        /// <summary>Content-Type recebido em cada EnviarAsync, na ordem.</summary>
        public List<string> UploadContentTypes { get; } = new List<string>();

        public bool ObjetoExiste(string chave) => _objetos.Contains(chave);

        /// <summary>Marca um objeto como existente no armazenamento, sem passar por EnviarAsync (para testar a lista).</summary>
        public void RegistrarObjeto(string chave) => _objetos.Add(chave);

        /// <summary>Quando verdadeiro, ObterUrlAsync lanca a falha de integracao (armazenamento fora do ar, como o gateway real).</summary>
        public bool FalharObterUrl { get; set; }

        /// <summary>Quantas vezes AssinarUrlsAsync foi chamado com pelo menos uma chave.</summary>
        public int AssinaturaLoteCount { get; private set; }

        /// <summary>Todas as chaves pedidas em AssinarUrlsAsync, na ordem.</summary>
        public List<string> ChavesAssinadas { get; } = new List<string>();

        /// <summary>Quando verdadeiro, AssinarUrlsAsync lanca a falha de integracao generica de assinatura.</summary>
        public bool FalharAssinatura { get; set; }

        /// <summary>Chaves que AssinarUrlsAsync deixa de devolver no lote (chave ausente no retorno do armazenamento).</summary>
        public List<string> ChavesOmitidasNaAssinatura { get; } = new List<string>();

        /// <summary>Quando verdadeiro, AssinarUrlsAsync lanca uma excecao nao prevista (nao e IntegrationException).</summary>
        public bool LancarExcecaoGenericaAssinatura { get; set; }

        /// <summary>Quando verdadeiro, AssinarUrlsAsync lanca OperationCanceledException com o token recebido (cancelamento do chamador).</summary>
        public bool LancarCancelamentoAssinatura { get; set; }

        /// <summary>Quando verdadeiro, RemoverAsync lanca a falha de integracao generica de remocao e o objeto continua existindo.</summary>
        public bool FalharRemocao { get; set; }

        /// <summary>As chaves pedidas em RemoverAsync, na ordem.</summary>
        public List<string> RemoveKeys { get; } = new List<string>();

        /// <summary>Quando verdadeiro, EnviarAsync lanca IntegrationException (falha do armazenamento, como o gateway real: vira 502).</summary>
        public bool FalharEnvioIntegracao { get; set; }

        /// <summary>Ordem de todas as chamadas de envio e remocao, como "enviar:chave" e "remover:chave" (prova a ordem do servico).</summary>
        public List<string> Sequencia { get; } = new List<string>();

        /// <summary>Chave cuja remocao falha com a falha de integracao (as outras remocoes funcionam). Nulo = nenhuma.</summary>
        public string? ChaveQueFalhaNaRemocao { get; set; }

        public Task<ArquivoArmazenado> EnviarAsync(string chave, byte[] conteudo, string contentType, CancellationToken cancellationToken = default)
        {
            UploadCount++;
            Sequencia.Add("enviar:" + chave);
            UploadKeys.Add(chave);
            UploadConteudos.Add(conteudo);
            UploadContentTypes.Add(contentType);
            if (FalharUpload) throw new InvalidOperationException("Storage unavailable");
            if (FalharEnvioIntegracao) throw new IntegrationException(ConstantsIntegration.Armazenamento, ConstantsMessage.ErroArmazenamentoEnviar);
            _objetos.Add(chave);
            return Task.FromResult(CriarUrl());
        }

        public Task<ArquivoArmazenado?> ObterUrlAsync(string chave, CancellationToken cancellationToken = default)
        {
            HeadCount++;
            if (FalharObterUrl) throw new IntegrationException(ConstantsIntegration.Armazenamento, ConstantsMessage.ErroArmazenamentoObterUrl);
            return Task.FromResult(_objetos.Contains(chave) ? CriarUrl() : null);
        }

        public Task<IReadOnlyDictionary<string, ArquivoArmazenado>> AssinarUrlsAsync(IReadOnlyCollection<string> chaves, CancellationToken cancellationToken = default)
        {
            if (chaves.Count == 0)
            {
                return Task.FromResult<IReadOnlyDictionary<string, ArquivoArmazenado>>(new Dictionary<string, ArquivoArmazenado>(StringComparer.Ordinal));
            }

            AssinaturaLoteCount++;
            ChavesAssinadas.AddRange(chaves);
            if (FalharAssinatura) throw new IntegrationException(ConstantsIntegration.Armazenamento, ConstantsMessage.ErroArmazenamentoObterUrl);
            if (LancarExcecaoGenericaAssinatura) throw new InvalidOperationException("Assinatura indisponivel no teste");
            if (LancarCancelamentoAssinatura) throw new OperationCanceledException(cancellationToken);

            DateTimeOffset expiraEm = DateTimeOffset.UtcNow.AddMinutes(5);
            Dictionary<string, ArquivoArmazenado> arquivos = new Dictionary<string, ArquivoArmazenado>(StringComparer.Ordinal);
            foreach (string chave in chaves)
            {
                if (ChavesOmitidasNaAssinatura.Contains(chave))
                {
                    continue;
                }

                if (!arquivos.ContainsKey(chave))
                {
                    arquivos[chave] = new ArquivoArmazenado("https://storage.example/foto/" + Uri.EscapeDataString(chave), expiraEm);
                }
            }
            return Task.FromResult<IReadOnlyDictionary<string, ArquivoArmazenado>>(arquivos);
        }

        /// <summary>Token recebido na ultima chamada de RemoverAsync (a compensacao do envio deve receber CancellationToken.None).</summary>
        public CancellationToken UltimoTokenRemocao { get; private set; }

        public Task RemoverAsync(string chave, CancellationToken cancellationToken = default)
        {
            DeleteCount++;
            Sequencia.Add("remover:" + chave);
            RemoveKeys.Add(chave);
            UltimoTokenRemocao = cancellationToken;
            if (FalharRemocao) throw new IntegrationException(ConstantsIntegration.Armazenamento, ConstantsMessage.ErroArmazenamentoRemover);
            if (chave == ChaveQueFalhaNaRemocao) throw new IntegrationException(ConstantsIntegration.Armazenamento, ConstantsMessage.ErroArmazenamentoRemover);
            _objetos.Remove(chave);
            return Task.CompletedTask;
        }

        private static ArquivoArmazenado CriarUrl() => new ArquivoArmazenado("https://storage.example/foto", DateTimeOffset.UtcNow.AddMinutes(5));
    }
}
