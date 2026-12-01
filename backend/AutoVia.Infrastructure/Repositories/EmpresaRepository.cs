using AutoVia.Communication.ViewObjects.Frota;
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
    /// Persistência do cadastro público de locadoras e consulta das cidades com locadoras ativas.
    /// Empresa é global: as consultas de cidade/UF e de unicidade de CNPJ e e-mail acessam toda a plataforma. A checagem de CPF e de e-mail
    /// de funcionario e na plataforma inteira; as duas passam pela unica consulta que desliga o filtro "Empresa"
    /// (ConsultaFuncionariosDaPlataforma, SemEscopoEmpresa, declarado na lista fechada da guarda de testes). Leituras sem rastreamento e filtradas por DisabledAt nulo. Nenhum metodo
    /// remove a linha fisicamente.
    /// </summary>
    public class EmpresaRepository : IEmpresaRepository
    {
        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public EmpresaRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        /// <summary>Lista somente cidade e UF de locadoras ativas, em pares distintos e ordenados.</summary>
        public async Task<List<ReturnCidadeLocadoraVO>> FindCidadesAtivasAsync()
        {
            try
            {
                List<ReturnCidadeLocadoraVO> cidades = await ConsultaCidadesAtivas().ToListAsync();
                return cidades;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarLocadora, GetType().ToString());
                throw;
            }
        }

        internal IQueryable<ReturnCidadeLocadoraVO> ConsultaCidadesAtivas()
        {
            try
            {
                IReadOnlyList<string> ufsBrasileiras = ConstantsValues.UfsBrasileiras;
                return _db.Empresas.AsNoTracking()
                    .Where(x => x.Ativo && x.DisabledAt == null && !string.IsNullOrWhiteSpace(x.Cidade))
                    .Select(x => new { Cidade = x.Cidade.Trim(), Uf = x.Uf.ToUpper() })
                    .Where(x => ufsBrasileiras.Contains(x.Uf))
                    .Distinct()
                    .OrderBy(x => x.Cidade)
                    .ThenBy(x => x.Uf)
                    .Select(x => new ReturnCidadeLocadoraVO { Cidade = x.Cidade, Uf = x.Uf });
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Indica se existe empresa ativa (DisabledAt nulo) com o CNPJ informado (so digitos).</summary>
        public async Task<bool> ExistsByCnpjAsync(string cnpj)
        {
            try
            {
                bool existe = await _db.Empresas
                    .AsNoTracking()
                    .AnyAsync(x => x.Cnpj == cnpj && x.DisabledAt == null);

                return existe;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Indica se existe empresa ativa (DisabledAt nulo) com o e-mail informado. O e-mail chega aparado e em minusculas (gravado assim).</summary>
        public async Task<bool> ExistsByEmailAsync(string email)
        {
            try
            {
                bool existe = await _db.Empresas
                    .AsNoTracking()
                    .AnyAsync(x => x.Email == email && x.DisabledAt == null);

                return existe;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>Indica se o CNPJ informado pertence a empresa operadora da plataforma (Operadora verdadeiro).</summary>
        public async Task<bool> ExistsOperadoraByCnpjAsync(string cnpj)
        {
            try
            {
                bool existe = await _db.Empresas
                    .AsNoTracking()
                    .AnyAsync(x => x.Operadora && x.Cnpj == cnpj);

                return existe;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Indica se existe funcionario ativo (DisabledAt nulo, com ou sem Ativo) com o CPF, de QUALQUER empresa.
        /// BYPASS DECLARADO: o cadastro publico nao tem contexto de empresa, e o CPF e unico na plataforma. A equipe
        /// (P10-BE-03) usa este mesmo metodo no cadastro de funcionario, pela mesma regra de CPF unico entre todas as locadoras.
        /// </summary>
        public async Task<bool> ExistsFuncionarioByCpfAsync(string cpf)
        {
            try
            {
                bool existe = await ConsultaFuncionariosDaPlataforma()
                    .AnyAsync(x => x.Cpf == cpf);

                return existe;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Indica se existe funcionario ativo (DisabledAt nulo, com ou sem Ativo) com o e-mail, de QUALQUER empresa (bypass declarado,
        /// o mesmo da consulta do CPF). A comparacao ignora maiusculas (lower no SQL); funcionario sem e-mail nunca casa.
        /// O e-mail nunca vai para o log: so o erro tecnico e registrado.
        /// </summary>
        public async Task<bool> ExistsFuncionarioByEmailAsync(string email)
        {
            try
            {
                string emailNormalizado = StaticMethods.NormalizarEmail(email);

                bool existe = await ConsultaFuncionariosComEmail(emailNormalizado)
                    .AnyAsync();

                return existe;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta unica da plataforma para funcionarios: DisabledAt nulo, sem o filtro de locadora (bypass nomeado, declarado
        /// no topo da classe), sem rastreamento. E a base do CPF e do e-mail, para que a regra de busca seja uma so.
        /// </summary>
        private IQueryable<Funcionario> ConsultaFuncionariosDaPlataforma()
        {
            return _db.Funcionarios
                .SemEscopoEmpresa()
                .AsNoTracking()
                .Where(x => x.DisabledAt == null);
        }

        /// <summary>Funcionarios da plataforma cujo e-mail, sem diferenciar maiusculas, e o informado (ja normalizado pelo chamador).</summary>
        internal IQueryable<Funcionario> ConsultaFuncionariosComEmail(string emailNormalizado)
        {
            return ConsultaFuncionariosDaPlataforma()
                .Where(x => x.Email != null && x.Email.ToLower() == emailNormalizado);
        }

        /// <summary>
        /// Grava a empresa e o responsavel na mesma gravacao: a empresa leva o responsavel na colecao de funcionarios
        /// e um unico SaveChangesAsync grava os dois. Empresa e responsavel recebem o mesmo DateTime.Now (CreatedAt e UpdatedAt).
        /// </summary>
        public async Task<Empresa> InsertComResponsavelAsync(Empresa empresa, Funcionario responsavel)
        {
            try
            {
                DateTime agora = DateTime.Now;

                empresa.IdEmpresa = 0;
                empresa.CreatedAt = agora;
                empresa.UpdatedAt = agora;
                empresa.DisabledAt = null;

                responsavel.IdFuncionario = 0;
                responsavel.CreatedAt = agora;
                responsavel.UpdatedAt = agora;
                responsavel.DisabledAt = null;

                empresa.Funcionarios.Add(responsavel);
                _db.Empresas.Add(empresa);
                await _db.SaveChangesAsync();

                return empresa;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSalvarLocadora, GetType().ToString());
                throw;
            }
        }
    }
}
