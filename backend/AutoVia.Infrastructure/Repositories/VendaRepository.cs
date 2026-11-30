using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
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
    /// Acesso a dados da venda (P6-BE-03 e P6-BE-04). Nenhuma consulta desliga o filtro "Empresa" (venda, proposta e locação
    /// pelo veículo). A efetivação roda em RepeatableRead: se duas pessoas venderem o mesmo carro ao mesmo tempo, as duas
    /// gravam na linha do veículo e o PostgreSQL recusa a segunda (40001), que vira 409. Todo catch registra no log e relança.
    /// </summary>
    public class VendaRepository : IVendaRepository
    {
        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public VendaRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        public async Task<Venda> EfetivarAsync(EfetivacaoVendaPedido pedido)
        {
            try
            {
                DateTime agora = DateTime.Now;

                await using IDbContextTransaction transacao = await _db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead);

                PropostaCompra? proposta = await _db.PropostasCompra
                    .Include(x => x.Veiculo)
                    .FirstOrDefaultAsync(x => x.IdPropostaCompra == pedido.IdPropostaCompra && x.DisabledAt == null);

                if (proposta == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroPropostaNaoEncontrada);
                }

                int idVeiculo = proposta.IdVeiculo;
                bool jaVendido = await _db.Vendas.AnyAsync(x => x.IdVeiculo == idVeiculo && x.DisabledAt == null);
                bool locacaoEmAndamento = await _db.Locacoes.AnyAsync(x => x.IdVeiculo == idVeiculo
                    && x.DisabledAt == null
                    && (x.Status == StatusLocacao.EM_ANDAMENTO || x.Status == StatusLocacao.ATRASADA));
                bool notaFiscalDuplicada = pedido.NumeroNotaFiscal != null
                    && await _db.Vendas.AnyAsync(x => x.NumeroNotaFiscal == pedido.NumeroNotaFiscal && x.DisabledAt == null);

                string? motivo = RegrasVenda.MotivoRecusaEfetivacao(jaVendido, locacaoEmAndamento, proposta.Status, proposta.Veiculo.Status, notaFiscalDuplicada);

                if (motivo != null)
                {
                    throw new BusinessException(motivo);
                }

                Venda venda = new Venda
                {
                    IdVeiculo = idVeiculo,
                    IdCliente = proposta.IdCliente,
                    IdFuncionario = pedido.IdFuncionario,
                    DataVenda = pedido.DataVenda,
                    ValorVenda = proposta.ValorVenda,
                    FormaPagamento = pedido.FormaPagamento,
                    NumeroNotaFiscal = pedido.NumeroNotaFiscal,
                    StatusDocumentacao = StatusDocumentacaoVenda.PENDENTE,
                    CreatedAt = agora,
                    UpdatedAt = agora
                };
                _db.Vendas.Add(venda);

                proposta.Veiculo.Status = StatusVeiculo.VENDIDO;
                proposta.Veiculo.UpdatedAt = agora;
                proposta.Status = StatusPropostaCompra.ACEITA;
                proposta.UpdatedAt = agora;

                List<PropostaCompra> outras = await _db.PropostasCompra
                    .Where(x => x.IdVeiculo == idVeiculo
                        && x.IdPropostaCompra != proposta.IdPropostaCompra
                        && x.Status == StatusPropostaCompra.ENVIADA
                        && x.DisabledAt == null)
                    .ToListAsync();

                foreach (PropostaCompra outra in outras)
                {
                    outra.Status = StatusPropostaCompra.RECUSADA;
                    outra.UpdatedAt = agora;
                }

                await _db.SaveChangesAsync();
                await transacao.CommitAsync();

                return venda;
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (Exception ex) when (EhConflitoDeGravacao(ex))
            {
                _logService.Write(ex, ConstantsMessage.ErroEfetivarVenda, GetType().ToString());
                throw new BusinessException(ConstantsMessage.ErroVendaVendidoAoMesmoTempo);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEfetivarVenda, GetType().ToString());
                throw;
            }
        }

        public async Task<Venda?> FindByIdAsync(int idVenda)
        {
            try
            {
                Venda? venda = await _db.Vendas
                    .AsNoTracking()
                    .Include(x => x.Veiculo)
                    .Include(x => x.Cliente)
                    .Include(x => x.Funcionario)
                    .FirstOrDefaultAsync(x => x.IdVenda == idVenda && x.DisabledAt == null);

                return venda;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarVenda, GetType().ToString());
                throw;
            }
        }

        public async Task<bool> UpdateDocumentacaoAsync(int idVenda, StatusDocumentacaoVenda esperado, StatusDocumentacaoVenda novo)
        {
            try
            {
                Venda? salva = await _db.Vendas.FirstOrDefaultAsync(x => x.IdVenda == idVenda && x.DisabledAt == null);

                if (salva == null || salva.StatusDocumentacao != esperado)
                {
                    return false;
                }

                salva.StatusDocumentacao = novo;
                salva.UpdatedAt = DateTime.Now;
                await _db.SaveChangesAsync();

                return true;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAlterarDocumentacaoVenda, GetType().ToString());
                throw;
            }
        }

        public async Task<List<NegociacaoVendaRegistro>> FindNegociacoesAsync(EtapaNegociacaoVenda? etapa, int deslocamento, int quantidade)
        {
            try
            {
                List<NegociacaoVendaRegistro> pagina = await Projetar(ConsultaNegociacoes(etapa)
                        .OrderByDescending(x => x.Proposta.CreatedAt)
                        .ThenByDescending(x => x.Proposta.IdPropostaCompra)
                        .Skip(deslocamento)
                        .Take(quantidade))
                    .ToListAsync();

                return pagina;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        public async Task<int> CountNegociacoesAsync(EtapaNegociacaoVenda? etapa)
        {
            try
            {
                int total = await ConsultaNegociacoes(etapa).CountAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        public async Task<ResumoNegociacoesRegistro> ResumoAsync(DateOnly inicioDoMes)
        {
            try
            {
                IQueryable<PropostaCompra> abertas = _db.PropostasCompra
                    .AsNoTracking()
                    .Where(x => x.Status == StatusPropostaCompra.ENVIADA && x.DisabledAt == null);

                int propostasEmAberto = await abertas.CountAsync();
                decimal valorEmAberto = await abertas.SumAsync(x => (decimal?)x.ValorVenda) ?? 0m;
                int emTransferencia = await _db.Vendas
                    .AsNoTracking()
                    .CountAsync(x => x.StatusDocumentacao == StatusDocumentacaoVenda.EM_TRANSFERENCIA && x.DisabledAt == null);
                int vendasNoMes = await _db.Vendas
                    .AsNoTracking()
                    .CountAsync(x => x.DataVenda >= inicioDoMes && x.DisabledAt == null);

                return new ResumoNegociacoesRegistro(propostasEmAberto, valorEmAberto, emTransferencia, vendasNoMes);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada da listagem de negociações (filtro "Empresa" ligado): propostas ativas enviadas ou aceitas e, para as
        /// aceitas, a venda do veículo (uma por veículo). A etapa PROPOSTA_ENVIADA filtra a proposta; as outras, o estágio da
        /// documentação da venda.
        /// </summary>
        public IQueryable<ParNegociacao> ConsultaNegociacoes(EtapaNegociacaoVenda? etapa)
        {
            IQueryable<ParNegociacao> consulta =
                from proposta in _db.PropostasCompra.AsNoTracking()
                where proposta.DisabledAt == null
                    && (proposta.Status == StatusPropostaCompra.ENVIADA || proposta.Status == StatusPropostaCompra.ACEITA)
                from venda in _db.Vendas
                    .Where(x => x.IdVeiculo == proposta.IdVeiculo && x.DisabledAt == null && proposta.Status == StatusPropostaCompra.ACEITA)
                    .DefaultIfEmpty()
                select new ParNegociacao { Proposta = proposta, Venda = venda };

            if (!etapa.HasValue)
            {
                return consulta;
            }

            if (etapa.Value == EtapaNegociacaoVenda.PROPOSTA_ENVIADA)
            {
                return consulta.Where(x => x.Proposta.Status == StatusPropostaCompra.ENVIADA);
            }

            StatusDocumentacaoVenda estagio = etapa.Value == EtapaNegociacaoVenda.EM_TRANSFERENCIA
                ? StatusDocumentacaoVenda.EM_TRANSFERENCIA
                : etapa.Value == EtapaNegociacaoVenda.CONCLUIDA ? StatusDocumentacaoVenda.CONCLUIDA : StatusDocumentacaoVenda.PENDENTE;

            return consulta.Where(x => x.Venda != null && x.Venda.StatusDocumentacao == estagio);
        }

        /// <summary>Projeção da linha de negociação, com o veículo, o cliente e o vendedor.</summary>
        public static IQueryable<NegociacaoVendaRegistro> Projetar(IQueryable<ParNegociacao> consulta)
        {
            return consulta.Select(x => new NegociacaoVendaRegistro(
                x.Proposta.IdPropostaCompra,
                x.Proposta.CreatedAt,
                x.Proposta.IdVeiculo,
                x.Proposta.Veiculo.Placa,
                x.Proposta.Veiculo.Marca,
                x.Proposta.Veiculo.Modelo,
                (int)x.Proposta.Veiculo.AnoFabricacao,
                (int)x.Proposta.Veiculo.AnoModelo,
                x.Proposta.Veiculo.Cor,
                x.Proposta.Cliente.Nome,
                x.Proposta.Cliente.Cpf,
                x.Proposta.ValorVenda,
                x.Proposta.ValorEntrada,
                x.Proposta.NumeroParcelas,
                x.Proposta.ValorParcela,
                x.Venda != null ? x.Venda.IdVenda : (int?)null,
                x.Venda != null ? x.Venda.Funcionario.Nome : null,
                x.Venda != null ? x.Venda.FormaPagamento : (FormaPagamentoVenda?)null,
                x.Venda != null ? x.Venda.NumeroNotaFiscal : null,
                x.Venda != null ? x.Venda.StatusDocumentacao : (StatusDocumentacaoVenda?)null,
                x.Venda != null ? x.Venda.DataVenda : (DateOnly?)null));
        }

        /// <summary>Recusa do PostgreSQL por gravação concorrente na mesma linha (40001), direta ou dentro do DbUpdateException.</summary>
        private static bool EhConflitoDeGravacao(Exception ex)
        {
            PostgresException? postgres = ex as PostgresException ?? ex.InnerException as PostgresException;

            return postgres != null && postgres.SqlState == PostgresErrorCodes.SerializationFailure;
        }
    }

    /// <summary>Par proposta e venda da consulta de negociações (a venda é nula enquanto a proposta não foi aceita).</summary>
    public class ParNegociacao
    {
        public PropostaCompra Proposta { get; set; } = null!;

        public Venda? Venda { get; set; }
    }
}
