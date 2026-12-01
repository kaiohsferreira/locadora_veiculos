using System;

namespace AutoVia.Communication.ViewObjects.CustoResultadoFrota
{
    /// <summary>
    /// Resposta de GET /api/painel/custo-resultado-frota (tela 10, lote 4 de 30/11/2026). Os campos de valor em reais (faturamento,
    /// variacao, composicao, ticket e percentual de custo) vem nulos, e os *Str vazios, quando o cargo nao ve valores. Os campos
    /// de custo, frota, ordens e tempo medio saem para todos os cargos da rota. Os *Str ja vem formatados.
    /// </summary>
    public class ReturnCustoResultadoFrotaVO
    {
        /// <summary>Inicio do periodo usado (informado ou padrao), AAAA-MM-DD.</summary>
        public DateOnly De { get; set; }

        /// <summary>Fim do periodo usado, inclusive, AAAA-MM-DD.</summary>
        public DateOnly Ate { get; set; }

        /// <summary>Inicio do periodo em dd/MM/yyyy.</summary>
        public string DeStr { get; set; } = string.Empty;

        /// <summary>Fim do periodo em dd/MM/yyyy.</summary>
        public string AteStr { get; set; } = string.Empty;

        /// <summary>Dias do periodo, inclusive nos dois lados.</summary>
        public int DiasPeriodo { get; set; }

        /// <summary>Inicio do periodo anterior de mesma duracao, AAAA-MM-DD.</summary>
        public DateOnly DeAnterior { get; set; }

        /// <summary>Fim do periodo anterior, inclusive, AAAA-MM-DD.</summary>
        public DateOnly AteAnterior { get; set; }

        /// <summary>Inicio do periodo anterior em dd/MM/yyyy.</summary>
        public string DeAnteriorStr { get; set; } = string.Empty;

        /// <summary>Fim do periodo anterior em dd/MM/yyyy.</summary>
        public string AteAnteriorStr { get; set; } = string.Empty;

        /// <summary>Verdadeiro quando o cargo do funcionario pode ver valores em reais (ADMINISTRADOR ou FINANCEIRO).</summary>
        public bool ValoresVisiveis { get; set; }

        /// <summary>Recebido no periodo (locacoes mais seminovos); nulo sem permissao de valores.</summary>
        public decimal? Faturamento { get; set; }

        /// <summary>Faturamento formatado em reais; vazio quando nulo.</summary>
        public string FaturamentoStr { get; set; } = string.Empty;

        /// <summary>Recebido do periodo anterior; nulo sem permissao de valores.</summary>
        public decimal? FaturamentoAnterior { get; set; }

        /// <summary>Faturamento do periodo anterior formatado em reais; vazio quando nulo.</summary>
        public string FaturamentoAnteriorStr { get; set; } = string.Empty;

        /// <summary>Variacao do faturamento contra o periodo anterior, em percentual com uma casa; nula sem valores ou com anterior zero.</summary>
        public decimal? VariacaoFaturamentoPercentual { get; set; }

        /// <summary>Parte do faturamento das locacoes (DIARIA e COBRANCA_EXTRA); nula sem valores.</summary>
        public decimal? FaturamentoLocacoes { get; set; }

        /// <summary>Faturamento das locacoes formatado em reais; vazio quando nulo.</summary>
        public string FaturamentoLocacoesStr { get; set; } = string.Empty;

        /// <summary>Parte do faturamento dos seminovos (vendas); nula sem valores.</summary>
        public decimal? FaturamentoSeminovos { get; set; }

        /// <summary>Faturamento dos seminovos formatado em reais; vazio quando nulo.</summary>
        public string FaturamentoSeminovosStr { get; set; } = string.Empty;

        /// <summary>Percentual das locacoes sobre o faturamento, com uma casa; nulo sem valores ou com faturamento zero.</summary>
        public decimal? PercentualLocacoes { get; set; }

        /// <summary>Percentual dos seminovos: cem menos o das locacoes; nulo nos mesmos casos.</summary>
        public decimal? PercentualSeminovos { get; set; }

        /// <summary>Ticket medio por locacao faturada (faturamento das locacoes dividido pelas locacoes distintas); nulo sem valores ou sem locacao recebida.</summary>
        public decimal? TicketMedioLocacao { get; set; }

        /// <summary>Ticket medio por locacao formatado em reais; vazio quando nulo.</summary>
        public string TicketMedioLocacaoStr { get; set; } = string.Empty;

        /// <summary>Locacoes distintas com pagamento recebido no periodo (o divisor do ticket); nulo sem valores.</summary>
        public int? QuantidadeLocacoesFaturadas { get; set; }

        /// <summary>Duracao media das locacoes faturadas no periodo, em diarias contratadas, com uma casa; nula sem valores ou sem locacao faturada.</summary>
        public decimal? DuracaoMediaDiarias { get; set; }

        /// <summary>Duracao media em diarias com uma casa e virgula (ex.: 4,2), sem a palavra diarias; vazio quando nula.</summary>
        public string DuracaoMediaDiariasStr { get; set; } = string.Empty;

        /// <summary>Custo total de manutencao do periodo: preventiva mais corretiva (ordens encerradas com saida no periodo).</summary>
        public decimal CustoTotal { get; set; }

        /// <summary>Custo total formatado em reais.</summary>
        public string CustoTotalStr { get; set; } = string.Empty;

        /// <summary>Custo das ordens preventivas encerradas no periodo.</summary>
        public decimal CustoPreventiva { get; set; }

        /// <summary>Custo preventivo formatado em reais.</summary>
        public string CustoPreventivaStr { get; set; } = string.Empty;

        /// <summary>Custo das ordens corretivas encerradas no periodo.</summary>
        public decimal CustoCorretiva { get; set; }

        /// <summary>Custo corretivo formatado em reais.</summary>
        public string CustoCorretivaStr { get; set; } = string.Empty;

        /// <summary>Ordens encerradas com saida no periodo (inclui as de custo nulo).</summary>
        public int QuantidadeOrdensEncerradas { get; set; }

        /// <summary>Custo total sobre o faturamento, em percentual com uma casa; nulo sem valores ou com faturamento zero.</summary>
        public decimal? PercentualCustoSobreFaturamento { get; set; }

        /// <summary>Veiculos da locadora com status MANUTENCAO (veiculos parados).</summary>
        public int VeiculosEmManutencao { get; set; }

        /// <summary>Veiculos da locadora em operacao (todos os status, menos VENDIDO e BAIXADO).</summary>
        public int TotalVeiculosEmOperacao { get; set; }

        /// <summary>Veiculos parados sobre os em operacao, em percentual com uma casa; zero quando o total e zero.</summary>
        public decimal PercentualFrotaEmManutencao { get; set; }

        /// <summary>Ordens abertas da locadora (sem data de saida), sem depender do periodo.</summary>
        public int OrdensAbertas { get; set; }

        /// <summary>Ordens abertas de tipo PREVENTIVA.</summary>
        public int OrdensAbertasPreventivas { get; set; }

        /// <summary>Ordens abertas de tipo CORRETIVA.</summary>
        public int OrdensAbertasCorretivas { get; set; }

        /// <summary>Tempo medio na oficina, em dias corridos, das ordens encerradas no periodo; nulo sem nenhuma ordem encerrada.</summary>
        public decimal? TempoMedioOficinaDias { get; set; }

        /// <summary>Tempo medio na oficina com uma casa e virgula (ex.: 3,4), sem a palavra dias; vazio quando nulo.</summary>
        public string TempoMedioOficinaStr { get; set; } = string.Empty;
    }
}
