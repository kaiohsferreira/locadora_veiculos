namespace AutoVia.Helpers
{
    /// <summary>
    /// Valores da foto da categoria (area da plataforma, parte 2): lado maior da imagem gravada, formato da chave do objeto no
    /// armazenamento, politica de limite por IP do envio, chave de configuracao e padrao do limite, teto do corpo (o do veiculo) e
    /// nome do campo do formulario.
    /// </summary>
    public static partial class ConstantsValues
    {
        /// <summary>Lado maior, em pixels, da foto da categoria gravada no armazenamento (decisao H5 do desenho).</summary>
        public const int LadoMaximoFotoCategoriaPixels = 960;

        /// <summary>Chave do objeto da foto da categoria; {0} = idCategoria e {1} = GUID, formatados com CultureInfo.InvariantCulture.</summary>
        public const string FormatoChaveFotoCategoria = "categorias/{0}/foto/{1}.jpg";

        /// <summary>Formato do GUID dentro da chave da foto da categoria: 32 digitos hexadecimais, sem hifen.</summary>
        public const string FormatoGuidChaveFotoCategoria = "N";

        /// <summary>Nome da politica de limite por IP do envio da foto da categoria (janela de 1 minuto).</summary>
        public const string PoliticaLimiteEnvioFotoCategoria = "AutoViaEnvioFotoCategoria";

        /// <summary>Chave de configuracao do limite por minuto do envio da foto da categoria.</summary>
        public const string ChaveLimiteEnvioFotoCategoria = "Categorias:LimiteEnvioFotoPorMinuto";

        /// <summary>Limite padrao, por minuto e por IP, do envio da foto da categoria.</summary>
        public const int LimiteEnvioFotoCategoriaPorMinutoPadrao = 20;

        /// <summary>Teto do corpo do PUT de foto da categoria: o mesmo do veiculo (10 MiB da foto mais a folga multipart).</summary>
        public const int TamanhoMaximoCorpoFotoCategoria = TamanhoMaximoCorpoFotoVeiculo;

        /// <summary>Nome do campo do formulario (multipart) que recebe a foto da categoria.</summary>
        public const string CampoFotoCategoria = "foto";

        /// <summary>Quantas gravacoes condicionadas da chave da foto o envio tenta (cada uma relê a chave quando outro envio venceu). Estourado, o envio e desfeito e recusado.</summary>
        public const int MaximoTentativasGravacaoChaveFotoCategoria = 3;

        /// <summary>Nome da politica de limite por IP da leitura publica das categorias (pagina inicial e lista publica), separada dos catalogos de veiculo.</summary>
        public const string PoliticaLimiteLeituraPublicaCategorias = "AutoViaLeituraPublicaCategorias";

        /// <summary>Chave de configuracao do limite por minuto da leitura publica das categorias.</summary>
        public const string ChaveLimiteLeituraPublicaCategorias = "Categorias:LimiteLeituraPublicaPorMinuto";

        /// <summary>Limite padrao, por minuto e por IP, da leitura publica das categorias.</summary>
        public const int LimiteLeituraPublicaCategoriasPorMinutoPadrao = 60;
    }
}
