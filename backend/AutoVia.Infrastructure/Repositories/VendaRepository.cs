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
    /// Acesso a dados da venda (P6-BE-03 e P6-BE-04). Fora da visão da plataforma (equipe AutoVia), nenhuma consulta desliga o
    /// filtro "Empresa" (venda, proposta e locação pelo veículo); na visão, as consultas de leitura passam por ComVisaoDaPlataforma. A efetivação lê a proposta sem rastreamento, fora da transação, só para achar o veículo; depois abre a
    /// transação em ReadCommitted, trava o veículo (e, só com nota fiscal, a locadora) e só então confere: as conferências
    /// leem o estado travado. Se o PostgreSQL recusar a gravação por conflito (40001 ou 40P01), ou a espera da trava estourar
    /// (55P03, em 5 s, Z5 de 30/11/2026), a recusa vira 409. Todo catch
    /// registra no log e relança.
    /// </summary>
    public class VendaRepository : IVendaRepository
    {
        /// <summary>Trava da linha da locadora pelo id do contexto (FOR NO KEY UPDATE): nao bloqueia as chaves estrangeiras que apontam para ela.</summary>
        private const string SqlTravaEmpresaVenda = "SELECT * FROM empresa WHERE id_empresa = {0} AND disabled_at IS NULL FOR NO KEY UPDATE";

        /// <summary>Espera maxima por trava na efetivacao (Z5, 30/11/2026): vale so dentro da transacao da efetivacao (SET LOCAL). Sem dado de usuario.</summary>
        private const string SqlEsperaMaximaTravaVenda = "SET LOCAL lock_timeout = '" + ConstantsValues.EsperaMaximaTravaVenda + "'";

        /// <summary>Limite da descida pela cadeia de InnerException: impede laço infinito numa cadeia circular ou absurda.</summary>
        private const int LimiteDeNiveisDaCadeia = 10;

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

                PropostaCompra? propostaSemTrava = await _db.PropostasCompra
                    .AsNoTracking()
                    .FirstOrDefaultAsync(x => x.IdPropostaCompra == pedido.IdPropostaCompra && x.DisabledAt == null);

                if (propostaSemTrava == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroPropostaNaoEncontrada);
                }

                int idVeiculo = propostaSemTrava.IdVeiculo;

                await using IDbContextTransaction transacao = await _db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted);

                await _db.Database.ExecuteSqlRawAsync(SqlEsperaMaximaTravaVenda);

                Veiculo? veiculo = await ConsultaTravaVeiculo(idVeiculo).FirstOrDefaultAsync();

                if (veiculo == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroVeiculoNaoEncontrado);
                }

                if (pedido.NumeroNotaFiscal != null)
                {
                    Empresa? empresaTravada = await ConsultaTravaEmpresa(_db.IdEmpresaContexto).AsNoTracking().FirstOrDefaultAsync();

                    if (empresaTravada == null)
                    {
                        throw new UnauthorizedException(ConstantsMessage.ErroNaoAutenticado);
                    }
                }

                PropostaCompra? proposta = await _db.PropostasCompra
                    .FirstOrDefaultAsync(x => x.IdPropostaCompra == pedido.IdPropostaCompra && x.DisabledAt == null);

                if (proposta == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroPropostaNaoEncontrada);
                }

                if (proposta.IdVeiculo != idVeiculo)
                {
                    throw new BusinessException(ConstantsMessage.ErroVendaAlteradaAoMesmoTempo);
                }

                bool jaVendido = await _db.Vendas.AnyAsync(x => x.IdVeiculo == idVeiculo && x.DisabledAt == null);
                StatusLocacao[] statusEmAndamento = RegrasVenda.StatusLocacoesEmAndamento();
                bool locacaoEmAndamento = await _db.Locacoes.AnyAsync(x => x.IdVeiculo == idVeiculo
                    && x.DisabledAt == null
                    && statusEmAndamento.Contains(x.Status));
                bool notaFiscalDuplicada = pedido.NumeroNotaFiscal != null
                    && await ConsultaVendasComNotaFiscal(pedido.NumeroNotaFiscal).AnyAsync();

                string? motivo = RegrasVenda.MotivoRecusaEfetivacao(jaVendido, locacaoEmAndamento, proposta.Status, veiculo.Status, notaFiscalDuplicada);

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

                veiculo.Status = StatusVeiculo.VENDIDO;
                veiculo.UpdatedAt = agora;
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
            catch (Exception ex) when (EhConflitoDeGravacao(ex))
            {
                _logService.Write(ex, ConstantsMessage.ErroEfetivarVenda, GetType().ToString());
                throw new BusinessException(ConstantsMessage.ErroVendaAlteradaAoMesmoTempo);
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
                Venda? venda = await ConsultaVendaParaDetalhe(idVenda)
                    .FirstOrDefaultAsync();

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
                IQueryable<PropostaCompra> abertas = ConsultaPropostasEmAberto();

                int propostasEmAberto = await abertas.CountAsync();
                decimal valorEmAberto = await abertas.SumAsync(x => (decimal?)x.ValorVenda) ?? 0m;
                int emTransferencia = await ConsultaVendasParaResumo()
                    .CountAsync(x => x.StatusDocumentacao == StatusDocumentacaoVenda.EM_TRANSFERENCIA && x.DisabledAt == null);
                int vendasNoMes = await ConsultaVendasParaResumo()
                    .CountAsync(x => x.DataVenda >= inicioDoMes && x.DisabledAt == null);
                int quantidadeTodas = await ConsultaNegociacoes(null).CountAsync();
                int quantidadePropostaEnviada = await ConsultaNegociacoes(EtapaNegociacaoVenda.PROPOSTA_ENVIADA).CountAsync();
                int quantidadeDocumentacaoPendente = await ConsultaNegociacoes(EtapaNegociacaoVenda.DOCUMENTACAO_PENDENTE).CountAsync();
                int quantidadeEmTransferencia = await ConsultaNegociacoes(EtapaNegociacaoVenda.EM_TRANSFERENCIA).CountAsync();
                int quantidadeConcluida = await ConsultaNegociacoes(EtapaNegociacaoVenda.CONCLUIDA).CountAsync();
                int veiculosAVenda = await ConsultaVeiculosAVenda().CountAsync();

                return new ResumoNegociacoesRegistro(propostasEmAberto, valorEmAberto, emTransferencia, vendasNoMes, quantidadeTodas, quantidadePropostaEnviada, quantidadeDocumentacaoPendente, quantidadeEmTransferencia, quantidadeConcluida, veiculosAVenda);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        public async Task<List<Veiculo>> FindVeiculosComCapaAsync(IReadOnlyCollection<int> idsVeiculos)
        {
            try
            {
                List<Veiculo> veiculos = await ConsultaVeiculosComCapa(idsVeiculos).ToListAsync();

                return veiculos;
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
            try
            {
                // As duas fontes recebem o helper FORA da subconsulta correlacionada: dentro da lambda do "from venda in" o EF
                // nao traduz o metodo do helper. Desligado, as duas fontes saem iguais as de antes (mesmo SQL).
                IQueryable<PropostaCompra> propostas = _db.PropostasCompra
                    .AsNoTracking()
                    .ComVisaoDaPlataforma(_db, x => x.Veiculo.Empresa, _logService);

                IQueryable<Venda> vendas = _db.Vendas
                    .ComVisaoDaPlataforma(_db, x => x.Veiculo.Empresa, _logService);

                IQueryable<ParNegociacao> consulta =
                    from proposta in propostas
                    where proposta.DisabledAt == null
                        && (proposta.Status == StatusPropostaCompra.ENVIADA || proposta.Status == StatusPropostaCompra.ACEITA)
                    from venda in vendas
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
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>Projeção da linha de negociação, com o veículo, o cliente e o vendedor.</summary>
        public IQueryable<NegociacaoVendaRegistro> Projetar(IQueryable<ParNegociacao> consulta)
        {
            try
            {
                if (_db.VisaoPlataformaAtiva)
                {
                    IQueryable<NegociacaoVendaRegistro> projecaoDaVisao = consulta.Select(x => new NegociacaoVendaRegistro(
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
                        x.Venda != null ? x.Venda.DataVenda : (DateOnly?)null,
                        x.Proposta.Veiculo.IdEmpresa,
                        x.Proposta.Veiculo.Empresa.NomeFantasia));

                    return projecaoDaVisao;
                }

                IQueryable<NegociacaoVendaRegistro> projecao = consulta.Select(x => new NegociacaoVendaRegistro(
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

                return projecao;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada: trava (FOR UPDATE) do veiculo pelo id e pela locadora do contexto, com o filtro "Empresa" ligado. E a
        /// mesma consulta da troca de status, para as duas gravacoes disputarem a mesma linha do veiculo.
        /// </summary>
        public IQueryable<Veiculo> ConsultaTravaVeiculo(int idVeiculo)
        {
            try
            {
                IQueryable<Veiculo> consulta = _db.Veiculos
                    .FromSqlRaw(VeiculoRepository.SqlTravaStatusVeiculo, idVeiculo, _db.IdEmpresaContexto);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEfetivarVenda, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada: trava da linha da locadora (FOR NO KEY UPDATE) pelo id do contexto. Nao usa filtro "Empresa": a tabela
        /// da locadora nao tem filtro global, e o id vem do contexto, nunca do pedido.
        /// </summary>
        public IQueryable<Empresa> ConsultaTravaEmpresa(int idEmpresa)
        {
            try
            {
                IQueryable<Empresa> consulta = _db.Empresas
                    .FromSqlRaw(SqlTravaEmpresaVenda, idEmpresa);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEfetivarVenda, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada: veiculos da locadora (filtro "Empresa" ligado), nao desativados, com os ids pedidos e a capa (primeira
        /// foto ativa, por Include da colecao de fotos). Publica para o teste de SQL por ToQueryString.
        /// </summary>
        public IQueryable<Veiculo> ConsultaVeiculosComCapa(IReadOnlyCollection<int> ids)
        {
            try
            {
                IQueryable<Veiculo> consulta = _db.Veiculos
                    .AsNoTracking()
                    .Where(x => x.DisabledAt == null && ids.Contains(x.IdVeiculo))
                    .ComVisaoDaPlataforma(_db, x => x.Empresa, _logService)
                    .Include(x => x.Fotos.Where(foto => foto.DisabledAt == null).OrderBy(foto => foto.Ordem).ThenBy(foto => foto.IdVeiculoFoto).Take(ConstantsValues.QuantidadeFotoCapaPorVeiculo));

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada do resumo "veiculos a venda": veiculos ativos da locadora do contexto (filtro "Empresa" ligado) com
        /// status DISPONIVEL e valor de venda, sem rastreamento. Mesma regra de status e valor de venda do catalogo publico
        /// (VeiculoRepository.ConsultaCatalogo, RF-26); o catalogo ainda restringe a locadoras ativas, e esta consulta, a propria
        /// locadora. Se uma mudar, a outra tem de mudar junto.
        /// </summary>
        public IQueryable<Veiculo> ConsultaVeiculosAVenda()
        {
            try
            {
                IQueryable<Veiculo> consulta = _db.Veiculos
                    .AsNoTracking()
                    .Where(x => x.DisabledAt == null && x.Status == StatusVeiculo.DISPONIVEL && x.ValorVenda != null)
                    .ComVisaoDaPlataforma(_db, x => x.Empresa, _logService);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada do resumo: propostas enviadas e ativas da locadora do contexto (ou de todas, na visão da plataforma).
        /// Mesma base de FindNegociacoesAsync para a etapa de proposta enviada.
        /// </summary>
        public IQueryable<PropostaCompra> ConsultaPropostasEmAberto()
        {
            try
            {
                IQueryable<PropostaCompra> consulta = _db.PropostasCompra
                    .AsNoTracking()
                    .Where(x => x.Status == StatusPropostaCompra.ENVIADA && x.DisabledAt == null)
                    .ComVisaoDaPlataforma(_db, x => x.Veiculo.Empresa, _logService);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada dos cartões de venda (em transferência e vendas no mês): vendas sem rastreamento, da locadora do
        /// contexto (ou de todas, na visão da plataforma). Os predicados de data e de estágio ficam em quem chama.
        /// </summary>
        public IQueryable<Venda> ConsultaVendasParaResumo()
        {
            try
            {
                IQueryable<Venda> consulta = _db.Vendas
                    .AsNoTracking()
                    .ComVisaoDaPlataforma(_db, x => x.Veiculo.Empresa, _logService);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta do detalhe da venda ativa pelo id, com veiculo, cliente e funcionario. Na visao da plataforma, acha a venda de
        /// qualquer locadora ativa (menos a operadora) e inclui a locadora do veiculo; fora dela, a consulta e a de sempre.
        /// </summary>
        public IQueryable<Venda> ConsultaVendaParaDetalhe(int idVenda)
        {
            try
            {
                IQueryable<Venda> consulta = _db.Vendas
                    .AsNoTracking()
                    .Where(x => x.IdVenda == idVenda && x.DisabledAt == null)
                    .ComVisaoDaPlataforma(_db, x => x.Veiculo.Empresa, _logService)
                    .Include(x => x.Veiculo)
                    .Include(x => x.Cliente)
                    .Include(x => x.Funcionario);

                if (_db.VisaoPlataformaAtiva)
                {
                    consulta = consulta.Include(x => x.Veiculo).ThenInclude(x => x.Empresa);
                }

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarVenda, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Consulta nomeada: vendas ativas com a nota fiscal pedida (filtro "Empresa" ligado: so as vendas da locadora do contexto).
        /// A efetivacao confere a repeticao da nota com ela, depois da trava da locadora. A comparacao e em maiusculas (Z6, 30/11/2026),
        /// para pegar tambem a nota gravada antes da normalizacao, em minusculas.
        /// </summary>
        public IQueryable<Venda> ConsultaVendasComNotaFiscal(string numeroNotaFiscal)
        {
            try
            {
                string notaEmMaiusculas = numeroNotaFiscal.ToUpperInvariant();
                IQueryable<Venda> consulta = _db.Vendas
                    .Where(x => x.NumeroNotaFiscal != null
                        && x.NumeroNotaFiscal.ToUpper() == notaEmMaiusculas
                        && x.DisabledAt == null);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEfetivarVenda, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Recusa do PostgreSQL por gravação concorrente (40001, falha de serialização, ou 40P01, deadlock) e a espera da trava
        /// esgotada (55P03, Z5 de 30/11/2026). Sem estratégia de repetição configurada, o provedor embrulha a falha em
        /// InvalidOperationException, DbUpdateException ou outra camada: o método desce a cadeia inteira de InnerException (até o
        /// limite) e decide pelo primeiro PostgresException que achar.
        /// </summary>
        internal static bool EhConflitoDeGravacao(Exception ex)
        {
            Exception? atual = ex;
            int niveis = 0;

            while (atual != null && niveis < LimiteDeNiveisDaCadeia)
            {
                if (atual is PostgresException postgres)
                {
                    return postgres.SqlState == PostgresErrorCodes.SerializationFailure
                        || postgres.SqlState == PostgresErrorCodes.DeadlockDetected
                        || postgres.SqlState == PostgresErrorCodes.LockNotAvailable;
                }

                atual = atual.InnerException;
                niveis++;
            }

            return false;
        }
    }

    /// <summary>Par proposta e venda da consulta de negociações (a venda é nula enquanto a proposta não foi aceita).</summary>
    public class ParNegociacao
    {
        public PropostaCompra Proposta { get; set; } = null!;

        public Venda? Venda { get; set; }
    }
}
