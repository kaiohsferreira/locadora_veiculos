using AutoVia.Integrations.Helpers;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace AutoVia.Integrations.Helpers.Pix
{
    /// <summary>
    /// Conferencia da assinatura do aviso (webhook) do Mercado Pago (P7-BE-03, RF-33; contrato pagamento-webhook v1), em duas
    /// etapas nesta ordem: ConferirFormato (sem segredo: cabecalhos presentes, bem formados e de tamanho certo) e ConferirHmac
    /// (com o webhook_secret, pelo HmacSignature, em tempo constante). Assinatura invalida nao lanca excecao: o chamador recebe
    /// o motivo curto (so para log) e decide o 401. Sem janela de tempo no ts (O-2): o ts entra no manifesto como texto recebido.
    /// </summary>
    public static class AssinaturaWebhookMercadoPago
    {
        /// <summary>Partes do x-signature e do x-request-id ja conferidas: ts (texto; nulo quando ausente), v1 e request-id (nulo quando ausente).</summary>
        public sealed record PartesAssinatura(string? Ts, string V1, string? RequestId);

        /// <summary>Resultado da etapa sem segredo: valido, com as partes; ou invalido, com o motivo curto (AUSENTE, FORMATO, V1 ou REQUEST_ID).</summary>
        public sealed record ResultadoFormato(bool Valido, string? Motivo, PartesAssinatura? Partes);

        /// <summary>
        /// Confere o formato dos cabecalhos sem o segredo. x-signature: presente, no maximo 256 caracteres, pares separados por
        /// virgula, cada par com '=' (corte no primeiro sinal), sem chave repetida (sem diferenciar maiusculas), espacos aparados,
        /// chave desconhecida ignorada, v1 com 64 hexadecimais. ts ausente ou vazio sai do manifesto; ts com valor so com digitos
        /// (1 a 20), senao FORMATO. x-request-id: ausente ou
        /// vazio sai do manifesto; quando vem, ate 128 caracteres de [A-Za-z0-9._:-].
        /// </summary>
        public static ResultadoFormato ConferirFormato(string? xSignature, string? xRequestId)
        {
            if (string.IsNullOrWhiteSpace(xSignature))
            {
                return Invalido(ConstantsWebhookPix.MotivoAusente);
            }

            if (xSignature.Length > ConstantsWebhookPix.TamanhoMaximoAssinatura)
            {
                return Invalido(ConstantsWebhookPix.MotivoFormato);
            }

            Dictionary<string, string> pares = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            string[] partes = xSignature.Split(ConstantsWebhookPix.SeparadorPares);

            foreach (string parte in partes)
            {
                int posicao = parte.IndexOf(ConstantsWebhookPix.SeparadorChaveValor);

                if (posicao < 0)
                {
                    return Invalido(ConstantsWebhookPix.MotivoFormato);
                }

                string chave = parte.Substring(0, posicao).Trim();
                string valor = parte.Substring(posicao + 1).Trim();

                if (pares.ContainsKey(chave))
                {
                    return Invalido(ConstantsWebhookPix.MotivoFormato);
                }

                pares.Add(chave, valor);
            }

            string? v1Recebido;

            if (!pares.TryGetValue(ConstantsWebhookPix.ParV1, out v1Recebido) || string.IsNullOrEmpty(v1Recebido) || !Regex.IsMatch(v1Recebido, ConstantsWebhookPix.PadraoV1))
            {
                return Invalido(ConstantsWebhookPix.MotivoV1);
            }

            string? tsRecebido;
            string? ts = null;

            if (pares.TryGetValue(ConstantsWebhookPix.ParTs, out tsRecebido) && !string.IsNullOrWhiteSpace(tsRecebido))
            {
                // Com valor, o ts tem de ser so digitos (1 a 20), antes de qualquer segredo (contrato A3).
                if (!Regex.IsMatch(tsRecebido, ConstantsWebhookPix.PadraoTs))
                {
                    return Invalido(ConstantsWebhookPix.MotivoFormato);
                }

                ts = tsRecebido;
            }

            string? requestId = null;

            if (!string.IsNullOrWhiteSpace(xRequestId))
            {
                if (xRequestId.Length > ConstantsWebhookPix.TamanhoMaximoRequestId || !Regex.IsMatch(xRequestId, ConstantsWebhookPix.PadraoRequestId))
                {
                    return Invalido(ConstantsWebhookPix.MotivoRequestId);
                }

                requestId = xRequestId;
            }

            PartesAssinatura partesConferidas = new PartesAssinatura(ts, v1Recebido, requestId);

            return new ResultadoFormato(true, null, partesConferidas);
        }

        /// <summary>
        /// Monta o manifesto assinado: id:{data.id em minusculas};request-id:{x-request-id};ts:{ts};, nesta ordem e sem separador
        /// entre eles. Cada segmento entra so quando o valor existe; valor ausente sai junto com o seu par.
        /// </summary>
        public static string MontarManifesto(PartesAssinatura partes, string? dataId)
        {
            StringBuilder manifesto = new StringBuilder();

            if (!string.IsNullOrWhiteSpace(dataId))
            {
                manifesto.Append(string.Format(CultureInfo.InvariantCulture, ConstantsWebhookPix.SegmentoId, dataId.ToLowerInvariant()));
            }

            if (!string.IsNullOrWhiteSpace(partes.RequestId))
            {
                manifesto.Append(string.Format(CultureInfo.InvariantCulture, ConstantsWebhookPix.SegmentoRequestId, partes.RequestId));
            }

            if (!string.IsNullOrWhiteSpace(partes.Ts))
            {
                manifesto.Append(string.Format(CultureInfo.InvariantCulture, ConstantsWebhookPix.SegmentoTs, partes.Ts));
            }

            return manifesto.ToString();
        }

        /// <summary>
        /// Confere o HMAC-SHA256 do manifesto com o webhook_secret, em tempo constante (HmacSignature.Verify). Verdadeiro so quando
        /// o segredo existe e o v1 confere. Quem chama recusa com o motivo HMAC.
        /// </summary>
        public static bool ConferirHmac(PartesAssinatura partes, string? dataId, string? segredo)
        {
            if (string.IsNullOrEmpty(segredo))
            {
                return false;
            }

            string manifesto = MontarManifesto(partes, dataId);

            return HmacSignature.Verify(manifesto, segredo, partes.V1);
        }

        private static ResultadoFormato Invalido(string motivo)
        {
            return new ResultadoFormato(false, motivo, null);
        }
    }
}
