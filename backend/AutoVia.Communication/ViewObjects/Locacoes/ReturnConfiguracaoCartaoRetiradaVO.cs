namespace AutoVia.Communication.ViewObjects.Locacoes
{
    /// <summary>Configuracao publica para tokenizacao; nunca contem credenciais privadas.</summary>
    public sealed class ReturnConfiguracaoCartaoRetiradaVO
    {
        public string Provedor { get; set; } = string.Empty;
        public string ChavePublica { get; set; } = string.Empty;
        public bool ModoSimulacao { get; set; }
    }
}
