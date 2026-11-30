namespace AutoVia.Integrations.Communication.Multas
{
    /// <summary>Resultado canonico de uma consulta de infracoes.</summary>
    public sealed class MultasConsultaResultado
    {
        public string Provedor { get; init; } = string.Empty;
        public string Ambiente { get; init; } = string.Empty;
        public bool Simulacao { get; init; }
        public IReadOnlyList<MultaResultado> Infracoes { get; init; } = Array.Empty<MultaResultado>();
    }
}
