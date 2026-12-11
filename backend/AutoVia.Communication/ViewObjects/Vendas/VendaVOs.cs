using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Communication.ViewObjects.Utils;
using System;
using System.Text.Json.Serialization;

namespace AutoVia.Communication.ViewObjects.Vendas
{
    /// <summary>Efetivação da venda a partir de uma proposta enviada (POST /api/vendas, P6-BE-03, RF-28).</summary>
    public class VendaVO
    {
        /// <summary>Proposta de compra enviada pelo cliente; a venda usa o cliente, o veículo e o valor dela.</summary>
        public int IdPropostaCompra { get; set; }

        /// <summary>A_VISTA, FINANCIAMENTO ou CONSORCIO; nulo quando não informada (400).</summary>
        public FormaPagamentoVenda? FormaPagamento { get; set; }

        /// <summary>Número da nota fiscal; opcional, até 20 caracteres e única entre as vendas ativas da mesma locadora.</summary>
        public string? NumeroNotaFiscal { get; set; }
    }

    /// <summary>Mudança do estágio da documentação de transferência (PATCH /api/vendas/{id}/documentacao, P6-BE-04).</summary>
    public class DocumentacaoVendaVO
    {
        /// <summary>Novo estágio; nulo quando não informado (400).</summary>
        public StatusDocumentacaoVenda? StatusDocumentacao { get; set; }
    }

    /// <summary>Filtros da listagem de negociações (GET /api/vendas/negociacoes): paginação e etapa opcional.</summary>
    public class FiltroNegociacaoVO : FiltroPaginacaoVO, IFiltroPorLocadora
    {
        public EtapaNegociacaoVenda? Etapa { get; set; }

        /// <summary>Locadora escolhida na visão da plataforma (equipe AutoVia). Ausente = todas; quem não é da equipe recebe 403.</summary>
        public int? IdLocadora { get; set; }
    }

    /// <summary>Venda efetivada (retorno do POST, do GET e do PATCH de /api/vendas).</summary>
    public class ReturnVendaVO
    {
        public int IdVenda { get; set; }

        public int IdVeiculo { get; set; }

        public string PlacaVeiculo { get; set; } = string.Empty;

        public string Marca { get; set; } = string.Empty;

        public string Modelo { get; set; } = string.Empty;

        public int IdCliente { get; set; }

        public string NomeCliente { get; set; } = string.Empty;

        /// <summary>Nome do funcionário que efetivou a venda.</summary>
        public string NomeVendedor { get; set; } = string.Empty;

        public DateOnly DataVenda { get; set; }

        /// <summary>"dd/MM/yyyy".</summary>
        public string DataVendaStr { get; set; } = string.Empty;

        public decimal ValorVenda { get; set; }

        public string ValorVendaStr { get; set; } = string.Empty;

        /// <summary>A_VISTA, FINANCIAMENTO ou CONSORCIO.</summary>
        public string FormaPagamento { get; set; } = string.Empty;

        public string? NumeroNotaFiscal { get; set; }

        /// <summary>PENDENTE, EM_TRANSFERENCIA ou CONCLUIDA.</summary>
        public string StatusDocumentacao { get; set; } = string.Empty;

        /// <summary>Locadora do veiculo; so no modo consulta da equipe da plataforma (fora dele, nao sai).</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public int? IdLocadora { get; set; }

        /// <summary>Nome fantasia da locadora do veiculo; so no modo consulta da equipe da plataforma (fora dele, nao sai).</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? NomeLocadora { get; set; }
    }

    /// <summary>
    /// Uma linha da gestão de vendas e negociações (P6-BE-04): a proposta com o veículo e o cliente e, depois da venda, os
    /// dados dela. A etapa sai da proposta (PROPOSTA_ENVIADA) ou do estágio da documentação.
    /// </summary>
    public class ReturnNegociacaoVO : IComFotoCapa
    {
        public int IdPropostaCompra { get; set; }

