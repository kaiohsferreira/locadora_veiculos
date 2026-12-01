using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Clientes;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Regras de negocio do cliente (RF-07): normaliza a entrada, impede CPF e CNH repetidos entre os clientes
    /// ativos e o e-mail em uso por qualquer usuario da plataforma (409), grava o cadastro PENDENTE com o hash da senha e devolve
    /// so o VO de retorno, sem senha. Tambem responde a verificacao publica de cadastro, so com
    /// a existencia, usando a mesma normalizacao do cadastro. A senha e o valor consultado nunca
    /// vao para o log nem para a excecao. O VO de entrada chega validado pelo validador antes.
    /// </summary>
    public class ClienteService : IClienteService
    {
        private readonly IClienteRepository _clienteRepository;
        private readonly IUnicidadeUsuarioService _unicidadeUsuarioService;
        private readonly ISenhaHasher _senhaHasher;
        private readonly IMapper _mapper;
        private readonly ILogService _logService;
        private readonly IContextoEmpresa _contextoEmpresa;

        public ClienteService(IClienteRepository clienteRepository, IUnicidadeUsuarioService unicidadeUsuarioService, ISenhaHasher senhaHasher, IMapper mapper, ILogService logService, IContextoEmpresa contextoEmpresa)
        {
            _clienteRepository = clienteRepository;
            _unicidadeUsuarioService = unicidadeUsuarioService;
            _senhaHasher = senhaHasher;
            _mapper = mapper;
            _logService = logService;
            _contextoEmpresa = contextoEmpresa;
        }

        /// <summary>
        /// Lista os clientes ativos com vinculo com a empresa do contexto (reserva, locacao ou venda em veiculo dela),
        /// paginados, com filtro opcional por status, ordenados por data de cadastro. Total e pagina usam o mesmo escopo.
        /// </summary>
        public async Task<PaginaVO<ReturnClienteVO>> GetAllAsync(ClienteFiltroVO filtro)
        {
            try
            {
                int idEmpresa = _contextoEmpresa.IdEmpresa;
                int total = await _clienteRepository.CountAsync(idEmpresa, filtro.Status);
                List<Cliente> clientes = await _clienteRepository.FindAllAsync(idEmpresa, filtro.Status, filtro.Deslocamento, filtro.TamanhoPagina);
                List<ReturnClienteVO> itens = _mapper.Map<List<ReturnClienteVO>>(clientes);

                if (!PodeVerCnhCompleta())
                {
                    foreach (ReturnClienteVO item in itens)
                    {
                        item.CnhNumero = StaticMethods.MascararCnh(item.CnhNumero);
                    }
                }

                PaginaVO<ReturnClienteVO> pagina = new PaginaVO<ReturnClienteVO>(itens, total, filtro.Pagina, filtro.TamanhoPagina);

                return pagina;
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
                _logService.Write(ex, ConstantsMessage.ErroListarClientes, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta um cliente ativo, com vinculo com a empresa do contexto, pelo id. Lanca NotFoundException (a mesma
        /// mensagem de inexistente) se nao existir, estiver desativado ou nao tiver vinculo com a empresa.
        /// </summary>
        public async Task<ReturnClienteVO> GetByIdAsync(int idCliente)
        {
            try
            {
                Cliente? cliente = await _clienteRepository.FindByIdAsync(_contextoEmpresa.IdEmpresa, idCliente);

                if (cliente == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroClienteNaoEncontrada);
                }

                ReturnClienteVO retorno = _mapper.Map<ReturnClienteVO>(cliente);

                if (!PodeVerCnhCompleta())
                {
                    retorno.CnhNumero = StaticMethods.MascararCnh(retorno.CnhNumero);
                }

                return retorno;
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
                _logService.Write(ex, ConstantsMessage.ErroBuscarCliente, GetType().ToString());
                throw;
            }
        }

        /// <summary>Cadastra um cliente PENDENTE; lanca BusinessException se o CPF (entre clientes), o e-mail (em uso por cliente ou funcionario da plataforma) ou a CNH (entre clientes) ja existem, nessa ordem.</summary>
        public async Task<ReturnClienteVO> InsertAsync(ClienteVO clienteVO)
        {
            try
            {
                // 1. Normalizacao da entrada (mesma forma que fica gravada).
                clienteVO.Nome = clienteVO.Nome.Trim();
                clienteVO.Cpf = NormalizarCpf(clienteVO.Cpf);
                clienteVO.Telefone = StaticMethods.OnlyDigits(clienteVO.Telefone);
                clienteVO.CnhNumero = NormalizarCnh(clienteVO.CnhNumero);
                clienteVO.Email = StaticMethods.NormalizarEmail(clienteVO.Email);
                clienteVO.Logradouro = string.IsNullOrWhiteSpace(clienteVO.Logradouro) ? null : clienteVO.Logradouro.Trim();
                clienteVO.Numero = string.IsNullOrWhiteSpace(clienteVO.Numero) ? null : clienteVO.Numero.Trim();
                clienteVO.Complemento = string.IsNullOrWhiteSpace(clienteVO.Complemento) ? null : clienteVO.Complemento.Trim();
                clienteVO.Bairro = string.IsNullOrWhiteSpace(clienteVO.Bairro) ? null : clienteVO.Bairro.Trim();
                clienteVO.Cidade = string.IsNullOrWhiteSpace(clienteVO.Cidade) ? null : clienteVO.Cidade.Trim();
                clienteVO.Uf = string.IsNullOrWhiteSpace(clienteVO.Uf) ? null : clienteVO.Uf.Trim().ToUpperInvariant();
                string cepDigitos = StaticMethods.OnlyDigits(clienteVO.Cep);
                clienteVO.Cep = cepDigitos.Length == 0 ? null : cepDigitos;

                // 2. CPF unico entre os ativos (checado antes da CNH).
                bool cpfDuplicado = await _clienteRepository.ExistsByCpfAsync(clienteVO.Cpf);

                if (cpfDuplicado)
                {
                    throw new BusinessException(ConstantsMessage.ErroClienteCpfDuplicado);
                }

                // 3. E-mail unico na plataforma: cliente ou funcionario de qualquer locadora (sem diferenciar maiusculas; checado antes da CNH).
                bool emailDuplicado = await _unicidadeUsuarioService.EmailEmUsoAsync(clienteVO.Email);

                if (emailDuplicado)
                {
                    throw new BusinessException(ConstantsMessage.ErroClienteEmailDuplicado);
                }

                // 4. CNH unica entre os ativos.
                bool cnhDuplicada = await _clienteRepository.ExistsByCnhNumeroAsync(clienteVO.CnhNumero);

                if (cnhDuplicada)
                {
                    throw new BusinessException(ConstantsMessage.ErroClienteCnhDuplicada);
                }

                // 5. Mapeamento e regras do cadastro: sempre PENDENTE, senha so como hash.
                Cliente cliente = _mapper.Map<Cliente>(clienteVO);

                // A categoria chega validada pelo ClienteVOValidator (presente e definida). Sem valor, nunca grava A por padrao.
                CategoriaCnh? categoriaCnh = clienteVO.CnhCategoria;

                if (!categoriaCnh.HasValue)
                {
                    throw new InvalidOperationException(ConstantsMessage.ErroSalvarCliente);
                }

                cliente.CnhCategoria = categoriaCnh.Value;
                cliente.StatusCadastro = StatusCadastroCliente.PENDENTE;
                cliente.SenhaHash = _senhaHasher.Hash(clienteVO.Senha);

                // 6. Gravacao (o repositorio define DataCadastro, CreatedAt e UpdatedAt).
                Cliente gravado = await _clienteRepository.InsertAsync(cliente);
                ReturnClienteVO retorno = _mapper.Map<ReturnClienteVO>(gravado);

                return retorno;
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
                _logService.Write(ex, ConstantsMessage.ErroSalvarCliente, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Verifica se existe o valor do campo (CPF e CNH entre clientes ativos; EMAIL em uso por cliente ou funcionario da plataforma),
        /// normalizado como no cadastro. PENDENTE e RECUSADO contam. Nao grava nada e devolve so a existencia, sem dizer o perfil.
        /// </summary>
        public async Task<ReturnVerificacaoCadastroVO> VerificarCadastroAsync(VerificarCadastroVO verificarCadastroVO)
        {
            try
            {
                CampoVerificacaoCadastro? campo = verificarCadastroVO.Campo;
                bool existe;

                if (campo == CampoVerificacaoCadastro.CPF)
                {
                    string cpf = NormalizarCpf(verificarCadastroVO.Valor);
                    existe = await _clienteRepository.ExistsByCpfAsync(cpf);
                }
                else if (campo == CampoVerificacaoCadastro.EMAIL)
                {
                    string email = StaticMethods.NormalizarEmail(verificarCadastroVO.Valor);
                    existe = await _unicidadeUsuarioService.EmailEmUsoAsync(email);
                }
                else if (campo == CampoVerificacaoCadastro.CNH)
                {
                    string cnh = NormalizarCnh(verificarCadastroVO.Valor);
                    existe = await _clienteRepository.ExistsByCnhNumeroAsync(cnh);
                }
                else
                {
                    throw new InvalidOperationException(ConstantsMessage.ErroVerificarCadastroCliente);
                }

                ReturnVerificacaoCadastroVO retorno = new ReturnVerificacaoCadastroVO
                {
                    Existe = existe
                };

                return retorno;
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
                _logService.Write(ex, ConstantsMessage.ErroVerificarCadastroCliente, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// CNH completa so para quem verifica cadastro (ATENDENTE ou ADMINISTRADOR). Os demais cargos veem a CNH mascarada
        /// no servidor (T-BE-06). Sem cargo no contexto, a CNH nao e completa.
        /// </summary>
        private bool PodeVerCnhCompleta()
        {
            CargoFuncionario? cargo = _contextoEmpresa.Cargo;

            return cargo == CargoFuncionario.ATENDENTE || cargo == CargoFuncionario.ADMINISTRADOR;
        }

        /// <summary>CPF gravado e consultado so com digitos (com ou sem mascara na entrada).</summary>
        private static string NormalizarCpf(string cpf)
        {
            string digitos = StaticMethods.OnlyDigits(cpf);

            return digitos;
        }

        /// <summary>Numero da CNH gravado e consultado so com digitos.</summary>
        private static string NormalizarCnh(string cnh)
        {
            string digitos = StaticMethods.OnlyDigits(cnh);

            return digitos;
        }

    }
}
