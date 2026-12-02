using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using FluentValidation;
using FluentValidation.Results;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Bloqueio e desbloqueio do cliente pela area do administrador geral. Ordem: cliente (404); gravacao so quando o estado
    /// difere; Invalidar da sessao sempre, logo depois da gravacao (para o cache desta instancia cair mesmo se a limpeza falhar);
    /// desativacao dos links de recuperacao pendentes do cliente, sempre (exclusao logica, tambem no mesmo estado); registro
    /// informativo sem nome, CPF nem e-mail. A recusa 404 deixa registro com o motivo. O DisabledAt do
    /// cliente nunca muda.
    /// </summary>
    public class PlataformaClienteSituacaoService : IPlataformaClienteSituacaoService
    {
        private readonly IClienteRepository _clienteRepository;
        private readonly IRedefinicaoSenhaRepository _redefinicaoSenhaRepository;
        private readonly ISessaoService _sessaoService;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ILogService _logService;

        public PlataformaClienteSituacaoService(
            IClienteRepository clienteRepository,
            IRedefinicaoSenhaRepository redefinicaoSenhaRepository,
            ISessaoService sessaoService,
            IContextoEmpresa contextoEmpresa,
            ILogService logService)
        {
            _clienteRepository = clienteRepository;
            _redefinicaoSenhaRepository = redefinicaoSenhaRepository;
            _sessaoService = sessaoService;
            _contextoEmpresa = contextoEmpresa;
            _logService = logService;
        }

        /// <summary>
        /// Bloqueia (ativo = false) ou desbloqueia (ativo = true) o cliente. Cliente inexistente ou desativado responde 404 (com registro).
        /// Ativo ausente chega como 400.
        /// </summary>
        public async Task AlterarSituacaoClienteAsync(int idCliente, SituacaoClienteVO situacaoVO)
        {
            try
            {
                bool? ativoInformado = situacaoVO.Ativo;

                if (!ativoInformado.HasValue)
                {
                    throw CriarErroCampoAtivoAusente();
                }

                bool ativo = ativoInformado.Value;
                Cliente? cliente = await _clienteRepository.FindByIdPlataformaAsync(idCliente);

                if (cliente == null)
                {
                    RegistrarRecusa(idCliente, ativo, ConstantsValues.MotivoRecusaNaoEncontrado);

                    throw new NotFoundException(ConstantsMessage.ErroClienteNaoEncontrada);
                }

                bool mudou = cliente.Ativo != ativo;

                if (mudou)
                {
                    bool gravou = await _clienteRepository.SetAtivoAsync(idCliente, ativo);

                    if (!gravou)
                    {
                        RegistrarRecusa(idCliente, ativo, ConstantsValues.MotivoRecusaNaoEncontrado);

                        throw new NotFoundException(ConstantsMessage.ErroClienteNaoEncontrada);
                    }
                }

                _sessaoService.Invalidar(PerfilUsuario.CLIENTE, idCliente);
                await _redefinicaoSenhaRepository.DesativarPendentesDoClienteAsync(idCliente);
                RegistrarSituacao(idCliente, ativo, mudou);
            }
            catch (ValidationException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAlterarSituacaoPlataformaCliente, GetType().ToString());
                throw;
            }
        }

        /// <summary>Monta o erro 400 quando o campo ativo nao chega (o validador ja recusa; isto e a defesa do servico).</summary>
        private static ValidationException CriarErroCampoAtivoAusente()
        {
            ValidationFailure falha = new ValidationFailure(ConstantsValues.NomeCampoSituacaoAtivo, ConstantsMessage.ErroRequisicaoInvalida);

            return new ValidationException(new List<ValidationFailure> { falha });
        }

        /// <summary>Registro informativo da troca de situacao: operador, acao (com SEM_EFEITO quando nada mudou) e id do cliente.</summary>
        private void RegistrarSituacao(int idCliente, bool ativo, bool mudou)
        {
            string mensagem;

            if (ativo)
            {
                mensagem = mudou ? ConstantsMessage.LogPlataformaUsuariosDesbloquearCliente : ConstantsMessage.LogPlataformaUsuariosDesbloquearClienteSemEfeito;
            }
            else
            {
                mensagem = mudou ? ConstantsMessage.LogPlataformaUsuariosBloquearCliente : ConstantsMessage.LogPlataformaUsuariosBloquearClienteSemEfeito;
            }

            _logService.WriteInfo(string.Format(mensagem, _contextoEmpresa.IdFuncionario, idCliente), GetType().ToString());
        }

        /// <summary>Registro informativo da recusa (404): operador, cliente alvo (so o id) e motivo curto.</summary>
        private void RegistrarRecusa(int idCliente, bool ativo, string motivo)
        {
            string mensagem = ativo ? ConstantsMessage.LogPlataformaUsuariosDesbloquearClienteRecusado : ConstantsMessage.LogPlataformaUsuariosBloquearClienteRecusado;

            _logService.WriteInfo(string.Format(mensagem, _contextoEmpresa.IdFuncionario, idCliente, motivo), GetType().ToString());
        }
    }
}
