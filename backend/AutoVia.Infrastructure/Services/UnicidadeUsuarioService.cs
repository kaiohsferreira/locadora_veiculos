using AutoVia.Communication.CustomExceptions;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using System;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Unicidade do e-mail entre usuarios da plataforma (clientes e funcionarios de todas as locadoras). Normaliza o e-mail uma
    /// vez e confere as DUAS fontes sempre, sem atalho, para o tempo de resposta nao revelar o perfil da conta. Nada e gravado e
    /// o e-mail nunca vai para o log nem para a excecao.
    /// </summary>
    public class UnicidadeUsuarioService : IUnicidadeUsuarioService
    {
        private readonly IClienteRepository _clienteRepository;
        private readonly IEmpresaRepository _empresaRepository;
        private readonly ILogService _logService;

        public UnicidadeUsuarioService(IClienteRepository clienteRepository, IEmpresaRepository empresaRepository, ILogService logService)
        {
            _clienteRepository = clienteRepository;
            _empresaRepository = empresaRepository;
            _logService = logService;
        }

        /// <summary>
        /// Indica se o e-mail esta em uso: cliente (qualquer status, DisabledAt nulo) OU funcionario (DisabledAt nulo, ativo ou
        /// nao, de qualquer locadora). E-mail vazio depois de aparado responde false sem consultar o banco.
        /// </summary>
        public async Task<bool> EmailEmUsoAsync(string email)
        {
            try
            {
                string emailNormalizado = StaticMethods.NormalizarEmail(email);

                if (emailNormalizado.Length == 0)
                {
                    return false;
                }

                bool emailDeCliente = await _clienteRepository.ExistsByEmailAsync(emailNormalizado);
                bool emailDeFuncionario = await _empresaRepository.ExistsFuncionarioByEmailAsync(emailNormalizado);

                bool emailEmUso = emailDeCliente || emailDeFuncionario;

                return emailEmUso;
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarUnicidadeEmail, GetType().ToString());
                throw;
            }
        }
    }
}
