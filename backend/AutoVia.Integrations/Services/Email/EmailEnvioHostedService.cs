using AutoVia.Communication.CustomExceptions;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Email;
using AutoVia.Integrations.Helpers.Email;
using AutoVia.Integrations.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using System.Text.RegularExpressions;

namespace AutoVia.Integrations.Services.Email
{
    /// <summary>
    /// Servico hospedado que consome a IEmailFila. Para cada mensagem cria um escopo e chama o IEmailGateway.
    /// Falha de envio so vai para o log (sem conteudo da mensagem) e nao derruba o servico.
    /// Encerra limpo quando a aplicacao desliga. Mensagens ainda na fila se perdem no restart.
    /// </summary>
    public class EmailEnvioHostedService : BackgroundService
    {
        private readonly IEmailFila _fila;
        private readonly IServiceScopeFactory _escopos;
        private readonly ILogService _logService;

        public EmailEnvioHostedService(IEmailFila fila, IServiceScopeFactory escopos, ILogService logService)
        {
            _fila = fila;
            _escopos = escopos;
            _logService = logService;
        }

        /// <summary>Le a fila ate o desligamento da aplicacao.</summary>
        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            try
            {
                await foreach (EmailMensagem mensagem in _fila.Leitor.ReadAllAsync(stoppingToken))
                {
                    await EnviarAsync(mensagem, stoppingToken);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                // Desligamento da aplicacao: encerra o leitor sem erro.
            }
            catch (Exception ex)
            {
                _logService.Write(
                    string.Format(ConstantsMessage.LogEmailTipoFalha, ex.GetType().Name),
                    ConstantsMessage.ErroEmailProcessarFila,
                    GetType().ToString());
            }
        }

        /// <summary>Envia uma mensagem num escopo proprio. Falha vai so para o log.</summary>
        private async Task EnviarAsync(EmailMensagem mensagem, CancellationToken stoppingToken)
        {
            try
            {
                using IServiceScope escopo = _escopos.CreateScope();
                IEmailGateway gateway = escopo.ServiceProvider.GetRequiredService<IEmailGateway>();

                await gateway.EnviarAsync(mensagem, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                throw;
            }
            catch (BusinessException ex)
            {
                RegistrarDescarte(mensagem, ex.Message);
            }
            catch (IntegrationException ex)
            {
                RegistrarDescarte(mensagem, ex.Message);
            }
            catch (Exception ex)
            {
                RegistrarDescarte(mensagem, string.Format(ConstantsMessage.LogEmailTipoFalha, ex.GetType().Name));
            }
        }

        /// <summary>Registra a mensagem descartada: etiqueta, identificador e motivo (nunca destinatario, assunto ou corpo).</summary>
        private void RegistrarDescarte(EmailMensagem mensagem, string motivo)
        {
            _logService.Write(
                string.Format(ConstantsMessage.LogEmailMensagemDescartada, mensagem.Etiqueta ?? ConstantsEmail.MarcadorAusente, IdentificadorParaLog(mensagem.IdentificadorEnvio), motivo),
                ConstantsMessage.ErroEmailEnviar,
                GetType().ToString());
        }

        /// <summary>Identificador so vai para o log quando casa com o padrao: nulo, vazio ou fora do padrao vira o marcador.</summary>
        private static string IdentificadorParaLog(string? identificador)
        {
            if (string.IsNullOrWhiteSpace(identificador)
                || identificador.Length > ConstantsEmail.IdentificadorEnvioTamanhoMaximo
                || !Regex.IsMatch(identificador, ConstantsEmail.PadraoIdentificadorEnvio))
            {
                return ConstantsEmail.MarcadorAusente;
            }

            return identificador;
        }
    }
}
