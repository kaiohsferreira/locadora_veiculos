using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Communication.Email;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Email;
using System.Text.RegularExpressions;

namespace AutoVia.Integrations.Requests.Email
{
    /// <summary>
    /// Monta a RequestInfo do envio pelo Resend. Classe pura: nao faz IO e nao captura excecao;
    /// quem chama (ResendEmailProvider) e quem envia e trata o erro.
    ///
    /// Todo pedido leva SensitiveValues = valores protegidos da integracao, a chave de API, o destinatario
    /// e o nome do destinatario, para que nada disso apareca no log. O timeout vem do banco.
    /// </summary>
    public static class ResendEmailRequest
    {
        /// <summary>POST /emails: envia uma mensagem. A chave de idempotencia e o identificador do envio, repetida em todas as tentativas.</summary>
        public static RequestInfo Enviar(ConfiguracaoIntegracao configuracao, string apiKey, EmailMensagem mensagem, string remetenteEmail, string remetenteNome)
        {
            RequestInfo requisicao = new RequestInfo
            {
                BaseUrl = configuracao.BaseUrl,
                Resource = ConstantsEmail.ResendRecursoEmails,
                Method = HttpMethod.Post,
                TimeoutMs = configuracao.TimeoutMs,
                AllowRetry = true,
                IdempotencyKey = mensagem.IdentificadorEnvio,
                Body = MontarCorpo(mensagem, remetenteEmail, remetenteNome),
                SensitiveValues = MontarValoresSensiveis(configuracao, apiKey, mensagem)
            };

            requisicao.Headers[ConstantsEmail.CabecalhoAutorizacao] = ConstantsEmail.PrefixoBearer + apiKey;
            requisicao.Headers[ConstantsEmail.CabecalhoUserAgent] = ConstantsEmail.UserAgentResend;

            return requisicao;
        }

        /// <summary>Valores que nunca podem aparecer em log: protegidos da integracao, chave de API, destinatario e nome, com as variantes.</summary>
        public static List<string> MontarValoresSensiveis(ConfiguracaoIntegracao configuracao, string apiKey, EmailMensagem mensagem)
        {
            List<string> valoresSensiveis = new List<string>();

            foreach (string valorProtegido in configuracao.ProtectedValues)
            {
                SensitiveDataMasker.AdicionarVariantes(valoresSensiveis, valorProtegido);
            }

            SensitiveDataMasker.AdicionarVariantes(valoresSensiveis, apiKey);
            SensitiveDataMasker.AdicionarVariantes(valoresSensiveis, mensagem.DestinatarioEmail);
            SensitiveDataMasker.AdicionarVariantes(valoresSensiveis, mensagem.DestinatarioNome);

            return valoresSensiveis;
        }

        private static ResendCriarEmailRequest MontarCorpo(EmailMensagem mensagem, string remetenteEmail, string remetenteNome)
        {
            ResendCriarEmailRequest corpo = new ResendCriarEmailRequest
            {
                From = string.Format(ConstantsEmail.FormatoRemetente, remetenteNome, remetenteEmail),
                To = new List<string> { mensagem.DestinatarioEmail },
                Subject = mensagem.Assunto,
                Text = mensagem.CorpoTexto,
                Html = string.IsNullOrWhiteSpace(mensagem.CorpoHtml) ? null : mensagem.CorpoHtml,
                Tags = MontarTags(mensagem.Etiqueta)
            };

            return corpo;
        }

        /// <summary>A etiqueta vira tag so quando casa com o padrao do Resend (letras ASCII, numeros, _ e -, ate 256).</summary>
        private static List<ResendTagRequest>? MontarTags(string? etiqueta)
        {
            if (string.IsNullOrEmpty(etiqueta) || !Regex.IsMatch(etiqueta, ConstantsEmail.PadraoEtiquetaResend))
            {
                return null;
            }

            return new List<ResendTagRequest>
            {
                new ResendTagRequest { Name = ConstantsEmail.ResendTagNome, Value = etiqueta }
            };
        }
    }
}
