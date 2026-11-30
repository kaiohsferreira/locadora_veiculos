namespace AutoVia.Communication.ViewObjects.MultasLocacao;

public sealed class ReturnMultaLocacaoVO
{
    public int IdCobranca { get; set; }
    public int IdLocacao { get; set; }
    public string Tipo { get; set; } = string.Empty;
    public string? IdentificadorProvedor { get; set; }
    public string? Provedor { get; set; }
    public string? Ambiente { get; set; }
    public bool? Simulacao { get; set; }
    public string? CodigoInfracao { get; set; }
    public string? DataHoraInfracaoStr { get; set; }
    public string? Descricao { get; set; }
    public decimal Valor { get; set; }
    public string ValorStr { get; set; } = string.Empty;
    public string DataLancamentoStr { get; set; } = string.Empty;
}
