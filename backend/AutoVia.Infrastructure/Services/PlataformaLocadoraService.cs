using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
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
    /// Regras da area da plataforma de locadoras: lista e detalhe sem a operadora (404 no detalhe), e desativar ou reativar a
    /// locadora (409 para a operadora, lida do banco). A troca de situacao le os ids da equipe ANTES de gravar, grava por entidade
    /// rastreada so quando o estado difere, e invalida a sessao de cada funcionario tambem no mesmo estado e ao reativar.
    /// Todo acesso deixa um registro informativo sem termo de busca, nome, CNPJ nem e-mail.
    /// </summary>
    public class PlataformaLocadoraService : IPlataformaLocadoraService
    {
        private readonly IPlataformaLocadoraRepository _repositorio;
        private readonly IMapper _mapper;
        private readonly ILogService _logService;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ISessaoService _sessaoService;

        public PlataformaLocadoraService(
            IPlataformaLocadoraRepository repositorio,
            IMapper mapper,
            ILogService logService,
            IContextoEmpresa contextoEmpresa,
            ISessaoService sessaoService)
        {
            _repositorio = repositorio;
            _mapper = mapper;
            _logService = logService;
            _contextoEmpresa = contextoEmpresa;
            _sessaoService = sessaoService;
        }

        /// <summary>Lista paginada das locadoras (sem a operadora), com a busca, a situacao e as contagens de veiculos e de funcionarios ativos.</summary>
        public async Task<PaginaVO<ReturnPlataformaLocadoraVO>> ListarAsync(FiltroPlataformaLocadoraVO filtro)
        {
            try
            {
                string? textoBusca = NormalizarBusca(filtro.Busca);
                string? digitosCnpj = ExtrairDigitosCnpj(textoBusca);
                SituacaoLocadoraFiltro situacao = filtro.Situacao ?? SituacaoLocadoraFiltro.TODAS;

                int total = await _repositorio.CountAsync(textoBusca, digitosCnpj, situacao);
                List<Empresa> empresas = await _repositorio.FindPaginaAsync(textoBusca, digitosCnpj, situacao, filtro.Deslocamento, filtro.TamanhoPagina);

                List<int> ids = empresas.Select(empresa => empresa.IdEmpresa).ToList();
                Dictionary<int, int> veiculos = new Dictionary<int, int>();
                Dictionary<int, (int Ativos, int Inativos)> funcionarios = new Dictionary<int, (int Ativos, int Inativos)>();

                if (ids.Count > 0)
                {
                    veiculos = await _repositorio.ContarVeiculosAsync(ids);
                    funcionarios = await _repositorio.ContarFuncionariosAsync(ids);
                }

                List<ReturnPlataformaLocadoraVO> itens = new List<ReturnPlataformaLocadoraVO>();

                foreach (Empresa empresa in empresas)
                {
                    ReturnPlataformaLocadoraVO item = _mapper.Map<ReturnPlataformaLocadoraVO>(empresa);
                    item.TotalVeiculos = ValorOuZero(veiculos, empresa.IdEmpresa);
                    item.TotalFuncionariosAtivos = ValorOuZero(funcionarios, empresa.IdEmpresa).Ativos;
                    itens.Add(item);
                }

                _logService.WriteInfo(string.Format(ConstantsMessage.LogPlataformaLocadoraListar, _contextoEmpresa.IdFuncionario, itens.Count, total), GetType().ToString());

                PaginaVO<ReturnPlataformaLocadoraVO> pagina = new PaginaVO<ReturnPlataformaLocadoraVO>(itens, total, filtro.Pagina, filtro.TamanhoPagina);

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
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaLocadoras, GetType().ToString());
                throw;
            }
        }

        /// <summary>Detalhe da locadora com os numeros. Inexistente, desativada por exclusao logica ou operadora: 404 com a mesma mensagem.</summary>
        public async Task<ReturnPlataformaLocadoraDetalheVO> ObterDetalheAsync(int idEmpresa)
        {
            try
            {
                Empresa? empresa = await _repositorio.FindDetalheAsync(idEmpresa);

                if (empresa == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroClienteLocadoraEmpresaNaoEncontrada);
                }

                ReturnPlataformaLocadoraDetalheVO detalhe = _mapper.Map<ReturnPlataformaLocadoraDetalheVO>(empresa);
                List<int> ids = new List<int> { idEmpresa };

                Dictionary<int, int> veiculos = await _repositorio.ContarVeiculosAsync(ids);
                Dictionary<int, (int Ativos, int Inativos)> funcionarios = await _repositorio.ContarFuncionariosAsync(ids);
                Dictionary<int, int> vinculos = await _repositorio.ContarVinculosAprovadosAsync(ids);
                Dictionary<int, int> locacoes = await _repositorio.ContarLocacoesAbertasAsync(ids);
                Dictionary<int, int> reservas = await _repositorio.ContarReservasAbertasAsync(ids);

                (int Ativos, int Inativos) equipe = ValorOuZero(funcionarios, idEmpresa);

                detalhe.TotalVeiculos = ValorOuZero(veiculos, idEmpresa);
                detalhe.TotalFuncionariosAtivos = equipe.Ativos;
                detalhe.TotalFuncionariosInativos = equipe.Inativos;
                detalhe.TotalClientesAprovados = ValorOuZero(vinculos, idEmpresa);
                detalhe.TotalLocacoesAbertas = ValorOuZero(locacoes, idEmpresa);
                detalhe.TotalReservasAbertas = ValorOuZero(reservas, idEmpresa);

                _logService.WriteInfo(string.Format(ConstantsMessage.LogPlataformaLocadoraVerDetalhe, _contextoEmpresa.IdFuncionario, idEmpresa), GetType().ToString());

                return detalhe;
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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Desativa (ativo = false) ou reativa (ativo = true) a locadora. Ordem: empresa (404), operadora lida do banco (409), ids da
        /// equipe antes de gravar, gravacao so se o estado difere, Invalidar de cada id (tambem no mesmo estado e ao reativar), registro.
        /// </summary>
        public async Task AlterarSituacaoAsync(int idEmpresa, SituacaoLocadoraVO situacaoVO)
        {
            try
            {
                if (!situacaoVO.Ativo.HasValue)
                {
                    throw CriarErroCampoAtivoAusente();
                }

                bool ativoPedido = situacaoVO.Ativo.Value;

                Empresa? empresa = await _repositorio.FindParaSituacaoAsync(idEmpresa);

                if (empresa == null)
                {
                    RegistrarRecusa(idEmpresa, ativoPedido, ConstantsValues.MotivoRecusaNaoEncontrado);

                    throw new NotFoundException(ConstantsMessage.ErroClienteLocadoraEmpresaNaoEncontrada);
                }

                if (empresa.Operadora)
                {
                    RegistrarRecusa(idEmpresa, ativoPedido, ConstantsValues.MotivoRecusaOperadora);

                    throw new BusinessException(ConstantsMessage.ErroPlataformaOperadoraNaoDesativa);
                }

                List<int> idsFuncionarios = await _repositorio.ListarIdsFuncionariosAsync(idEmpresa);

                bool mudou = empresa.Ativo != ativoPedido;

                if (mudou)
                {
                    bool gravou = await _repositorio.SetAtivoAsync(idEmpresa, ativoPedido);

                    if (!gravou)
                    {
                        RegistrarRecusa(idEmpresa, ativoPedido, ConstantsValues.MotivoRecusaNaoEncontrado);

                        throw new NotFoundException(ConstantsMessage.ErroClienteLocadoraEmpresaNaoEncontrada);
                    }
                }

                foreach (int idFuncionario in idsFuncionarios)
                {
                    _sessaoService.Invalidar(PerfilUsuario.FUNCIONARIO, idFuncionario);
                }

                RegistrarSituacao(idEmpresa, ativoPedido, mudou, idsFuncionarios.Count);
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
                _logService.Write(ex, ConstantsMessage.ErroAlterarSituacaoPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Opcoes de locadora para o filtro: le um a mais que o teto para saber se houve corte, devolve ate o teto (200) e registra so
        /// o operador, a quantidade de itens e se houve corte.
        /// </summary>
        public async Task<ReturnPlataformaLocadoraOpcoesVO> ListarOpcoesAsync()
        {
            try
            {
                int limite = ConstantsValues.LimiteOpcoesLocadoras;
                List<PlataformaLocadoraOpcaoLinha> linhas = await _repositorio.ListarOpcoesAsync(limite + 1);
                bool truncado = linhas.Count > limite;

                ReturnPlataformaLocadoraOpcoesVO resposta = new ReturnPlataformaLocadoraOpcoesVO
                {
                    Truncado = truncado,
                    Limite = limite
                };

                foreach (PlataformaLocadoraOpcaoLinha linha in linhas.Take(limite))
                {
                    resposta.Itens.Add(_mapper.Map<ReturnPlataformaLocadoraOpcaoVO>(linha));
                }

                _logService.WriteInfo(string.Format(ConstantsMessage.LogPlataformaLocadorasOpcoes, _contextoEmpresa.IdFuncionario, resposta.Itens.Count, truncado), GetType().ToString());

                return resposta;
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
                _logService.Write(ex, ConstantsMessage.ErroListarOpcoesPlataformaLocadoras, GetType().ToString());
                throw;
            }
        }

        /// <summary>Monta o erro 400 quando o campo ativo nao chega (o validador ja recusa; isto e a defesa do servico).</summary>
        private static ValidationException CriarErroCampoAtivoAusente()
        {
            ValidationFailure falha = new ValidationFailure(ConstantsValues.NomeCampoSituacaoAtivo, ConstantsMessage.ErroRequisicaoInvalida);

            return new ValidationException(new List<ValidationFailure> { falha });
        }

        /// <summary>Registro informativo da escrita recusada (404 ou 409): operador, locadora alvo e motivo curto, sem nome nem CNPJ.</summary>
        private void RegistrarRecusa(int idEmpresa, bool ativoPedido, string motivo)
        {
            string mensagem = ativoPedido ? ConstantsMessage.LogPlataformaLocadoraReativarRecusada : ConstantsMessage.LogPlataformaLocadoraDesativarRecusada;

            _logService.WriteInfo(string.Format(mensagem, _contextoEmpresa.IdFuncionario, idEmpresa, motivo), GetType().ToString());
        }

        /// <summary>Registro informativo da troca de situacao: operador, acao (com SEM_EFEITO quando nada mudou), locadora e sessoes invalidadas.</summary>
        private void RegistrarSituacao(int idEmpresa, bool ativoPedido, bool mudou, int sessoes)
        {
            string mensagem;

            if (ativoPedido)
            {
                mensagem = mudou ? ConstantsMessage.LogPlataformaLocadoraReativar : ConstantsMessage.LogPlataformaLocadoraReativarSemEfeito;
            }
            else
            {
                mensagem = mudou ? ConstantsMessage.LogPlataformaLocadoraDesativar : ConstantsMessage.LogPlataformaLocadoraDesativarSemEfeito;
            }

            _logService.WriteInfo(string.Format(mensagem, _contextoEmpresa.IdFuncionario, idEmpresa, sessoes), GetType().ToString());
        }

        /// <summary>Busca aparada e em minusculas; vazia vira nulo (sem filtro de texto).</summary>
        private static string? NormalizarBusca(string? busca)
        {
            string? aparada = busca?.Trim();

            if (string.IsNullOrEmpty(aparada))
            {
                return null;
            }

            return aparada.ToLowerInvariant();
        }

        /// <summary>Quando a busca tem so digitos e pontuacao de CNPJ, devolve os digitos (busca por CNPJ); senao nulo.</summary>
        private static string? ExtrairDigitosCnpj(string? textoBusca)
        {
            if (string.IsNullOrEmpty(textoBusca))
            {
                return null;
            }

            bool soDigitosEPontuacao = textoBusca.All(caractere => char.IsDigit(caractere) || ConstantsValues.CaracteresPontuacaoCnpj.Contains(caractere));

            if (!soDigitosEPontuacao)
            {
                return null;
            }

            string digitos = new string(textoBusca.Where(caractere => char.IsDigit(caractere)).ToArray());

            return digitos.Length > 0 ? digitos : null;
        }

        /// <summary>Valor da contagem da locadora, ou zero quando a locadora nao tem linha na consulta.</summary>
        private static int ValorOuZero(Dictionary<int, int> contagens, int idEmpresa)
        {
            int valor;

            if (contagens.TryGetValue(idEmpresa, out valor))
            {
                return valor;
            }

            return 0;
        }

        /// <summary>Contagens de ativos e inativos da locadora, ou zero quando a locadora nao tem linha na consulta.</summary>
        private static (int Ativos, int Inativos) ValorOuZero(Dictionary<int, (int Ativos, int Inativos)> contagens, int idEmpresa)
        {
            (int Ativos, int Inativos) valor;

            if (contagens.TryGetValue(idEmpresa, out valor))
            {
                return valor;
            }

            return (0, 0);
        }
    }
}
