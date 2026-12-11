using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Uma linha da listagem de negociações: dados da proposta, do veículo, do cliente e, depois da venda, dela. A locadora
    /// (id e nome fantasia) só vem preenchida na visão da plataforma; fora dela, nula.
    /// </summary>
    public sealed record NegociacaoVendaRegistro(
        int IdPropostaCompra,
        DateTime DataProposta,
        int IdVeiculo,
        string Placa,
        string Marca,
        string Modelo,
        int AnoFabricacao,
        int AnoModelo,
        string? Cor,
        string NomeCliente,
        string CpfCliente,
        decimal ValorVenda,
        decimal ValorEntrada,
        int NumeroParcelas,
        decimal ValorParcela,
        int? IdVenda,
        string? NomeVendedor,
        FormaPagamentoVenda? FormaPagamento,
        string? NumeroNotaFiscal,
        StatusDocumentacaoVenda? StatusDocumentacao,
        DateOnly? DataVenda,
        int? IdLocadora = null,
        string? NomeLocadora = null);

    /// <summary>Totais dos cartões da gestão de vendas, inclusive os veículos à venda (estoque comercial da locadora do contexto).</summary>
    public sealed record ResumoNegociacoesRegistro(int PropostasEmAberto, decimal ValorPropostasEmAberto, int EmTransferencia, int VendasNoMes, int QuantidadeTodas, int QuantidadePropostaEnviada, int QuantidadeDocumentacaoPendente, int QuantidadeEmTransferencia, int QuantidadeConcluida, int VeiculosAVenda);

    /// <summary>Dados para a efetivação, todos gravados na mesma transação.</summary>
    public sealed record EfetivacaoVendaPedido(int IdPropostaCompra, FormaPagamentoVenda FormaPagamento, string? NumeroNotaFiscal, int IdFuncionario, DateOnly DataVenda);

    /// <summary>
    /// Acesso a dados da venda (P6-BE-03 e P6-BE-04). Todas as consultas passam pelo filtro "Empresa" (venda e proposta pelo
    /// veículo): a locadora só vê as próprias negociações. Na visão da plataforma (equipe AutoVia), as leituras veem as locadoras.
    /// </summary>
    public interface IVendaRepository
    {
        /// <summary>
        /// Efetiva a venda numa transação ReadCommitted: trava o veículo (e, com nota fiscal, a locadora) antes de conferir;
        /// depois lê a proposta, a locação em andamento, a venda do veículo e a nota fiscal, pergunta a RegrasVenda e grava a
        /// venda (PENDENTE), o veículo VENDIDO, a proposta ACEITA e as outras propostas enviadas do veículo RECUSADA. NotFoundException
        /// se a proposta ou o veículo não existirem na locadora; BusinessException com o motivo da recusa ou quando a gravação
        /// concorrente é recusada pelo banco.
        /// </summary>
        Task<Venda> EfetivarAsync(EfetivacaoVendaPedido pedido);

        /// <summary>Venda ativa pelo id, com veículo, cliente e funcionário, sem rastreamento; null se não existir.</summary>
        Task<Venda?> FindByIdAsync(int idVenda);

        /// <summary>
        /// Muda o estágio da documentação, conferindo que ele ainda está em esperado. False se a venda não existir ou se o
        /// estágio já mudou.
        /// </summary>
        Task<bool> UpdateDocumentacaoAsync(int idVenda, StatusDocumentacaoVenda esperado, StatusDocumentacaoVenda novo);

        /// <summary>Página de negociações (propostas enviadas e aceitas), da mais recente para a mais antiga, com a etapa pedida.</summary>
        Task<List<NegociacaoVendaRegistro>> FindNegociacoesAsync(EtapaNegociacaoVenda? etapa, int deslocamento, int quantidade);

        /// <summary>Total para o mesmo filtro de FindNegociacoesAsync.</summary>
        Task<int> CountNegociacoesAsync(EtapaNegociacaoVenda? etapa);

        /// <summary>Totais dos cartões; "vendas no mês" conta as vendas de inicioDoMes até hoje; "veículos à venda" conta os veículos DISPONIVEL com valor da locadora.</summary>
        Task<ResumoNegociacoesRegistro> ResumoAsync(DateOnly inicioDoMes);

        /// <summary>Veículos ativos da locadora com os ids pedidos, com a primeira foto ativa, para a capa da listagem.</summary>
        Task<List<Veiculo>> FindVeiculosComCapaAsync(IReadOnlyCollection<int> idsVeiculos);
    }
}
