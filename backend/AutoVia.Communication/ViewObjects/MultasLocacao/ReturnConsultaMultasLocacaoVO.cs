namespace AutoVia.Communication.ViewObjects.MultasLocacao;

public sealed class ReturnConsultaMultasLocacaoVO
{
    public int IdLocacao { get; set; }
    public string Placa { get; set; } = string.Empty;
    public string InicioStr { get; set; } = string.Empty;
    public string FimStr { get; set; } = string.Empty;
    public string Provedor { get; set; } = string.Empty;
    public string Ambiente { get; set; } = string.Empty;
    public bool Simulacao { get; set; }
    public int QuantidadeConsultada { get; set; }
    public int QuantidadeLancada { get; set; }
    public int QuantidadeJaLancada { get; set; }
    public decimal TotalLancado { get; set; }
    public string TotalLancadoStr { get; set; } = string.Empty;
}
