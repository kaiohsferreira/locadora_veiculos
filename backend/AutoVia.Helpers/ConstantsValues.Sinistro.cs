namespace AutoVia.Helpers
{
    /// <summary>Valores do sinistro (P9-BE-02 e P9-BE-03).</summary>
    public static partial class ConstantsValues
    {
        /// <summary>Tamanho máximo da descrição (o mesmo aceito pela integração da seguradora).</summary>
        public const int TamanhoMaximoDescricaoSinistro = 1000;

        /// <summary>Tamanho máximo da observação da linha do tempo (coluna sinistro_historico.observacao).</summary>
        public const int TamanhoMaximoObservacaoSinistro = 500;

        /// <summary>Prefixo da referência do sinistro enviada à seguradora ("SIN-123").</summary>
        public const string PrefixoReferenciaSinistro = "SIN-";
    }
}
