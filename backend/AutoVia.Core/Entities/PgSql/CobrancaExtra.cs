using AutoVia.Communication.Enums;
using System.ComponentModel.DataAnnotations.Schema;

namespace AutoVia.Core.Entities.PgSql
{
    /// <summary>Tabela cobranca_extra: valores apurados na devolucao (km excedente, atraso, avaria...).</summary>
    public class CobrancaExtra : BaseEntities
    {
        [Column("id_cobranca")]
        public int IdCobranca { get; set; }

        [Column("id_locacao")]
        public int IdLocacao { get; set; }

        [Column("tipo")]
        public TipoCobrancaExtra Tipo { get; set; }

        [Column("descricao")]
        public string? Descricao { get; set; }

        /// <summary>NUMERIC(10,2), nunca negativo (ck_cobranca_valor).</summary>
        [Column("valor")]
        public decimal Valor { get; set; }

        /// <summary>DEFAULT CURRENT_DATE.</summary>
        [Column("data_lancamento")]
        public DateOnly DataLancamento { get; set; }

        [Column("id_apuracao")]
        public int? IdApuracao { get; set; }

        [Column("identificador_provedor")]
        public string? IdentificadorProvedor { get; set; }

        [Column("provedor_multa")]
        public string? ProvedorMulta { get; set; }

        [Column("ambiente_multa")]
        public string? AmbienteMulta { get; set; }

        [Column("data_hora_infracao")]
        public DateTime? DataHoraInfracao { get; set; }

        [Column("codigo_infracao")]
        public string? CodigoInfracao { get; set; }

        public virtual ApuracaoCobrancaExtra? Apuracao { get; set; }

        // --- Navegacao ---
        public virtual Locacao Locacao { get; set; } = null!;
    }
}
