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
    /// <summary>
    /// Persistencia da area da plataforma para usuarios. Os funcionarios saem pela base privada ConsultaFuncionariosDaGestao (todas
    /// as locadoras, sem a operadora e sem locadora desativada por exclusao logica) e os vinculos dos clientes pela base privada
    /// ConsultaVinculosDosClientes (todas as locadoras). Cada base tem um unico bypass nomeado do filtro de locadora. As projecoes
    /// trazem so as colunas da lista: nunca senha, token, CNH, telefone, endereco, nascimento nem data de admissao. Os clientes nao
    /// tem filtro de locadora e sao lidos pelo DbSet. A gravacao do acesso e por entidade rastreada, sem atualizacao em massa.
    /// </summary>
    public class PlataformaUsuarioRepository : IPlataformaUsuarioRepository
    {
        /// <summary>
        /// Projecao da linha de cliente da busca. So as colunas da lista (id, nome, CPF, e-mail, data do cadastro e ativo): sem senha_hash,
        /// google_sub, CNH, telefone, endereco nem data de nascimento. Publica para o teste de SQL conferir o que o banco recebe.
        /// </summary>
        public static readonly System.Linq.Expressions.Expression<System.Func<Cliente, ClienteGestaoLinha>> ProjecaoClienteGestao =
            x => new ClienteGestaoLinha
            {
                IdCliente = x.IdCliente,
                Nome = x.Nome,
                Cpf = x.Cpf,
                Email = x.Email,
                DataCadastro = x.DataCadastro,
                Ativo = x.Ativo
            };

        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public PlataformaUsuarioRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        /// <summary>Conta os funcionarios das locadoras que atendem ao termo e aos filtros.</summary>
        public async Task<int> ContarFuncionariosAsync(TipoBuscaPessoa tipo, string? valor, int? idLocadora, CargoFuncionario? cargo, bool? ativo)
        {
            try
            {
                int total = await AplicarFiltrosFuncionarios(ConsultaFuncionariosDaGestao(false), tipo, valor, idLocadora, cargo, ativo)
                    .CountAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarPlataformaFuncionarios, GetType().ToString());
                throw;
            }
        }

        /// <summary>Pagina de funcionarios, ordenada por nome e depois por id (ordem estavel).</summary>
        public async Task<List<FuncionarioGestaoLinha>> ListarFuncionariosAsync(TipoBuscaPessoa tipo, string? valor, int? idLocadora, CargoFuncionario? cargo, bool? ativo, int deslocamento, int quantidade)
        {
            try
            {
                IQueryable<Funcionario> filtrados = AplicarFiltrosFuncionarios(ConsultaFuncionariosDaGestao(false), tipo, valor, idLocadora, cargo, ativo);

                List<FuncionarioGestaoLinha> linhas = await ProjetarFuncionario(
                        filtrados.OrderBy(x => x.Nome).ThenBy(x => x.IdFuncionario).Skip(deslocamento).Take(quantidade))
                    .ToListAsync();

                return linhas;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarPlataformaFuncionarios, GetType().ToString());
                throw;
            }
        }

        /// <summary>Funcionario de uma locadora, sem rastreamento. Nulo para a operadora, para locadora desativada por exclusao logica e para inexistente.</summary>
        public async Task<FuncionarioGestaoLinha?> FindFuncionarioAsync(int idFuncionario)
        {
            try
            {
                FuncionarioGestaoLinha? linha = await ProjetarFuncionario(
                        ConsultaFuncionariosDaGestao(false).Where(x => x.IdFuncionario == idFuncionario))
                    .FirstOrDefaultAsync();

                return linha;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarPlataformaFuncionarios, GetType().ToString());
                throw;
            }
        }

        /// <summary>Conta os administradores ativos da locadora, sem o funcionario informado (trava do ultimo administrador).</summary>
        public async Task<int> ContarAdministradoresAtivosDaLocadoraAsync(int idEmpresa, int idFuncionarioIgnorado)
        {
            try
            {
                int total = await ConsultaFuncionariosDaGestao(false)
                    .Where(x => x.IdEmpresa == idEmpresa && x.Ativo && x.Cargo == CargoFuncionario.ADMINISTRADOR && x.IdFuncionario != idFuncionarioIgnorado)
                    .CountAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAlterarSituacaoPlataformaFuncionario, GetType().ToString());
                throw;
            }
        }

        /// <summary>Grava Ativo e UpdatedAt por entidade rastreada (nunca DisabledAt). Sem atualizacao em massa.</summary>
        public async Task<bool> SetSituacaoFuncionarioAsync(int idFuncionario, bool ativo)
        {
            try
            {
                Funcionario? funcionario = await ConsultaFuncionariosDaGestao(true)
                    .FirstOrDefaultAsync(x => x.IdFuncionario == idFuncionario);

                if (funcionario == null)
                {
                    return false;
                }

                funcionario.Ativo = ativo;
                funcionario.UpdatedAt = DateTime.Now;

                await _db.SaveChangesAsync();

                return true;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAlterarSituacaoPlataformaFuncionario, GetType().ToString());
                throw;
            }
        }

        /// <summary>Clientes que atendem ao CPF ou ao e-mail completos (comparacao exata), limitados a quantidade. Nome nunca e comparado.</summary>
        public async Task<List<ClienteGestaoLinha>> ListarClientesAsync(TipoBuscaPessoa tipo, string? valor, int quantidade)
        {
            try
            {
                List<ClienteGestaoLinha> linhas = await ConsultaClientesDaBusca(_db, tipo, valor ?? string.Empty)
                    .Take(quantidade)
                    .ToListAsync();

                return linhas;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarPlataformaClientes, GetType().ToString());
                throw;
            }
        }

        /// <summary>Vinculos (sem exclusao logica) agrupados por cliente e situacao, para os ids informados. So numeros e ids.</summary>
        public async Task<List<(int IdCliente, StatusCadastroCliente Status, int Total)>> ContarVinculosDosClientesAsync(List<int> idsClientes)
        {
            try
            {
                List<(int IdCliente, StatusCadastroCliente Status, int Total)> linhas = await ProjetarVinculosPorClienteEStatus(ConsultaVinculosDosClientes(), idsClientes)
                    .ToListAsync();

                return linhas;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarPlataformaClientes, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Base 1 (bypass nomeado do filtro de locadora): funcionarios sem exclusao logica, de locadora sem exclusao logica e que nao
        /// seja a operadora. Rastreada quando a gravacao precisa do objeto; sem rastreamento nas leituras. So as consultas de
        /// funcionario usam esta base.
        /// </summary>
        private IQueryable<Funcionario> ConsultaFuncionariosDaGestao(bool rastreada)
        {
            try
            {
                IQueryable<Funcionario> consulta = _db.Funcionarios
                    .SemEscopoEmpresa()
                    .Where(x => x.DisabledAt == null && x.Empresa.Operadora == false && x.Empresa.DisabledAt == null);

                if (!rastreada)
                {
                    consulta = consulta.AsNoTracking();
                }

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarPlataformaFuncionarios, GetType().ToString());
                throw;
            }
        }

        /// <summary>Base 2 (bypass nomeado do filtro de locadora): vinculos de cliente sem exclusao logica, de todas as locadoras.</summary>
        private IQueryable<ClienteLocadora> ConsultaVinculosDosClientes()
        {
            try
            {
                IQueryable<ClienteLocadora> consulta = _db.ClientesLocadoras
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.DisabledAt == null);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarPlataformaClientes, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Projecao dos vinculos por cliente e situacao para os ids informados: so contagem e agrupamento (GROUP BY id e status), sem
        /// coluna de pessoa. Privada para o teste de SQL conferir o que o banco recebe.
        /// </summary>
        private static IQueryable<(int IdCliente, StatusCadastroCliente Status, int Total)> ProjetarVinculosPorClienteEStatus(IQueryable<ClienteLocadora> consulta, List<int> idsClientes)
        {
            return consulta
                .Where(x => idsClientes.Contains(x.IdCliente))
                .GroupBy(x => new { x.IdCliente, x.Status })
                .Select(grupo => new ValueTuple<int, StatusCadastroCliente, int>(grupo.Key.IdCliente, grupo.Key.Status, grupo.Count()));
        }

        /// <summary>Projeta o funcionario para a linha da lista: so as colunas que a plataforma mostra.</summary>
        private static IQueryable<FuncionarioGestaoLinha> ProjetarFuncionario(IQueryable<Funcionario> consulta)
        {
            return consulta.Select(x => new FuncionarioGestaoLinha
            {
                IdFuncionario = x.IdFuncionario,
                Nome = x.Nome,
                Cpf = x.Cpf,
                Matricula = x.Matricula,
                Cargo = x.Cargo,
                Email = x.Email,
                Ativo = x.Ativo,
                IdEmpresa = x.IdEmpresa,
                NomeFantasiaEmpresa = x.Empresa.NomeFantasia,
                EmpresaAtiva = x.Empresa.Ativo
            });
        }

        /// <summary>Aplica o termo (nome por contem, CPF e e-mail por igualdade) e os filtros de locadora, cargo e situacao.</summary>
        private static IQueryable<Funcionario> AplicarFiltrosFuncionarios(IQueryable<Funcionario> consulta, TipoBuscaPessoa tipo, string? valor, int? idLocadora, CargoFuncionario? cargo, bool? ativo)
        {
            string texto = valor ?? string.Empty;
            IQueryable<Funcionario> filtrados = consulta;

            if (tipo == TipoBuscaPessoa.NOME)
            {
                filtrados = filtrados.Where(x => x.Nome.ToLower().Contains(texto));
            }
            else if (tipo == TipoBuscaPessoa.EMAIL)
            {
                filtrados = filtrados.Where(x => x.Email != null && x.Email.ToLower() == texto);
            }
            else if (tipo == TipoBuscaPessoa.CPF)
            {
                filtrados = filtrados.Where(x => x.Cpf == texto);
            }

            if (idLocadora.HasValue)
            {
                filtrados = filtrados.Where(x => x.IdEmpresa == idLocadora.Value);
            }

            if (cargo.HasValue)
            {
                filtrados = filtrados.Where(x => x.Cargo == cargo.Value);
            }

            if (ativo.HasValue)
            {
                filtrados = filtrados.Where(x => x.Ativo == ativo.Value);
            }

            return filtrados;
        }

        /// <summary>
        /// Consulta de clientes da busca (sem filtro de locadora, cliente nao tem). So igualdade exata: CPF pelos digitos ou e-mail
        /// normalizado. NENHUMA comparacao sobre a coluna nome (sem nome nao ha varredura da base). Projeta so as colunas da lista
        /// (sem senha, google_sub, CNH, telefone, endereco nem nascimento) e ordena por nome e depois por id. Privada para o teste de SQL.
        /// </summary>
        private static IQueryable<ClienteGestaoLinha> ConsultaClientesDaBusca(AutoViaDbContext db, TipoBuscaPessoa tipo, string texto)
        {
            IQueryable<Cliente> consulta = db.Clientes
                .AsNoTracking()
                .Where(x => x.DisabledAt == null);

            if (tipo == TipoBuscaPessoa.CPF)
            {
                consulta = consulta.Where(x => x.Cpf == texto);
            }
            else if (tipo == TipoBuscaPessoa.EMAIL)
            {
                consulta = consulta.Where(x => x.Email.ToLower() == texto);
            }
            else
            {
                consulta = consulta.Where(x => false);
            }

            return consulta
                .OrderBy(x => x.Nome)
                .ThenBy(x => x.IdCliente)
                .Select(ProjecaoClienteGestao);
        }
    }
}
