using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Storage;
using Npgsql;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Repositories
{
    /// <summary>
    /// Persistencia do cliente sobre o AutoViaDbContext. Leituras sem rastreamento e
    /// sempre filtradas pelos registros ativos (DisabledAt nulo). Nenhum metodo remove
    /// a linha fisicamente.
    /// </summary>
    public class ClienteRepository : IClienteRepository
    {
        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public ClienteRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        /// <summary>
        /// Consulta dos clientes ativos com vinculo com a empresa (RF-59, T-BE-06): ao menos uma reserva, locacao OU venda
        /// em veiculo da empresa, OU um vinculo ativo em cliente_locadora com a empresa (qualquer status, inclusive
        /// PENDENTE e RECUSADO). Cliente e global, entao nao ha filtro "Empresa" na propria entidade: o escopo e estes
        /// EXISTS explicitos. Reserva, Locacao e Venda ja tem o filtro global "Empresa", que entra em cada subconsulta
        /// com o mesmo id do contexto; a condicao explicita repete esse valor (sem anular nem somar outra regra).
        /// Cada subconsulta so conta registro ativo (DisabledAt nulo): reserva, locacao, venda ou vinculo excluido
        /// logicamente nao gera vinculo. Status cancelado continua contando (o cliente ja negociou com a locadora).
        /// Id nao positivo gera a condicao falsa (fail-closed). Sem rastreamento.
        /// </summary>
        public IQueryable<Cliente> ConsultaDeClientesDaEmpresa(int idEmpresa)
        {
            try
            {
                IQueryable<Cliente> consulta = _db.Clientes
                    .AsNoTracking()
                    .Where(x => x.DisabledAt == null
                        && idEmpresa > 0
                        && (_db.Reservas.Any(r => r.DisabledAt == null && r.IdCliente == x.IdCliente && r.Veiculo.IdEmpresa == idEmpresa)
                            || _db.Locacoes.Any(l => l.DisabledAt == null && l.IdCliente == x.IdCliente && l.Veiculo.IdEmpresa == idEmpresa)
                            || _db.Vendas.Any(v => v.DisabledAt == null && v.IdCliente == x.IdCliente && v.Veiculo.IdEmpresa == idEmpresa)
                            || _db.ClientesLocadoras.Any(vinculo => vinculo.DisabledAt == null && vinculo.IdCliente == x.IdCliente && vinculo.IdEmpresa == idEmpresa)));

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCliente, GetType().ToString());
                throw;
            }
        }

        /// <summary>Lista os clientes ativos com vinculo com a empresa, com filtro de status opcional, ordenados por DataCadastro e IdCliente, paginados.</summary>
        public async Task<List<Cliente>> FindAllAsync(int idEmpresa, StatusCadastroCliente? status, int deslocamento, int quantidade)
        {
            try
            {
                IQueryable<Cliente> consulta = ConsultaDeClientesDaEmpresa(idEmpresa);

                if (status.HasValue)
                {
                    consulta = consulta.Where(x => x.StatusCadastro == status.Value);
                }

                List<Cliente> clientes = await consulta
                    .OrderBy(x => x.DataCadastro)
                    .ThenBy(x => x.IdCliente)
                    .Skip(deslocamento)
                    .Take(quantidade)
                    .ToListAsync();

                return clientes;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarClientes, GetType().ToString());
                throw;
            }
        }

        /// <summary>Conta os clientes ativos com vinculo com a empresa, com o mesmo filtro de status da listagem.</summary>
        public async Task<int> CountAsync(int idEmpresa, StatusCadastroCliente? status)
        {
            try
            {
                IQueryable<Cliente> consulta = ConsultaDeClientesDaEmpresa(idEmpresa);

                if (status.HasValue)
                {
                    consulta = consulta.Where(x => x.StatusCadastro == status.Value);
                }

                int total = await consulta.CountAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarClientes, GetType().ToString());
                throw;
            }
        }

        /// <summary>Busca um cliente ativo pelo id, somente se tiver vinculo com a empresa; null se nao existir, estiver desativado ou for de outra empresa.</summary>
        public async Task<Cliente?> FindByIdAsync(int idEmpresa, int idCliente)
        {
            try
            {
                Cliente? cliente = await ConsultaDeClientesDaEmpresa(idEmpresa)
                    .FirstOrDefaultAsync(x => x.IdCliente == idCliente);

                return cliente;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCliente, GetType().ToString());
                throw;
            }
        }

        /// <summary>Busca o cliente pelo id na plataforma, sem escopo de locadora e sem rastreamento: so DisabledAt nulo.</summary>
        public async Task<Cliente?> FindByIdPlataformaAsync(int idCliente)
        {
            try
            {
                Cliente? cliente = await _db.Clientes
                    .AsNoTracking()
                    .FirstOrDefaultAsync(x => x.IdCliente == idCliente && x.DisabledAt == null);

                return cliente;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCliente, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Grava Ativo, VersaoSessao e UpdatedAt por entidade rastreada (nunca DisabledAt). Sem atualizacao em massa. O metodo
        /// solta a entidade rastreada do cliente antes de cada tentativa e pode limpar o rastreamento do contexto na nova tentativa
        /// (falha de serializacao). Por isso deve ser chamado sem alteracao pendente no contexto e sem transacao aberta por quem chama.
        /// </summary>
        public async Task<bool> SetAtivoAsync(int idCliente, bool ativo)
        {
            try
            {
                int tentativa = 0;

                while (true)
                {
                    tentativa++;

                    try
                    {
                        return await GravarSituacaoAsync(idCliente, ativo);
                    }
                    catch (Exception ex) when (EhFalhaDeSerializacao(ex) && tentativa < ConstantsValues.MaximoTentativasSetAtivoCliente)
                    {
                        // Outra gravacao confirmou depois da leitura: a transacao ja foi desfeita. Limpa o rastreamento e le de novo.
                        _db.ChangeTracker.Clear();
                    }
                }
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSalvarCliente, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Uma tentativa de gravar Ativo e a versao da sessao numa transacao RepeatableRead: a leitura e a gravacao veem o mesmo
        /// instantaneo, e uma gravacao concorrente confirmada depois dele faz o PostgreSQL recusar a atualizacao (40001). A versao
        /// soma so quando o estado muda. Sem o estado mudar, nada e gravado.
        /// </summary>
        private async Task<bool> GravarSituacaoAsync(int idCliente, bool ativo)
        {
            await using IDbContextTransaction transacao = await _db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead);

            // Le de novo do banco: uma entidade deste cliente rastreada por chamada anterior no mesmo contexto teria valores velhos.
            EntityEntry<Cliente>? rastreado = _db.ChangeTracker.Entries<Cliente>().FirstOrDefault(entrada => entrada.Entity.IdCliente == idCliente);

            if (rastreado != null)
            {
                rastreado.State = EntityState.Detached;
            }

            Cliente? cliente = await _db.Clientes
                .FirstOrDefaultAsync(x => x.IdCliente == idCliente && x.DisabledAt == null);

            if (cliente == null)
            {
                await transacao.RollbackAsync();

                return false;
            }

            // Soma na versao da sessao so quando o estado muda: o token emitido antes deixa de valer (auth-sessao-v4).
            if (cliente.Ativo != ativo)
            {
                cliente.VersaoSessao += 1;
                cliente.Ativo = ativo;
                cliente.UpdatedAt = DateTime.Now;
            }

            await _db.SaveChangesAsync();
            await transacao.CommitAsync();

            return true;
        }

        /// <summary>Indica se a excecao (ou alguma interna) e a falha de serializacao do PostgreSQL, que pede nova tentativa.</summary>
        private static bool EhFalhaDeSerializacao(Exception ex)
        {
            for (Exception? atual = ex; atual != null; atual = atual.InnerException)
            {
                if (atual is PostgresException postgres && postgres.SqlState == ConstantsValues.CodigoFalhaSerializacaoPostgres)
                {
                    return true;
                }
            }

            return false;
        }

        /// <summary>
        /// Consulta da unicidade de CPF. So monta a consulta, sem executar: a execucao, com try/catch e log, fica em ExistsByCpfAsync. Nao filtra Ativo: o
        /// cliente bloqueado continua ocupando o CPF. Publica para o teste de SQL por ToQueryString.
        /// </summary>
        public IQueryable<Cliente> ConsultaUnicidadeCpf(string cpf)
        {
            return _db.Clientes.Where(x => x.Cpf == cpf && x.DisabledAt == null);
        }

        /// <summary>
        /// Consulta da unicidade de e-mail. So monta a consulta: a execucao, com try/catch e log, fica em ExistsByEmailAsync. Nao filtra Ativo: o cliente
        /// bloqueado continua ocupando o e-mail. Publica para o teste de SQL por ToQueryString.
        /// </summary>
        public IQueryable<Cliente> ConsultaUnicidadeEmail(string emailMinusculo)
        {
            return _db.Clientes.Where(x => x.DisabledAt == null && x.Email.ToLower() == emailMinusculo);
        }

        /// <summary>Verifica se existe cliente (ativo ou bloqueado, nao desativado) com o CPF informado.</summary>
        public async Task<bool> ExistsByCpfAsync(string cpf)
        {
            try
            {
                bool existe = await ConsultaUnicidadeCpf(cpf).AnyAsync();

                return existe;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCliente, GetType().ToString());
                throw;
            }
        }

        /// <summary>Verifica se existe cliente ativo com o numero de CNH informado.</summary>
        public async Task<bool> ExistsByCnhNumeroAsync(string cnhNumero)
        {
            try
            {
                bool existe = await _db.Clientes
                    .AnyAsync(x => x.CnhNumero == cnhNumero && x.DisabledAt == null);

                return existe;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCliente, GetType().ToString());
                throw;
            }
        }

        /// <summary>Verifica se existe cliente ativo com o e-mail informado. A comparacao ignora maiusculas e bordas: o e-mail chega aparado em minusculas (lower(email) no SQL).</summary>
        public async Task<bool> ExistsByEmailAsync(string email)
        {
            try
            {
                string emailMinusculo = email.Trim().ToLowerInvariant();

                bool existe = await ConsultaUnicidadeEmail(emailMinusculo).AnyAsync();

                return existe;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarCliente, GetType().ToString());
                throw;
            }
        }

        /// <summary>Grava um novo cliente: id gerado pelo banco, DataCadastro, CreatedAt e UpdatedAt com o mesmo DateTime.Now, DisabledAt nulo.</summary>
        public async Task<Cliente> InsertAsync(Cliente cliente)
        {
            try
            {
                DateTime agora = DateTime.Now;

                cliente.IdCliente = 0;
                cliente.DataCadastro = agora;
                cliente.CreatedAt = agora;
                cliente.UpdatedAt = agora;
                cliente.DisabledAt = null;

                _db.Clientes.Add(cliente);
                await _db.SaveChangesAsync();

                return cliente;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSalvarCliente, GetType().ToString());
                throw;
            }
        }
    }
}
