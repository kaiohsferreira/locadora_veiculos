using System;
using System.Text.Json.Serialization;

namespace AutoVia.Communication.ViewObjects.Seguros
{
    /// <summary>
    /// Saída do sinistro (P9-BE-02 e P9-BE-03): dados da ocorrência, apólice e locação vinculadas, status e protocolo da
    /// seguradora, com os textos já formatados. Preenchido pelo SinistroProfile.
    /// </summary>
    public class ReturnSinistroVO
    {
        public int IdSinistro { get; set; }

        public int IdVeiculo { get; set; }

        public string PlacaVeiculo { get; set; } = string.Empty;

        /// <summary>Marca e modelo do veículo (detalhe do sinistro, tela 07).</summary>
        public string MarcaVeiculo { get; set; } = string.Empty;

        public string ModeloVeiculo { get; set; } = string.Empty;

        /// <summary>Cliente da locação vinculada; nulo sem locação ou quando a consulta não trouxe a locação.</summary>
        public string? NomeClienteLocacao { get; set; }

        public int? IdSeguro { get; set; }

        /// <summary>Número da apólice vinculada; nulo sem apólice.</summary>
        public string? NumeroApolice { get; set; }

        /// <summary>Seguradora da apólice vinculada; nula sem apólice.</summary>
        public string? Seguradora { get; set; }

        public int? IdLocacao { get; set; }

        /// <summary>"yyyy-MM-dd".</summary>
        public DateOnly DataOcorrencia { get; set; }

        /// <summary>"dd/MM/yyyy".</summary>
        public string DataOcorrenciaStr { get; set; } = string.Empty;

        /// <summary>COLISAO, ROUBO, FURTO, INCENDIO, FENOMENO_NATURAL ou TERCEIROS.</summary>
        public string Tipo { get; set; } = string.Empty;

        public string? Descricao { get; set; }

        public decimal? ValorPrejuizo { get; set; }

        /// <summary>Prejuízo em reais; vazio quando não informado.</summary>
        public string ValorPrejuizoStr { get; set; } = string.Empty;

        /// <summary>ABERTO, EM_ANALISE, APROVADO, NEGADO ou ENCERRADO.</summary>
        public string Status { get; set; } = string.Empty;

        /// <summary>Protocolo da seguradora; nulo sem apólice ou enquanto a seguradora não respondeu.</summary>
        public string? ProtocoloSeguradora { get; set; }

        /// <summary>Data e hora da abertura (CreatedAt).</summary>
        public DateTime DataAbertura { get; set; }

        /// <summary>"dd/MM/yyyy HH:mm".</summary>
        public string DataAberturaStr { get; set; } = string.Empty;

        /// <summary>
        /// Aviso para a tela quando o sinistro foi gravado mas a seguradora não devolveu o protocolo (a próxima
        /// sincronização pede de novo). Nulo nas demais respostas.
        /// </summary>
        public string? AvisoSeguradora { get; set; }

        /// <summary>Locadora do veículo; sai no JSON só na consulta da equipe da plataforma.</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public int? IdLocadora { get; set; }

        /// <summary>Nome da locadora do veículo; sai no JSON só na consulta da equipe da plataforma.</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? NomeLocadora { get; set; }
    }
}
