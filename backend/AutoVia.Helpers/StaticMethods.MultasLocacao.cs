using System.Globalization;

namespace AutoVia.Helpers;

public static partial class StaticMethods
{
    public static string FormateMultaDateTimeToPTBR(DateTime value)
        => value.ToString(ConstantsValues.FormatoDataHoraSegundos, CultureInfo.GetCultureInfo(ConstantsValues.CulturaPadrao));

    // PostgreSQL timestamp possui precisao de microssegundos; canonizar antes de comparar e persistir.
    public static DateTime NormalizarTimestampMulta(DateTime value)
        => new DateTime(value.Ticks - value.Ticks % 10L, DateTimeKind.Unspecified);

    public static bool? SimulacaoMulta(string? provedor, string? ambiente)
        => string.IsNullOrWhiteSpace(provedor) || string.IsNullOrWhiteSpace(ambiente) ? null
            : string.Equals(provedor, ConstantsValues.ProvedorMultasFake, StringComparison.Ordinal)
                && string.Equals(ambiente, ConstantsValues.AmbienteMultasSandbox, StringComparison.Ordinal);
}
