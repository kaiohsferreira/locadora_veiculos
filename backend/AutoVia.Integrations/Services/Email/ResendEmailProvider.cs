using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Communication.Email;
using AutoVia.Integrations.Helpers.Email;
using AutoVia.Integrations.Interfaces;
using AutoVia.Integrations.Requests.Email;
using System.Text.RegularExpressions;

namespace AutoVia.Integrations.Services.Email
{
    /// <summary>
    /// Provedor de envio pela API do Resend (Nome = RESEND). Usa IComunicacaoService para toda chamada HTTP;
    /// o pedido e montado por ResendEmailRequest.
    ///
    /// Antes da rede, confere o endereco base (oficial), a chave (protegida e com prefixo re_), o remetente
    /// e, fora de PRODUCAO, o dominio do destinatario (resend.dev). Erros do Resend viram excecao de negocio
    /// (400 e 422, recusada) ou de integracao (credencial, limite, indisponivel, resposta inesperada).
    /// Chave, destinatario, nome, assunto, corpo e o texto devolvido pelo Resend nunca entram em mensagem ou log.
    /// O registro de falha esperada e feito pelo EmailGateway, uma vez.
    /// </summary>
    public class ResendEmailProvider : IEmailProvider
    {
        private readonly IComunicacaoService _comunicacao;
        private readonly ILogService _logService;

        public ResendEmailProvider(IComunicacaoService comunicacao, ILogService logService)
        {
            _comunicacao = comunicacao;
            _logService = logService;
        }

        public string Nome => ConstantsEmail.ProvedorResend;

