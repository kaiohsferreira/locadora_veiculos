namespace AutoVia.Helpers;

public static partial class ConstantsValues
{
    public const string ProvedorMultasFake = "FAKE";
    public const string AmbienteMultasSandbox = "SANDBOX";

    /// <summary>Politica de limite das consultas de multas da locacao (por IP, janela de um minuto).</summary>
    public const string PoliticaLimiteConsultaMultas = "AutoViaConsultaMultas";

    /// <summary>Chave de configuracao do limite de consultas de multas por minuto e por IP.</summary>
    public const string ChaveLimiteConsultaMultas = "Multas:LimiteConsultaPorMinuto";

    /// <summary>Padrao do limite de consultas de multas por minuto e por IP.</summary>
    public const int LimiteConsultaMultasPorMinutoPadrao = 10;
}
