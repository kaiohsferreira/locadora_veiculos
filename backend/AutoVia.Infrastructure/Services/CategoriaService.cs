using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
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
    /// Regras de negocio da categoria de veiculos: nome unico entre as ativas, sem acento e sem caixa (409), categoria
    /// inexistente (404), desativacao bloqueada por veiculo ativo de qualquer locadora (409) e normalizacao do nome e da descricao.
    /// Usa somente ICategoriaRepository; o validador de entrada roda antes, no filtro.
    /// </summary>
    public class CategoriaService : ICategoriaService
    {
        private readonly ICategoriaRepository _categoriaRepository;
        private readonly IMapper _mapper;
        private readonly ILogService _logService;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly IFotoCategoriaService _fotoCategoriaService;

        public CategoriaService(
            ICategoriaRepository categoriaRepository,
            IMapper mapper,
            ILogService logService,
            IContextoEmpresa contextoEmpresa,
            IFotoCategoriaService fotoCategoriaService)
        {
            _categoriaRepository = categoriaRepository;
            _mapper = mapper;
            _logService = logService;
            _contextoEmpresa = contextoEmpresa;
            _fotoCategoriaService = fotoCategoriaService;
        }

        /// <summary>Lista as categorias ativas, paginadas e ordenadas por nome, cada uma com a foto assinada quando houver.</summary>
        public async Task<PaginaVO<ReturnCategoriaVO>> GetAllAsync(FiltroPaginacaoVO filtro)
        {
            try
            {
                int total = await _categoriaRepository.CountAsync();
                List<Categoria> categorias = await _categoriaRepository.FindAllAsync(filtro.Deslocamento, filtro.TamanhoPagina);
                List<ReturnCategoriaVO> itens = _mapper.Map<List<ReturnCategoriaVO>>(categorias);
                await _fotoCategoriaService.PreencherAsync(categorias, itens);
                PaginaVO<ReturnCategoriaVO> pagina = new PaginaVO<ReturnCategoriaVO>(itens, total, filtro.Pagina, filtro.TamanhoPagina);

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
                _logService.Write(ex, ConstantsMessage.ErroListarCategorias, GetType().ToString());
                throw;
            }
        }

        /// <summary>Consulta uma categoria ativa pelo id; lanca NotFoundException se nao existir.</summary>
        public async Task<ReturnCategoriaVO> GetByIdAsync(int idCategoria)
        {
            try
            {
                Categoria? categoria = await _categoriaRepository.FindByIdAsync(idCategoria);

                if (categoria == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroCategoriaNaoEncontrada);
                }

                ReturnCategoriaVO retorno = _mapper.Map<ReturnCategoriaVO>(categoria);
                await _fotoCategoriaService.PreencherAsync(new List<Categoria> { categoria }, new List<ReturnCategoriaVO> { retorno });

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
                _logService.Write(ex, ConstantsMessage.ErroBuscarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>Cadastra uma nova categoria; lanca BusinessException se o nome ja existe entre as ativas (sem acento e sem caixa).</summary>
        public async Task<ReturnCategoriaVO> InsertAsync(CategoriaVO categoriaVO)
        {
            try
            {
                string nome = RegrasCategoria.NormalizarNome(categoriaVO.Nome);
                GarantirNomeNaoVazio(nome);

                bool nomeDuplicado = await _categoriaRepository.ExistsByNomeAsync(nome, null);

                if (!nomeDuplicado)
                {
                    nomeDuplicado = await NomeEmUsoPorAtivaAsync(nome, null);
                }

                if (nomeDuplicado)
                {
                    throw new BusinessException(ConstantsMessage.ErroCategoriaNomeDuplicado);
                }

                Categoria categoria = _mapper.Map<Categoria>(categoriaVO);
                categoria.Nome = nome;
                categoria.Descricao = NormalizarDescricao(categoriaVO.Descricao);

                Categoria gravada = await _categoriaRepository.InsertAsync(categoria);
                ReturnCategoriaVO retorno = _mapper.Map<ReturnCategoriaVO>(gravada);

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
            catch (ValidationException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSalvarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>Altera uma categoria ativa; lanca NotFoundException ou BusinessException conforme a regra.</summary>
        public async Task UpdateAsync(int idCategoria, CategoriaVO categoriaVO)
        {
            try
            {
                Categoria? existente = await _categoriaRepository.FindByIdAsync(idCategoria);

                if (existente == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroCategoriaNaoEncontrada);
                }

                string nome = RegrasCategoria.NormalizarNome(categoriaVO.Nome);
                GarantirNomeNaoVazio(nome);

                bool nomeDuplicado = await _categoriaRepository.ExistsByNomeAsync(nome, idCategoria);

                if (!nomeDuplicado)
                {
                    nomeDuplicado = await NomeEmUsoPorAtivaAsync(nome, idCategoria);
                }

                if (nomeDuplicado)
                {
                    throw new BusinessException(ConstantsMessage.ErroCategoriaNomeDuplicado);
                }

                Categoria categoria = _mapper.Map<Categoria>(categoriaVO);
                categoria.IdCategoria = idCategoria;
                categoria.Nome = nome;
                categoria.Descricao = NormalizarDescricao(categoriaVO.Descricao);

                bool atualizou = await _categoriaRepository.UpdateAsync(categoria);

                if (!atualizou)
                {
                    throw new NotFoundException(ConstantsMessage.ErroCategoriaNaoEncontrada);
                }
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (ValidationException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSalvarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>Lista as categorias da plataforma: total e pagina pelo filtro de situacao, e uma contagem de veiculos ativos para os ids da pagina.</summary>
        public async Task<PaginaVO<ReturnCategoriaPlataformaVO>> GetAllPlataformaAsync(FiltroCategoriaPlataformaVO filtro)
        {
            try
            {
                int total = await _categoriaRepository.CountWithDisabledsAsync(filtro.Situacao);
                List<Categoria> categorias = await _categoriaRepository.FindAllWithDisabledsAsync(filtro.Situacao, filtro.Deslocamento, filtro.TamanhoPagina);

                Dictionary<int, ContagemVeiculosAtivosCategoriaRegistro> veiculosAtivos = new Dictionary<int, ContagemVeiculosAtivosCategoriaRegistro>();

                if (categorias.Count > 0)
                {
                    List<int> ids = categorias.Select(x => x.IdCategoria).ToList();
                    veiculosAtivos = await _categoriaRepository.ContarVeiculosAtivosPorCategoriaAsync(ids);
                }

                List<ReturnCategoriaPlataformaVO> itens = new List<ReturnCategoriaPlataformaVO>();

                foreach (Categoria categoria in categorias)
                {
                    ReturnCategoriaPlataformaVO item = _mapper.Map<ReturnCategoriaPlataformaVO>(categoria);
                    ContagemVeiculosAtivosCategoriaRegistro? contagem = veiculosAtivos.ContainsKey(categoria.IdCategoria) ? veiculosAtivos[categoria.IdCategoria] : null;
                    item.TotalVeiculosAtivos = contagem?.TotalVeiculos ?? 0;
                    item.TotalLocadoras = contagem?.TotalLocadoras ?? 0;
                    itens.Add(item);
                }

                await _fotoCategoriaService.PreencherAsync(categorias, itens);

                PaginaVO<ReturnCategoriaPlataformaVO> pagina = new PaginaVO<ReturnCategoriaPlataformaVO>(itens, total, filtro.Pagina, filtro.TamanhoPagina);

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
                _logService.Write(ex, ConstantsMessage.ErroListarCategorias, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Ativa ou desativa a categoria. Mesmo estado pedido: sem efeito. Desativar com veiculo ativo ligado (de qualquer locadora)
        /// lanca BusinessException; reativar com outra categoria ativa de mesmo nome (sem acento e sem caixa) tambem.
        /// </summary>
        public async Task AlterarSituacaoAsync(int idCategoria, SituacaoCategoriaVO situacaoVO)
        {
            try
            {
                if (!situacaoVO.Ativo.HasValue)
                {
                    throw new InvalidOperationException(ConstantsMessage.ErroSalvarCategoria);
                }

                bool ativoPedido = situacaoVO.Ativo.Value;

                Categoria? categoria = await _categoriaRepository.FindByIdWithDisabledsAsync(idCategoria);

                if (categoria == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroCategoriaNaoEncontrada);
                }

                bool estaAtiva = categoria.DisabledAt == null;

                if (estaAtiva == ativoPedido)
                {
                    return;
                }

                if (ativoPedido)
                {
                    bool nomeEmUso = await NomeEmUsoPorAtivaAsync(categoria.Nome, null);

                    if (nomeEmUso)
                    {
                        throw new BusinessException(ConstantsMessage.ErroCategoriaNomeDuplicado);
                    }

                    bool reativou = await _categoriaRepository.ReativarAsync(idCategoria);

                    if (!reativou)
                    {
                        throw new NotFoundException(ConstantsMessage.ErroCategoriaNaoEncontrada);
                    }

                    _logService.WriteInfo(string.Format(ConstantsMessage.LogCategoriaReativada, idCategoria, _contextoEmpresa.IdFuncionario), GetType().ToString());
                }
                else
                {
                    int veiculosAtivos = await _categoriaRepository.ContarVeiculosAtivosAsync(idCategoria);

                    if (veiculosAtivos > 0)
                    {
                        throw new BusinessException(ConstantsMessage.ErroCategoriaEmUso);
                    }

                    bool desativou = await _categoriaRepository.DesativarAsync(idCategoria);

                    if (!desativou)
                    {
                        throw new NotFoundException(ConstantsMessage.ErroCategoriaNaoEncontrada);
                    }

                    _logService.WriteInfo(string.Format(ConstantsMessage.LogCategoriaDesativada, idCategoria, _contextoEmpresa.IdFuncionario), GetType().ToString());
                }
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
                _logService.Write(ex, ConstantsMessage.ErroSalvarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Unicidade do nome entre as ativas: compara a chave sem acento e em maiusculas (RegrasCategoria.ChaveDeComparacao) com
        /// os nomes ativos lidos do repositorio, menos o id ignorado (a propria, na edicao).
        /// </summary>
        private async Task<bool> NomeEmUsoPorAtivaAsync(string nome, int? idCategoriaIgnorada)
        {
            try
            {
                string chaveNovoNome = RegrasCategoria.ChaveDeComparacao(RegrasCategoria.NormalizarNome(nome));
                List<string> nomesAtivos = await _categoriaRepository.FindNomesAtivosAsync(idCategoriaIgnorada);

                bool emUso = nomesAtivos.Any(nomeAtivo => RegrasCategoria.ChaveDeComparacao(RegrasCategoria.NormalizarNome(nomeAtivo)) == chaveNovoNome);

                return emUso;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Nome sem conteudo depois de normalizar (vazio, so invisiveis, so marcas ou seletores) lanca ValidationException com
        /// a falha no campo Nome. O ErrorHandlingMiddleware responde 400 com detail = a mensagem de nome obrigatorio e SEM o
        /// mapa errors; o front le essa frase e mostra no campo Nome.
        /// </summary>
        private static void GarantirNomeNaoVazio(string nome)
        {
            if (RegrasCategoria.SemConteudo(nome))
            {
                List<ValidationFailure> falhas = new List<ValidationFailure>
                {
                    new ValidationFailure(nameof(CategoriaVO.Nome), ConstantsMessage.ErroCategoriaNomeObrigatorio)
                };

                throw new ValidationException(falhas);
            }
        }

        /// <summary>
        /// Normaliza a descricao: null continua null; senao remove os espacos das pontas;
        /// se ficar vazia, vira null. Funcao pura, sem acesso a dados.
        /// </summary>
        private static string? NormalizarDescricao(string? descricao)
        {
            if (descricao == null)
            {
                return null;
            }

            string descricaoSemEspacos = descricao.Trim();

            if (descricaoSemEspacos.Length == 0)
            {
                return null;
            }

            return descricaoSemEspacos;
        }
    }
}
