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
using System.Linq.Expressions;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Repositories
{
    /// <summary>
    /// Persistencia da area da plataforma de locadoras. A lista e o detalhe leem a tabela de locadoras (sem filtro global) e
    /// deixam a operadora de fora. As contagens entre locadoras passam por cinco bases privadas, cada uma com um unico bypass
    /// nomeado do filtro de locadora: veiculos, funcionarios, vinculos de cliente aprovados, locacoes em andamento e reservas
    /// em andamento. Cada contagem e uma projecao privada sobre a base (so COUNT e GROUP BY). Os metodos publicos so executam a
    /// projecao. A gravacao da situacao e por entidade rastreada, sem atualizacao em massa.
    /// </summary>
    public class PlataformaLocadoraRepository : IPlataformaLocadoraRepository
    {
        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public PlataformaLocadoraRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        /// <summary>Conta as locadoras da lista que atendem a busca e a situacao.</summary>
        public async Task<int> CountAsync(string? textoBusca, string? digitosCnpj, SituacaoLocadoraFiltro situacao)
        {
            try
            {
                int total = await ConsultaListagem(textoBusca, digitosCnpj, situacao).CountAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaLocadoras, GetType().ToString());
                throw;
            }
        }

        /// <summary>Pagina da lista, ordenada por nome fantasia e, no empate, por id (ordem estavel).</summary>
        public async Task<List<Empresa>> FindPaginaAsync(string? textoBusca, string? digitosCnpj, SituacaoLocadoraFiltro situacao, int deslocamento, int quantidade)
        {
            try
            {
                List<Empresa> empresas = await ConsultaListagem(textoBusca, digitosCnpj, situacao)
                    .OrderBy(x => x.NomeFantasia)
                    .ThenBy(x => x.IdEmpresa)
                    .Skip(deslocamento)
                    .Take(quantidade)
                    .ToListAsync();

                return empresas;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaLocadoras, GetType().ToString());
                throw;
            }
        }

        /// <summary>Locadora para o detalhe: sem operadora e sem exclusao logica, sem rastreamento.</summary>
        public async Task<Empresa?> FindDetalheAsync(int idEmpresa)
        {
            try
            {
                Empresa? empresa = await _db.Empresas
                    .AsNoTracking()
                    .FirstOrDefaultAsync(x => x.IdEmpresa == idEmpresa && x.Operadora == false && x.DisabledAt == null);

                return empresa;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Locadora para a troca de situacao: traz o campo Operadora do banco (a operadora responde 409 no servico).</summary>
        public async Task<Empresa?> FindParaSituacaoAsync(int idEmpresa)
        {
            try
            {
                Empresa? empresa = await _db.Empresas
                    .AsNoTracking()
                    .FirstOrDefaultAsync(x => x.IdEmpresa == idEmpresa && x.DisabledAt == null);

                return empresa;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Grava Ativo e UpdatedAt na locadora rastreada (nunca a operadora, nunca com exclusao logica). Sem atualizacao em massa.</summary>
        public async Task<bool> SetAtivoAsync(int idEmpresa, bool ativo)
        {
            try
            {
                Empresa? empresa = await _db.Empresas
                    .FirstOrDefaultAsync(x => x.IdEmpresa == idEmpresa && x.Operadora == false && x.DisabledAt == null);

                if (empresa == null)
                {
                    return false;
                }

                empresa.Ativo = ativo;
                empresa.UpdatedAt = DateTime.Now;

                await _db.SaveChangesAsync();

                return true;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAlterarSituacaoPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Ids de todos os funcionarios da locadora (sem exclusao logica), para invalidar as sessoes. Uso interno.</summary>
        public async Task<List<int>> ListarIdsFuncionariosAsync(int idEmpresa)
        {
            try
            {
                List<int> ids = await ConsultaFuncionariosDasLocadoras()
                    .Where(x => x.IdEmpresa == idEmpresa)
                    .Select(x => x.IdFuncionario)
                    .ToListAsync();

                return ids;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Veiculos ativos por locadora, uma consulta agrupada para os ids.</summary>
        public async Task<Dictionary<int, int>> ContarVeiculosAsync(List<int> idsEmpresas)
        {
            try
            {
                List<KeyValuePair<int, int>> linhas = await ProjetarVeiculosPorLocadora(ConsultaVeiculosDasLocadoras(), idsEmpresas)
                    .ToListAsync();

                return linhas.ToDictionary(par => par.Key, par => par.Value);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Funcionarios ativos e inativos por locadora numa so consulta (agrupada por locadora e por Ativo), para os ids.</summary>
        public async Task<Dictionary<int, (int Ativos, int Inativos)>> ContarFuncionariosAsync(List<int> idsEmpresas)
        {
            try
            {
                List<(int IdEmpresa, bool Ativo, int Total)> linhas = await ProjetarFuncionariosPorSituacao(ConsultaFuncionariosDasLocadoras(), idsEmpresas)
                    .ToListAsync();

                Dictionary<int, (int Ativos, int Inativos)> contagens = new Dictionary<int, (int Ativos, int Inativos)>();

                foreach ((int IdEmpresa, bool Ativo, int Total) linha in linhas)
                {
                    (int Ativos, int Inativos) atual = contagens.ContainsKey(linha.IdEmpresa) ? contagens[linha.IdEmpresa] : (0, 0);

                    contagens[linha.IdEmpresa] = linha.Ativo ? (atual.Ativos + linha.Total, atual.Inativos) : (atual.Ativos, atual.Inativos + linha.Total);
                }

                return contagens;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Vinculos de cliente aprovados por locadora, uma consulta agrupada para os ids.</summary>
        public async Task<Dictionary<int, int>> ContarVinculosAprovadosAsync(List<int> idsEmpresas)
        {
            try
            {
                List<KeyValuePair<int, int>> linhas = await ProjetarVinculosPorLocadora(ConsultaVinculosDasLocadoras(), idsEmpresas)
                    .ToListAsync();

                return linhas.ToDictionary(par => par.Key, par => par.Value);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Locacoes em andamento por locadora (a locadora vem do veiculo), uma consulta agrupada para os ids.</summary>
        public async Task<Dictionary<int, int>> ContarLocacoesAbertasAsync(List<int> idsEmpresas)
        {
            try
            {
                List<KeyValuePair<int, int>> linhas = await ProjetarLocacoesPorLocadora(ConsultaLocacoesAbertasDasLocadoras(), idsEmpresas)
                    .ToListAsync();

                return linhas.ToDictionary(par => par.Key, par => par.Value);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Reservas em andamento por locadora (a locadora vem do veiculo), uma consulta agrupada para os ids.</summary>
        public async Task<Dictionary<int, int>> ContarReservasAbertasAsync(List<int> idsEmpresas)
        {
            try
            {
                List<KeyValuePair<int, int>> linhas = await ProjetarReservasPorLocadora(ConsultaReservasAbertasDasLocadoras(), idsEmpresas)
                    .ToListAsync();

                return linhas.ToDictionary(par => par.Key, par => par.Value);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Opcoes de locadora: a mesma lista sem busca e com todas as situacoes (sem a operadora), por nome fantasia e id, ate a quantidade pedida. Projecao no banco.</summary>
        public async Task<List<PlataformaLocadoraOpcaoLinha>> ListarOpcoesAsync(int quantidade)
        {
            try
            {
                List<PlataformaLocadoraOpcaoLinha> linhas = await ConsultaOpcoes(quantidade).ToListAsync();

                return linhas;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarOpcoesPlataformaLocadoras, GetType().ToString());
                throw;
            }
        }

        /// <summary>Consulta das opcoes: a lista sem busca e com todas as situacoes, por nome fantasia e id, ate a quantidade, ja projetada no banco.</summary>
        private IQueryable<PlataformaLocadoraOpcaoLinha> ConsultaOpcoes(int quantidade)
        {
            try
            {
                IQueryable<PlataformaLocadoraOpcaoLinha> consulta = ConsultaListagem(null, null, SituacaoLocadoraFiltro.TODAS)
                    .OrderBy(x => x.NomeFantasia)
                    .ThenBy(x => x.IdEmpresa)
                    .Take(quantidade)
                    .Select(ProjetarOpcaoLocadora());

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarOpcoesPlataformaLocadoras, GetType().ToString());
                throw;
            }
        }

        /// <summary>Projecao da opcao da locadora no banco (lista fechada: id, nome, cidade, UF e situacao; sem contato, CNPJ nem endereco).</summary>
        private static Expression<Func<Empresa, PlataformaLocadoraOpcaoLinha>> ProjetarOpcaoLocadora()
        {
            return x => new PlataformaLocadoraOpcaoLinha
            {
                IdLocadora = x.IdEmpresa,
                NomeFantasia = x.NomeFantasia,
                Cidade = x.Cidade,
                Uf = x.Uf,
                Ativo = x.Ativo
            };
        }

        /// <summary>Lista das locadoras: sem operadora e sem exclusao logica, com a busca e a situacao aplicadas. Sem rastreamento.</summary>
        private IQueryable<Empresa> ConsultaListagem(string? textoBusca, string? digitosCnpj, SituacaoLocadoraFiltro situacao)
        {
            IQueryable<Empresa> consulta = _db.Empresas
                .AsNoTracking()
                .Where(x => x.Operadora == false && x.DisabledAt == null);

            if (situacao == SituacaoLocadoraFiltro.ATIVAS)
            {
                consulta = consulta.Where(x => x.Ativo);
            }
            else if (situacao == SituacaoLocadoraFiltro.DESATIVADAS)
            {
                consulta = consulta.Where(x => x.Ativo == false);
            }

            bool temTexto = !string.IsNullOrEmpty(textoBusca);
            bool temDigitos = !string.IsNullOrEmpty(digitosCnpj);

            if (temTexto && temDigitos)
            {
                consulta = consulta.Where(x => x.NomeFantasia.ToLower().Contains(textoBusca!)
                    || x.RazaoSocial.ToLower().Contains(textoBusca!)
                    || x.Cnpj.Contains(digitosCnpj!));
            }
            else if (temTexto)
            {
                consulta = consulta.Where(x => x.NomeFantasia.ToLower().Contains(textoBusca!) || x.RazaoSocial.ToLower().Contains(textoBusca!));
            }
            else if (temDigitos)
            {
                consulta = consulta.Where(x => x.Cnpj.Contains(digitosCnpj!));
            }

            return consulta;
        }

        /// <summary>Projecao (COUNT agrupado por locadora) de veiculos ativos para os ids. So numero e id da locadora.</summary>
        private static IQueryable<KeyValuePair<int, int>> ProjetarVeiculosPorLocadora(IQueryable<Veiculo> consulta, List<int> idsEmpresas)
        {
            return consulta
                .Where(x => idsEmpresas.Contains(x.IdEmpresa))
                .GroupBy(x => x.IdEmpresa)
                .Select(grupo => new KeyValuePair<int, int>(grupo.Key, grupo.Count()));
        }

        /// <summary>Projecao (COUNT agrupado por locadora e por Ativo) de funcionarios para os ids. So numero, id da locadora e situacao.</summary>
        private static IQueryable<(int IdEmpresa, bool Ativo, int Total)> ProjetarFuncionariosPorSituacao(IQueryable<Funcionario> consulta, List<int> idsEmpresas)
        {
            return consulta
                .Where(x => idsEmpresas.Contains(x.IdEmpresa))
                .GroupBy(x => new { x.IdEmpresa, x.Ativo })
                .Select(grupo => new ValueTuple<int, bool, int>(grupo.Key.IdEmpresa, grupo.Key.Ativo, grupo.Count()));
        }

        /// <summary>Projecao (COUNT agrupado por locadora) de vinculos aprovados para os ids. So numero e id da locadora.</summary>
        private static IQueryable<KeyValuePair<int, int>> ProjetarVinculosPorLocadora(IQueryable<ClienteLocadora> consulta, List<int> idsEmpresas)
        {
            return consulta
                .Where(x => idsEmpresas.Contains(x.IdEmpresa))
                .GroupBy(x => x.IdEmpresa)
                .Select(grupo => new KeyValuePair<int, int>(grupo.Key, grupo.Count()));
        }

        /// <summary>Projecao (COUNT agrupado por locadora do veiculo) de locacoes em andamento para os ids.</summary>
        private static IQueryable<KeyValuePair<int, int>> ProjetarLocacoesPorLocadora(IQueryable<Locacao> consulta, List<int> idsEmpresas)
        {
            return consulta
                .Where(x => idsEmpresas.Contains(x.Veiculo.IdEmpresa))
                .GroupBy(x => x.Veiculo.IdEmpresa)
                .Select(grupo => new KeyValuePair<int, int>(grupo.Key, grupo.Count()));
        }

        /// <summary>Projecao (COUNT agrupado por locadora do veiculo) de reservas em andamento para os ids.</summary>
        private static IQueryable<KeyValuePair<int, int>> ProjetarReservasPorLocadora(IQueryable<Reserva> consulta, List<int> idsEmpresas)
        {
            return consulta
                .Where(x => idsEmpresas.Contains(x.Veiculo.IdEmpresa))
                .GroupBy(x => x.Veiculo.IdEmpresa)
                .Select(grupo => new KeyValuePair<int, int>(grupo.Key, grupo.Count()));
        }

        /// <summary>Base 1 (bypass nomeado): veiculos sem exclusao logica, de todas as locadoras. So as contagens leem esta base.</summary>
        private IQueryable<Veiculo> ConsultaVeiculosDasLocadoras()
        {
            try
            {
                IQueryable<Veiculo> consulta = _db.Veiculos
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.DisabledAt == null);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Base 2 (bypass nomeado): funcionarios sem exclusao logica, de todas as locadoras. Contagem e, so para o servico, ids.</summary>
        private IQueryable<Funcionario> ConsultaFuncionariosDasLocadoras()
        {
            try
            {
                IQueryable<Funcionario> consulta = _db.Funcionarios
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.DisabledAt == null);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Base 3 (bypass nomeado): vinculos de cliente aprovados e sem exclusao logica, de todas as locadoras.</summary>
        private IQueryable<ClienteLocadora> ConsultaVinculosDasLocadoras()
        {
            try
            {
                IQueryable<ClienteLocadora> consulta = _db.ClientesLocadoras
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.Status == StatusCadastroCliente.APROVADO && x.DisabledAt == null);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Base 4 (bypass nomeado): locacoes em andamento (EM_ANDAMENTO ou ATRASADA) sem exclusao logica, de todas as locadoras.</summary>
        private IQueryable<Locacao> ConsultaLocacoesAbertasDasLocadoras()
        {
            try
            {
                IQueryable<Locacao> consulta = _db.Locacoes
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.DisabledAt == null && (x.Status == StatusLocacao.EM_ANDAMENTO || x.Status == StatusLocacao.ATRASADA));

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Base 5 (bypass nomeado): reservas em andamento (ATIVA ou CONFIRMADA) sem exclusao logica, de todas as locadoras.</summary>
        private IQueryable<Reserva> ConsultaReservasAbertasDasLocadoras()
        {
            try
            {
                IQueryable<Reserva> consulta = _db.Reservas
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.DisabledAt == null && (x.Status == StatusReserva.ATIVA || x.Status == StatusReserva.CONFIRMADA));

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }
    }
}
