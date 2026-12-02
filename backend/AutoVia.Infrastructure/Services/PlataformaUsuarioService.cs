using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Equipe;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using FluentValidation;
using FluentValidation.Results;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Regras da area da plataforma para usuarios. Busca de funcionarios: termo classificado pelo servidor (400 quando invalido), teto
    /// de paginas e total de correspondencias; e-mail completo so quando a busca foi pelo e-mail. Busca de clientes: so CPF completo
    /// ou e-mail completo (nome e recusado com 400, sem consultar a base), no maximo 20. Desativar ou reativar o acesso: alvo (404,
    /// operadora fora), proprio acesso (409), ultimo administrador ativo da locadora do alvo (409), gravacao so quando o estado
    /// difere e Invalidar sempre. Toda leitura e acao deixa registro informativo sem o termo, nome, CPF, e-mail nem CNPJ; a escrita
    /// recusada (404 ou 409) deixa registro com o motivo curto.
    /// </summary>
    public class PlataformaUsuarioService : IPlataformaUsuarioService
    {
        private readonly IPlataformaUsuarioRepository _repositorio;
        private readonly ILogService _logService;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ISessaoService _sessaoService;

        public PlataformaUsuarioService(
            IPlataformaUsuarioRepository repositorio,
            ILogService logService,
            IContextoEmpresa contextoEmpresa,
            ISessaoService sessaoService)
        {
            _repositorio = repositorio;
            _logService = logService;
            _contextoEmpresa = contextoEmpresa;
            _sessaoService = sessaoService;
        }

        /// <summary>
        /// Busca de funcionarios das locadoras. Sem termo, lista aberta com os filtros; com termo, o servidor classifica (nome, CPF
        /// ou e-mail completo) e termo invalido responde 400 sem repetir o termo. Pagina e total: o total e de verdade. Por CPF ou
        /// e-mail completo, o registro leva os ids devolvidos (nunca o termo).
        /// </summary>
        public async Task<ReturnBuscaPlataformaFuncionarioVO> BuscarFuncionariosAsync(BuscaPlataformaFuncionarioVO busca)
        {
            try
            {
                TipoBuscaPessoa tipo = TipoBuscaPessoa.NENHUM;
                string? valor = null;

                if (!string.IsNullOrWhiteSpace(busca.Termo))
                {
                    tipo = RegrasBuscaPessoa.Classificar(busca.Termo);

                    if (tipo == TipoBuscaPessoa.NENHUM)
                    {
                        throw CriarErroTermoInvalido(ConstantsMessage.ErroPlataformaBuscaTermoInvalido);
                    }

                    valor = RegrasBuscaPessoa.Normalizar(busca.Termo, tipo);
                }

                int deslocamento = (busca.Pagina - 1) * busca.TamanhoPagina;
                int total = await _repositorio.ContarFuncionariosAsync(tipo, valor, busca.IdLocadora, busca.Cargo, busca.Ativo);
                List<FuncionarioGestaoLinha> linhas = await _repositorio.ListarFuncionariosAsync(tipo, valor, busca.IdLocadora, busca.Cargo, busca.Ativo, deslocamento, busca.TamanhoPagina);

                List<ReturnPlataformaFuncionarioVO> itens = linhas
                    .Select(linha => MapearFuncionario(linha, tipo))
                    .ToList();

                RegistrarBuscaFuncionarios(tipo, linhas, itens.Count, total);

                ReturnBuscaPlataformaFuncionarioVO retorno = new ReturnBuscaPlataformaFuncionarioVO
                {
                    Itens = itens,
                    Total = total,
                    Pagina = busca.Pagina,
                    TamanhoPagina = busca.TamanhoPagina,
                    TipoBusca = tipo,
                    LimiteAtingido = total > ConstantsValues.LimiteTotalFuncionariosParaRefinar
                };

                return retorno;
            }
            catch (ValidationException)
            {
                throw;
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
                _logService.Write(ex, ConstantsMessage.ErroBuscarPlataformaFuncionarios, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Busca de clientes: so CPF completo ou e-mail completo (comparacao exata). Nome, termo vazio ou qualquer outra coisa responde
        /// 400 com a frase propria, sem consultar a base e sem repetir o termo. No maximo 20 clientes, com os vinculos so como quantidade.
        /// </summary>
        public async Task<ReturnBuscaPlataformaClienteVO> BuscarClientesAsync(BuscaPlataformaClienteVO busca)
        {
            try
            {
                TipoBuscaPessoa tipo = TipoBuscaPessoa.NENHUM;

                if (!string.IsNullOrWhiteSpace(busca.Termo))
                {
                    tipo = RegrasBuscaPessoa.Classificar(busca.Termo);
                }

                if (tipo != TipoBuscaPessoa.CPF && tipo != TipoBuscaPessoa.EMAIL)
                {
                    throw CriarErroTermoInvalido(ConstantsMessage.ErroPlataformaBuscaClienteTermoInvalido);
                }

                string valor = RegrasBuscaPessoa.Normalizar(busca.Termo ?? string.Empty, tipo);
                List<ClienteGestaoLinha> exibidos = await _repositorio.ListarClientesAsync(tipo, valor, ConstantsValues.LimiteResultadosClientes);
                List<int> ids = exibidos.Select(cliente => cliente.IdCliente).ToList();
                List<(int IdCliente, StatusCadastroCliente Status, int Total)> vinculos = new List<(int IdCliente, StatusCadastroCliente Status, int Total)>();

                if (ids.Count > 0)
                {
                    vinculos = await _repositorio.ContarVinculosDosClientesAsync(ids);
                }

                List<ReturnPlataformaClienteVO> itens = exibidos
                    .Select(cliente => MapearCliente(cliente, tipo, vinculos))
                    .ToList();

                string registro = string.Format(ConstantsMessage.LogPlataformaUsuariosBuscarClientes, _contextoEmpresa.IdFuncionario, tipo, itens.Count, string.Join(", ", ids));
                _logService.WriteInfo(registro, GetType().ToString());

                ReturnBuscaPlataformaClienteVO retorno = new ReturnBuscaPlataformaClienteVO
                {
                    Itens = itens,
                    TipoBusca = tipo
                };

                return retorno;
            }
            catch (ValidationException)
            {
                throw;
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
                _logService.Write(ex, ConstantsMessage.ErroBuscarPlataformaClientes, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Desativa (ativo = false) ou reativa (ativo = true) o acesso do funcionario. Ordem: alvo na base da plataforma (404; operadora e
        /// locadora desativada por exclusao logica ficam fora); proprio acesso (409, defesa redundante); ultimo administrador ativo da
        /// locadora do alvo (409); gravacao so quando o estado difere; Invalidar da sessao sempre; registro informativo. Recusa 404 ou 409
        /// deixa registro com o motivo.
        /// </summary>
        public async Task AlterarSituacaoFuncionarioAsync(int idFuncionario, SituacaoFuncionarioVO situacaoVO)
        {
            try
            {
                bool? ativoInformado = situacaoVO.Ativo;

                if (!ativoInformado.HasValue)
                {
                    throw CriarErroCampoAtivoAusente();
                }

                bool ativo = ativoInformado.Value;
                FuncionarioGestaoLinha? alvo = await _repositorio.FindFuncionarioAsync(idFuncionario);

                if (alvo == null)
                {
                    RegistrarRecusaSituacao(idFuncionario, ativo, ConstantsValues.MotivoRecusaNaoEncontrado);

                    throw new NotFoundException(ConstantsMessage.ErroEquipeFuncionarioNaoEncontrado);
                }

                if (!ativo && idFuncionario == _contextoEmpresa.IdFuncionario)
                {
                    RegistrarRecusaSituacao(idFuncionario, ativo, ConstantsValues.MotivoRecusaPropriaConta);

                    throw new BusinessException(ConstantsMessage.ErroEquipePropriaConta);
                }

                if (!ativo && alvo.Ativo && alvo.Cargo == CargoFuncionario.ADMINISTRADOR)
                {
                    int outrosAdministradores = await _repositorio.ContarAdministradoresAtivosDaLocadoraAsync(alvo.IdEmpresa, idFuncionario);

                    if (outrosAdministradores == 0)
                    {
                        RegistrarRecusaSituacao(idFuncionario, ativo, ConstantsValues.MotivoRecusaUltimoAdministrador);

                        throw new BusinessException(ConstantsMessage.ErroEquipeUltimoAdministrador);
                    }
                }

                bool mudou = alvo.Ativo != ativo;

                if (mudou)
                {
                    bool gravou = await _repositorio.SetSituacaoFuncionarioAsync(idFuncionario, ativo);

                    if (!gravou)
                    {
                        RegistrarRecusaSituacao(idFuncionario, ativo, ConstantsValues.MotivoRecusaNaoEncontrado);

                        throw new NotFoundException(ConstantsMessage.ErroEquipeFuncionarioNaoEncontrado);
                    }
                }

                _sessaoService.Invalidar(PerfilUsuario.FUNCIONARIO, idFuncionario);
                RegistrarSituacao(idFuncionario, ativo, mudou);
            }
            catch (ValidationException)
            {
                throw;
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
                _logService.Write(ex, ConstantsMessage.ErroAlterarSituacaoPlataformaFuncionario, GetType().ToString());
                throw;
            }
        }

        /// <summary>Monta o erro de termo invalido (400) com a mensagem informada; o termo nunca entra na mensagem.</summary>
        private static ValidationException CriarErroTermoInvalido(string mensagem)
        {
            ValidationFailure falha = new ValidationFailure(ConstantsValues.NomeCampoTermoPessoa, mensagem);

            return new ValidationException(new List<ValidationFailure> { falha });
        }

        /// <summary>Monta o erro 400 quando o campo ativo nao chega (o validador ja recusa; isto e a defesa do servico).</summary>
        private static ValidationException CriarErroCampoAtivoAusente()
        {
            ValidationFailure falha = new ValidationFailure(ConstantsValues.NomeCampoSituacaoAtivo, ConstantsMessage.ErroRequisicaoInvalida);

            return new ValidationException(new List<ValidationFailure> { falha });
        }

        /// <summary>Funcionario para a busca: CPF mascarado; e-mail completo so na busca pelo e-mail completo, senao mascarado.</summary>
        private static ReturnPlataformaFuncionarioVO MapearFuncionario(FuncionarioGestaoLinha linha, TipoBuscaPessoa tipo)
        {
            bool completo = tipo == TipoBuscaPessoa.EMAIL;
            string emailOriginal = linha.Email ?? string.Empty;

            ReturnPlataformaFuncionarioVO retorno = new ReturnPlataformaFuncionarioVO
            {
                IdFuncionario = linha.IdFuncionario,
                Nome = linha.Nome,
                CpfMascarado = StaticMethods.MascararCpf(linha.Cpf),
                Matricula = linha.Matricula,
                Cargo = linha.Cargo,
                Email = completo ? emailOriginal : StaticMethods.MascararEmail(emailOriginal),
                EmailMascarado = !completo && !string.IsNullOrEmpty(emailOriginal),
                Ativo = linha.Ativo,
                IdLocadora = linha.IdEmpresa,
                LocadoraNomeFantasia = linha.NomeFantasiaEmpresa,
                LocadoraAtiva = linha.EmpresaAtiva
            };

            return retorno;
        }

        /// <summary>Cliente para a busca: mesma regra de mascara do funcionario e os vinculos contados por situacao.</summary>
        private static ReturnPlataformaClienteVO MapearCliente(ClienteGestaoLinha cliente, TipoBuscaPessoa tipo, List<(int IdCliente, StatusCadastroCliente Status, int Total)> vinculos)
        {
            bool completo = tipo == TipoBuscaPessoa.EMAIL;

            ReturnPlataformaClienteVO retorno = new ReturnPlataformaClienteVO
            {
                IdCliente = cliente.IdCliente,
                Nome = cliente.Nome,
                CpfMascarado = StaticMethods.MascararCpf(cliente.Cpf),
                Email = completo ? cliente.Email : StaticMethods.MascararEmail(cliente.Email),
                EmailMascarado = !completo && !string.IsNullOrEmpty(cliente.Email),
                DataCadastro = StaticMethods.FormateDateTimeToPTBR(cliente.DataCadastro),
                Ativo = cliente.Ativo,
                VinculosAprovados = ContarVinculos(vinculos, cliente.IdCliente, StatusCadastroCliente.APROVADO),
                VinculosPendentes = ContarVinculos(vinculos, cliente.IdCliente, StatusCadastroCliente.PENDENTE),
                VinculosRecusados = ContarVinculos(vinculos, cliente.IdCliente, StatusCadastroCliente.RECUSADO)
            };

            return retorno;
        }

        /// <summary>Quantidade de vinculos de um cliente numa situacao; zero quando nao ha linha.</summary>
        private static int ContarVinculos(List<(int IdCliente, StatusCadastroCliente Status, int Total)> vinculos, int idCliente, StatusCadastroCliente status)
        {
            return vinculos
                .Where(vinculo => vinculo.IdCliente == idCliente && vinculo.Status == status)
                .Select(vinculo => vinculo.Total)
                .Sum();
        }

        /// <summary>Registro informativo da busca de funcionarios: sem ids na lista aberta e na busca por nome; com os ids na busca por CPF ou e-mail.</summary>
        private void RegistrarBuscaFuncionarios(TipoBuscaPessoa tipo, List<FuncionarioGestaoLinha> linhas, int quantidade, int total)
        {
            bool comIds = tipo == TipoBuscaPessoa.CPF || tipo == TipoBuscaPessoa.EMAIL;
            string registro;

            if (comIds)
            {
                registro = string.Format(ConstantsMessage.LogPlataformaUsuariosBuscarFuncionariosComIds, _contextoEmpresa.IdFuncionario, tipo, quantidade, total, string.Join(", ", linhas.Select(linha => linha.IdFuncionario)));
            }
            else
            {
                registro = string.Format(ConstantsMessage.LogPlataformaUsuariosBuscarFuncionarios, _contextoEmpresa.IdFuncionario, tipo, quantidade, total);
            }

            _logService.WriteInfo(registro, GetType().ToString());
        }

        /// <summary>Registro informativo da troca de acesso: operador, acao (com SEM_EFEITO quando nada mudou) e funcionario, sem dado pessoal.</summary>
        private void RegistrarSituacao(int idFuncionario, bool ativo, bool mudou)
        {
            string mensagem;

            if (ativo)
            {
                mensagem = mudou ? ConstantsMessage.LogPlataformaUsuariosReativarFuncionario : ConstantsMessage.LogPlataformaUsuariosReativarFuncionarioSemEfeito;
            }
            else
            {
                mensagem = mudou ? ConstantsMessage.LogPlataformaUsuariosDesativarFuncionario : ConstantsMessage.LogPlataformaUsuariosDesativarFuncionarioSemEfeito;
            }

            _logService.WriteInfo(string.Format(mensagem, _contextoEmpresa.IdFuncionario, idFuncionario), GetType().ToString());
        }

        /// <summary>Registro informativo da escrita recusada (404 ou 409): operador, funcionario alvo e motivo curto, sem dado pessoal.</summary>
        private void RegistrarRecusaSituacao(int idFuncionario, bool ativo, string motivo)
        {
            string mensagem = ativo ? ConstantsMessage.LogPlataformaUsuariosReativarFuncionarioRecusado : ConstantsMessage.LogPlataformaUsuariosDesativarFuncionarioRecusado;

            _logService.WriteInfo(string.Format(mensagem, _contextoEmpresa.IdFuncionario, idFuncionario, motivo), GetType().ToString());
        }
    }
}