        /// <summary>Etapa: PROPOSTA_ENVIADA, DOCUMENTACAO_PENDENTE, EM_TRANSFERENCIA ou CONCLUIDA.</summary>
        public string Etapa { get; set; } = string.Empty;

        public DateTime DataProposta { get; set; }

        public string DataPropostaStr { get; set; } = string.Empty;

        public int IdVeiculo { get; set; }

        public string PlacaVeiculo { get; set; } = string.Empty;

        public string Marca { get; set; } = string.Empty;

        public string Modelo { get; set; } = string.Empty;

        public int AnoFabricacao { get; set; }

        public int AnoModelo { get; set; }

        public string? Cor { get; set; }

        public string NomeCliente { get; set; } = string.Empty;

        /// <summary>CPF mascarado ("123.***.***-09").</summary>
        public string CpfClienteMascarado { get; set; } = string.Empty;

        public decimal ValorVenda { get; set; }

        public string ValorVendaStr { get; set; } = string.Empty;

        public decimal ValorEntrada { get; set; }

        public string ValorEntradaStr { get; set; } = string.Empty;

        public int NumeroParcelas { get; set; }

        public string ValorParcelaStr { get; set; } = string.Empty;

        /// <summary>Venda efetivada; nulo enquanto é só proposta.</summary>
        public int? IdVenda { get; set; }

        public string? NomeVendedor { get; set; }

        /// <summary>A_VISTA, FINANCIAMENTO ou CONSORCIO; nulo enquanto é só proposta.</summary>
        public string? FormaPagamento { get; set; }

        public string? NumeroNotaFiscal { get; set; }

        /// <summary>PENDENTE, EM_TRANSFERENCIA ou CONCLUIDA; nulo enquanto é só proposta.</summary>
        public string? StatusDocumentacao { get; set; }

        public string? DataVendaStr { get; set; }

        /// <summary>Foto de capa do veiculo, preenchida pelo IFotoCapaVeiculoService; nula sem foto, com falha do armazenamento ou com veiculo desativado.</summary>
        public FotoCapaVeiculoVO? FotoCapa { get; set; }

        /// <summary>Mensagem para o usuario quando a capa de um item com foto cadastrada nao pode ser montada agora; nula nos demais.</summary>
        public string? ErroFotoCapa { get; set; }

        /// <summary>Locadora do veiculo; so no modo consulta da equipe da plataforma (fora dele, nao sai).</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public int? IdLocadora { get; set; }

        /// <summary>Nome fantasia da locadora do veiculo; so no modo consulta da equipe da plataforma (fora dele, nao sai).</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? NomeLocadora { get; set; }
    }

    /// <summary>Totais dos cartões da gestão de vendas (GET /api/vendas/negociacoes/resumo).</summary>
    public class ReturnResumoNegociacoesVO
    {
        public int PropostasEmAberto { get; set; }

        public decimal ValorPropostasEmAberto { get; set; }

        public string ValorPropostasEmAbertoStr { get; set; } = string.Empty;

        public int EmTransferencia { get; set; }

        public int VendasNoMes { get; set; }

        /// <summary>Veículos ativos da locadora disponíveis para venda (DISPONIVEL com valor de venda); o estoque comercial da tela 17 (v2).</summary>
        public int VeiculosAVenda { get; set; }

        /// <summary>Total da lista de negociações sem filtro de etapa (aba Todas).</summary>
        public int QuantidadeTodas { get; set; }

        /// <summary>Total da lista de negociações na etapa Proposta enviada.</summary>
        public int QuantidadePropostaEnviada { get; set; }

        /// <summary>Total da lista de negociações na etapa Documentação pendente.</summary>
        public int QuantidadeDocumentacaoPendente { get; set; }

        /// <summary>Total da lista de negociações na etapa Em transferência.</summary>
        public int QuantidadeEmTransferencia { get; set; }

        /// <summary>Total da lista de negociações na etapa Concluída.</summary>
        public int QuantidadeConcluida { get; set; }
    }
}
