using System.Text.Json;
using System.Text.Json.Nodes;

namespace AutoVia.Core.Regras;

/// <summary>
/// Ligacao entre a apuracao e a cobranca que ela lancou, guardada no snapshot (Resultado.IdPagamentoLancado). O Core nao enxerga os
/// tipos que o servico serializa: os nomes ficam em constantes, e um teste os compara com nameof(...) do SnapshotApuracao e do
/// ReturnApuracaoCobrancasExtrasVO (trocar um nome la quebra o teste, nao devolve nulo em silencio). Funcoes puras, sem banco e sem log.
/// </summary>
public static class LigacaoApuracaoSnapshot
{
    /// <summary>Nome do objeto de resultado no snapshot (SnapshotApuracao.Resultado).</summary>
    public const string NomeResultado = "Resultado";

    /// <summary>Nome do identificador do pagamento lancado (ReturnApuracaoCobrancasExtrasVO.IdPagamentoLancado).</summary>
    public const string NomeIdPagamentoLancado = "IdPagamentoLancado";

    /// <summary>Identificador do pagamento lancado pela apuracao, ou nulo quando o snapshot nao tem Resultado ou a ligacao.</summary>
    public static int? LerIdPagamentoLancado(string snapshotJson)
    {
        using JsonDocument documento = JsonDocument.Parse(snapshotJson);

        if (documento.RootElement.ValueKind != JsonValueKind.Object
            || !documento.RootElement.TryGetProperty(NomeResultado, out JsonElement resultado)
            || resultado.ValueKind != JsonValueKind.Object
            || !resultado.TryGetProperty(NomeIdPagamentoLancado, out JsonElement identificador)
            || identificador.ValueKind != JsonValueKind.Number)
        {
            return null;
        }

        int idPagamento = identificador.GetInt32();

        return idPagamento;
    }

    /// <summary>Texto do snapshot com a ligacao gravada, ou nulo quando nao ha objeto Resultado (nada e gravado nesse caso).</summary>
    public static string? GravarIdPagamentoLancado(string snapshotJson, int idPagamento)
    {
        if (JsonNode.Parse(snapshotJson) is not JsonObject raiz || raiz[NomeResultado] is not JsonObject resultado)
        {
            return null;
        }

        resultado[NomeIdPagamentoLancado] = JsonValue.Create(idPagamento);
        string texto = raiz.ToJsonString();

        return texto;
    }
}
