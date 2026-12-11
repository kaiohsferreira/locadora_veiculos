using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Repositories
{
    public class CategoriaRepository : ICategoriaRepository
    {
        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public CategoriaRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        public async Task<List<Categoria>> FindAllAsync(int deslocamento, int quantidade)
        {
            try
            {
                List<Categoria> categorias = await _db.Categorias
                    .AsNoTracking()
                    .Where(x => x.DisabledAt == null)
                    .OrderBy(x => x.Nome)
                    .Skip(deslocamento)
                    .Take(quantidade)
                    .ToListAsync();

                return categorias;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarCategorias, GetType().ToString());
                throw;
            }
        }

        public async Task<int> CountAsync()
        {
            try
            {
                int total = await _db.Categorias
                    .CountAsync(x => x.DisabledAt == null);

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarCategorias, GetType().ToString());
                throw;
            }
        }

        public async Task<Categoria?> FindByIdAsync(int idCategoria)
        {
            try
            {
                Categoria? categoria = await _db.Categorias
                    .AsNoTracking()
                    .FirstOrDefaultAsync(x => x.IdCategoria == idCategoria && x.DisabledAt == null);

                return categoria;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta das categorias ativas com nome igual ao informado (sem diferenciar maiusculas e espacos nas pontas), menos a
        /// categoria ignorada (a propria, na edicao). Fica separada para o teste de SQL provar a normalizacao (lower e btrim).
        /// </summary>
        public IQueryable<Categoria> ConsultaNomeRepetido(string nome, int? idCategoriaIgnorada)
        {
            try
            {
                IQueryable<Categoria> consulta = _db.Categorias
                    .Where(x => x.DisabledAt == null && x.Nome.Trim().ToLower() == nome.Trim().ToLower());

                if (idCategoriaIgnorada.HasValue)
                {
                    consulta = consulta.Where(x => x.IdCategoria != idCategoriaIgnorada.Value);
                }

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCategoria, GetType().ToString());
                throw;
            }
        }

        public async Task<bool> ExistsByNomeAsync(string nome, int? idCategoriaIgnorada)
        {
            try
            {
                bool existe = await ConsultaNomeRepetido(nome, idCategoriaIgnorada)
                    .AnyAsync();

                return existe;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCategoria, GetType().ToString());
                throw;
            }
        }

        public async Task<Categoria> InsertAsync(Categoria categoria)
        {
            try
            {
                DateTime agora = DateTime.Now;

                categoria.IdCategoria = 0;
                categoria.CreatedAt = agora;
                categoria.UpdatedAt = agora;
                categoria.DisabledAt = null;

                _db.Categorias.Add(categoria);
                await _db.SaveChangesAsync();

                return categoria;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSalvarCategoria, GetType().ToString());
                throw;
            }
        }

        public async Task<bool> UpdateAsync(Categoria categoria)
        {
            try
            {
                Categoria? categoriaSalva = await _db.Categorias
                    .FirstOrDefaultAsync(x => x.IdCategoria == categoria.IdCategoria && x.DisabledAt == null);

                if (categoriaSalva == null)
                {
                    return false;
                }

                categoriaSalva.Nome = categoria.Nome;
                categoriaSalva.Descricao = categoria.Descricao;
                categoriaSalva.ValorDiariaBase = categoria.ValorDiariaBase;
                categoriaSalva.UpdatedAt = DateTime.Now;

                await _db.SaveChangesAsync();

                return true;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSalvarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>Lista todas, so ativas ou so desativadas, conforme a situacao pedida; ordenada por nome e paginada.</summary>
        public async Task<List<Categoria>> FindAllWithDisabledsAsync(SituacaoCategoriaFiltro situacao, int deslocamento, int quantidade)
        {
            try
            {
                List<Categoria> categorias = await ConsultaPorSituacao(situacao)
                    .AsNoTracking()
                    .OrderBy(x => x.Nome)
                    .ThenBy(x => x.IdCategoria)
                    .Skip(deslocamento)
                    .Take(quantidade)
                    .ToListAsync();

                return categorias;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarCategorias, GetType().ToString());
                throw;
            }
        }

        /// <summary>Conta as categorias da situacao pedida (inclui as desativadas quando a situacao pede).</summary>
        public async Task<int> CountWithDisabledsAsync(SituacaoCategoriaFiltro situacao)
        {
            try
            {
                int total = await ConsultaPorSituacao(situacao)
                    .CountAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarCategorias, GetType().ToString());
                throw;
            }
        }

        /// <summary>Busca uma categoria pelo id, ativa ou desativada (a area da plataforma precisa ver as duas).</summary>
        public async Task<Categoria?> FindByIdWithDisabledsAsync(int idCategoria)
        {
            try
            {
                Categoria? categoria = await _db.Categorias
                    .AsNoTracking()
                    .FirstOrDefaultAsync(x => x.IdCategoria == idCategoria);

                return categoria;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>Nomes das categorias ativas, menos a ignorada. Usado na unicidade sem acento e sem caixa (feita no servico).</summary>
        public async Task<List<string>> FindNomesAtivosAsync(int? idCategoriaIgnorada)
        {
            try
            {
                IQueryable<Categoria> consulta = _db.Categorias
                    .AsNoTracking()
                    .Where(x => x.DisabledAt == null);

                if (idCategoriaIgnorada.HasValue)
                {
                    consulta = consulta.Where(x => x.IdCategoria != idCategoriaIgnorada.Value);
                }

                List<string> nomes = await consulta
                    .Select(x => x.Nome)
                    .ToListAsync();

                return nomes;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>Exclusao logica: Disable() na categoria ativa e SaveChangesAsync. Devolve false se nao achar a ativa.</summary>
        public async Task<bool> DesativarAsync(int idCategoria)
        {
            try
            {
                Categoria? categoria = await _db.Categorias
                    .FirstOrDefaultAsync(x => x.IdCategoria == idCategoria && x.DisabledAt == null);

                if (categoria == null)
                {
                    return false;
                }

                categoria.Disable();
                await _db.SaveChangesAsync();

                return true;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSalvarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>Reativacao: zera DisabledAt e grava UpdatedAt. Devolve false se nao achar a desativada.</summary>
        public async Task<bool> ReativarAsync(int idCategoria)
        {
            try
            {
                Categoria? categoria = await _db.Categorias
                    .FirstOrDefaultAsync(x => x.IdCategoria == idCategoria && x.DisabledAt != null);

                if (categoria == null)
                {
                    return false;
                }

                categoria.DisabledAt = null;
                categoria.UpdatedAt = DateTime.Now;
                await _db.SaveChangesAsync();

                return true;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSalvarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>Quantidade de veiculos ativos de TODAS as locadoras ligados a categoria (uma consulta, so numero).</summary>
        public async Task<int> ContarVeiculosAtivosAsync(int idCategoria)
        {
            try
            {
                int total = await ConsultaVeiculosAtivosDaCategoria(idCategoria)
                    .FirstOrDefaultAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>Contagem de veiculos ativos de TODAS as locadoras, agrupada por categoria para os ids informados (uma consulta, sem N+1).</summary>
        public async Task<Dictionary<int, ContagemVeiculosAtivosCategoriaRegistro>> ContarVeiculosAtivosPorCategoriaAsync(List<int> idsCategorias)
        {
            try
            {
                List<ContagemVeiculosAtivosCategoriaRegistro> linhas = await ConsultaVeiculosAtivosPorCategoria(idsCategorias)
                    .ToListAsync();

                Dictionary<int, ContagemVeiculosAtivosCategoriaRegistro> totais = linhas.ToDictionary(linha => linha.IdCategoria, linha => linha);

                return totais;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada da contagem de veiculos ativos de UMA categoria, de qualquer locadora (sem filtro de empresa). So devolve o
        /// numero (COUNT agrupado pela categoria). Nenhuma coluna de veiculo, locadora ou cliente sai.
        /// </summary>
        private IQueryable<int> ConsultaVeiculosAtivosDaCategoria(int idCategoria)
        {
            try
            {
                IQueryable<int> consulta = _db.Veiculos
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.IdCategoria == idCategoria && x.DisabledAt == null)
                    .GroupBy(x => x.IdCategoria)
                    .Select(grupo => grupo.Count());

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada da contagem agrupada por categoria, de qualquer locadora (sem filtro de empresa), para os ids informados.
        /// So devolve, por categoria, a quantidade de veiculos ativos e de locadoras distintas (COUNT e COUNT DISTINCT do id_empresa).
        /// Nenhuma coluna de veiculo, locadora ou cliente sai.
        /// </summary>
        private IQueryable<ContagemVeiculosAtivosCategoriaRegistro> ConsultaVeiculosAtivosPorCategoria(List<int> idsCategorias)
        {
            try
            {
                IQueryable<ContagemVeiculosAtivosCategoriaRegistro> consulta = _db.Veiculos
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => idsCategorias.Contains(x.IdCategoria) && x.DisabledAt == null)
                    .GroupBy(x => x.IdCategoria)
                    .Select(grupo => new ContagemVeiculosAtivosCategoriaRegistro(grupo.Key, grupo.Count(), grupo.Select(x => x.IdEmpresa).Distinct().Count()));

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Gravacao condicionada da chave da foto: um UPDATE so na categoria ativa cuja ChaveFoto e a chaveEsperada (nulo compara com
        /// IS NULL), com UpdatedAt = DateTime.Now. Devolve true somente se alterou exatamente 1 linha. Nenhuma consulta de empresa:
        /// a categoria e global.
        /// </summary>
        public async Task<bool> AtualizarChaveFotoSeIgualAsync(int idCategoria, string? chaveEsperada, string? chaveNova)
        {
            try
            {
                DateTime agora = DateTime.Now;
                IQueryable<Categoria> consulta = _db.Categorias
                    .Where(x => x.IdCategoria == idCategoria && x.DisabledAt == null);

                if (chaveEsperada == null)
                {
                    consulta = consulta.Where(x => x.ChaveFoto == null);
                }
                else
                {
                    consulta = consulta.Where(x => x.ChaveFoto == chaveEsperada);
                }

                int linhas = await consulta
                    .ExecuteUpdateAsync(atualizacao => atualizacao
                        .SetProperty(x => x.ChaveFoto, chaveNova)
                        .SetProperty(x => x.UpdatedAt, agora));

                return linhas == 1;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroGravarFotoCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Zera a chave da foto removida: UPDATE condicionado so ao id e a chaveRemovida. Nao exige categoria ativa, para que uma
        /// desativacao no meio da remocao nao deixe a chave apontando para o objeto apagado. UpdatedAt e calculado antes da consulta.
        /// Devolve true somente se alterou 1 linha. Nenhuma consulta de empresa: a categoria e global.
        /// </summary>
        public async Task<bool> ZerarChaveFotoSeIgualWithDisabledsAsync(int idCategoria, string chaveRemovida)
        {
            try
            {
                DateTime agora = DateTime.Now;

                int linhas = await _db.Categorias
                    .Where(x => x.IdCategoria == idCategoria && x.ChaveFoto == chaveRemovida)
                    .ExecuteUpdateAsync(atualizacao => atualizacao
                        .SetProperty(x => x.ChaveFoto, (string?)null)
                        .SetProperty(x => x.UpdatedAt, agora));

                return linhas == 1;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroGravarFotoCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>Filtro da situacao: TODAS sem filtro, ATIVAS so ativas, DESATIVADAS so desativadas.</summary>
        private IQueryable<Categoria> ConsultaPorSituacao(SituacaoCategoriaFiltro situacao)
        {
            IQueryable<Categoria> consulta = _db.Categorias;

            if (situacao == SituacaoCategoriaFiltro.ATIVAS)
            {
                consulta = consulta.Where(x => x.DisabledAt == null);
            }
            else if (situacao == SituacaoCategoriaFiltro.DESATIVADAS)
            {
                consulta = consulta.Where(x => x.DisabledAt != null);
            }

            return consulta;
        }
    }
}
