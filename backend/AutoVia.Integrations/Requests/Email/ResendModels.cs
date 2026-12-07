using System.Text.Json.Serialization;

namespace AutoVia.Integrations.Requests.Email
{
    /// <summary>Corpo do POST /emails do Resend (DTO interno, nao sai da biblioteca). Campos nulos nao vao no JSON.</summary>
    public class ResendCriarEmailRequest
    {
        [JsonPropertyName("from")]
        public string From { get; set; } = string.Empty;

        [JsonPropertyName("to")]
        public List<string> To { get; set; } = new List<string>();

        [JsonPropertyName("subject")]
        public string Subject { get; set; } = string.Empty;

        [JsonPropertyName("text")]
        public string Text { get; set; } = string.Empty;

        [JsonPropertyName("html")]
        public string? Html { get; set; }

        [JsonPropertyName("tags")]
        public List<ResendTagRequest>? Tags { get; set; }
    }

    /// <summary>Tag do envio (so a etiqueta da mensagem, quando for valida para o Resend).</summary>
    public class ResendTagRequest
    {
        [JsonPropertyName("name")]
        public string Name { get; set; } = string.Empty;

        [JsonPropertyName("value")]
        public string Value { get; set; } = string.Empty;
    }
}
