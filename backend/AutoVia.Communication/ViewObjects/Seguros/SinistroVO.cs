using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Communication.ViewObjects.Seguros
{
    /// <summary>
    /// Entrada da abertura de sinistro (POST /api/sinistros, P9-BE-02, RF-42). A locadora vem do contexto do funcionário;
    /// a apólice e a locação são opcionais e só entram quando cobrem a data da ocorrência.
    /// </summary>
    public class SinistroVO
    {
        /// <summary>Veículo do sinistro (da locadora do contexto).</summary>
        public int IdVeiculo { get; set; }

        /// <summary>Apólice do veículo vigente na data da ocorrência; opcional.</summary>
        public int? IdSeguro { get; set; }

        /// <summary>Locação do veículo em curso na data da ocorrência; opcional.</summary>
        public int? IdLocacao { get; set; }

        /// <summary>Data da ocorrência ("yyyy-MM-dd"); não pode ser futura.</summary>
        public DateOnly DataOcorrencia { get; set; }

        /// <summary>Tipo: COLISAO, ROUBO, FURTO, INCENDIO, FENOMENO_NATURAL ou TERCEIROS. Nulo quando não informado (400).</summary>
        public TipoSinistro? Tipo { get; set; }

        /// <summary>Descrição da ocorrência; opcional, até 1000 caracteres.</summary>
        public string? Descricao { get; set; }

        /// <summary>Valor estimado do prejuízo; opcional, maior que zero.</summary>
        public decimal? ValorPrejuizo { get; set; }
    }
}