        /// <summary>Confere as travas, envia a mensagem pela API do Resend e traduz a resposta HTTP em excecao.</summary>
        public async Task EnviarAsync(ConfiguracaoIntegracao configuracao, EmailMensagem mensagem, string remetenteEmail, string remetenteNome, CancellationToken cancellationToken = default)
        {
            try
            {
                ValidarBaseUrl(configuracao);
                string apiKey = configuracao.GetRequired(ConstantsEmail.ChaveApiKey);
                ValidarChave(configuracao, apiKey);
                ValidarRemetente(configuracao, remetenteEmail, remetenteNome);
                ValidarAmbiente(configuracao, mensagem);

                RequestInfo requisicao = ResendEmailRequest.Enviar(configuracao, apiKey, mensagem, remetenteEmail, remetenteNome);
                RequestResponse<string> resposta = await _comunicacao.SendAsync<string>(requisicao, cancellationToken);

                if (!resposta.IsSuccess)
                {
                    throw ConstruirErroHttp(resposta, configuracao.Codigo);
                }
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (IntegrationException)
            {
                throw;
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex)
            {
                // Sem o inner: a excecao original pode carregar dado pessoal. So o tipo vai para o log.
                _logService.Write(
                    string.Format(ConstantsMessage.LogEmailTipoFalha, ex.GetType().Name),
                    ConstantsMessage.ErroEmailEnviar,
                    GetType().ToString());
                throw new IntegrationException(configuracao.Codigo, ConstantsMessage.ErroEmailEnviar);
            }
        }

        // ------------------------------------------------------------------
        // Travas antes da rede (todas IntegrationException; nenhuma repete valor de configuracao)
        // ------------------------------------------------------------------

        /// <summary>So aceita o endereco oficial do Resend, sem diferenciar maiusculas e sem barras finais. Antes da comparacao, recusa caractere fora do ASCII.</summary>
        private static void ValidarBaseUrl(ConfiguracaoIntegracao configuracao)
        {
            if (configuracao.BaseUrl.Any(caractere => caractere > ConstantsEmail.LimiteCaractereAscii))
            {
                throw new IntegrationException(configuracao.Codigo, ConstantsMessage.ErroEmailResendBaseUrlInvalida);
            }

            string baseUrl = configuracao.BaseUrl.TrimEnd('/');

            if (!string.Equals(baseUrl, ConstantsEmail.ResendBaseUrlPermitida, StringComparison.OrdinalIgnoreCase))
            {
                throw new IntegrationException(configuracao.Codigo, ConstantsMessage.ErroEmailResendBaseUrlInvalida);
            }
        }

        /// <summary>A chave precisa estar marcada como protegida e ter o formato re_ (sem espaco, sem quebra de linha, ate 256).</summary>
        private static void ValidarChave(ConfiguracaoIntegracao configuracao, string apiKey)
        {
            if (!configuracao.IsProtected(ConstantsEmail.ChaveApiKey))
            {
                throw new IntegrationException(configuracao.Codigo, ConstantsEmail.ChaveApiKey, ConstantsMessage.ErroEmailResendChaveNaoProtegida);
            }

            if (apiKey.Length > ConstantsEmail.ChaveApiKeyTamanhoMaximo || !Regex.IsMatch(apiKey, ConstantsEmail.PadraoChaveResend))
            {
                throw new IntegrationException(configuracao.Codigo, ConstantsEmail.ChaveApiKey, ConstantsMessage.ErroEmailResendChaveInvalida);
            }
        }

        /// <summary>Remetente: um unico endereco; nome sem caractere que altere o endereco, sem controle e ate 120.</summary>
        private static void ValidarRemetente(ConfiguracaoIntegracao configuracao, string remetenteEmail, string remetenteNome)
        {
            if (remetenteEmail.Length > ConstantsEmail.RemetenteEmailTamanhoMaximo || !Regex.IsMatch(remetenteEmail, ConstantsEmail.PadraoEmailRemetente))
            {
                throw new IntegrationException(configuracao.Codigo, ConstantsEmail.ChaveRemetenteEmail, ConstantsMessage.ErroEmailResendRemetenteInvalido);
            }

            bool nomeInvalido = remetenteNome.Length > ConstantsEmail.RemetenteNomeTamanhoMaximo
                || remetenteNome.IndexOfAny(ConstantsEmail.CaracteresProibidosNomeRemetente) >= 0
                || remetenteNome.Any(caractere => char.IsControl(caractere));

            if (nomeInvalido)
            {
                throw new IntegrationException(configuracao.Codigo, ConstantsEmail.ChaveRemetenteNome, ConstantsMessage.ErroEmailResendRemetenteInvalido);
            }
        }

        /// <summary>Fora de PRODUCAO (SANDBOX e HOMOLOGACAO) so envia para o dominio exato resend.dev, com um unico arroba.</summary>
        private static void ValidarAmbiente(ConfiguracaoIntegracao configuracao, EmailMensagem mensagem)
        {
            if (configuracao.Ambiente == AmbienteIntegracao.PRODUCAO)
            {
                return;
            }

            string dominio = ObterDominio(mensagem.DestinatarioEmail);

            if (!PossuiArrobaUnico(mensagem.DestinatarioEmail) || !string.Equals(dominio, ConstantsEmail.ResendDominioTeste, StringComparison.OrdinalIgnoreCase))
            {
                throw new IntegrationException(configuracao.Codigo, ConstantsMessage.ErroEmailResendDestinatarioForaDoTeste);
            }
        }

        /// <summary>Endereco com exatamente um arroba: zero, ou dois ou mais, e recusado.</summary>
        private static bool PossuiArrobaUnico(string email)
        {
            int posicaoArroba = email.IndexOf(ConstantsEmail.SeparadorDominio);

            return posicaoArroba >= 0 && posicaoArroba == email.LastIndexOf(ConstantsEmail.SeparadorDominio);
        }

        /// <summary>Dominio do endereco: o que vem depois do ULTIMO arroba (vazio se nao houver).</summary>
        private static string ObterDominio(string email)
        {
            int posicaoArroba = email.LastIndexOf(ConstantsEmail.SeparadorDominio);

            return posicaoArroba < 0 ? string.Empty : email.Substring(posicaoArroba + 1);
        }

        // ------------------------------------------------------------------
        // Resposta HTTP do Resend
        // ------------------------------------------------------------------

        /// <summary>Traduz a falha HTTP ou de rede na excecao do contrato. O corpo do Resend nunca entra na mensagem.</summary>
        private static Exception ConstruirErroHttp(RequestResponse<string> resposta, string codigo)
        {
            if (resposta.IsTimeout || resposta.IsNetworkFailure)
            {
                return new IntegrationException(codigo, ConstantsMessage.ErroEmailResendIndisponivel);
            }

            int status = resposta.StatusCode;

            if (status == ConstantsEmail.HttpStatusRequisicaoRecusada || status == ConstantsEmail.HttpStatusNaoProcessavel)
            {
                return new BusinessException(ConstantsMessage.ErroEmailResendRecusado);
            }

            if (status == ConstantsEmail.HttpStatusNaoAutorizado || status == ConstantsEmail.HttpStatusProibido)
            {
                return new IntegrationException(codigo, ConstantsMessage.ErroEmailResendCredencial);
            }

            if (status == ConstantsEmail.HttpStatusLimiteRequisicoes)
            {
                return new IntegrationException(codigo, ConstantsMessage.ErroEmailResendLimite);
            }

            if (status >= ConstantsEmail.HttpStatusErroServidorMinimo || status == 0)
            {
                return new IntegrationException(codigo, ConstantsMessage.ErroEmailResendIndisponivel);
            }

            return new IntegrationException(codigo, ConstantsMessage.ErroEmailResendRespostaInesperada);
        }
    }
}
