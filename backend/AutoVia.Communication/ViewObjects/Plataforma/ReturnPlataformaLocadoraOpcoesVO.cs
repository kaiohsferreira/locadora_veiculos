using System.Collections.Generic;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Lista leve de opcoes de locadora para o filtro das telas de alugueis e vendas: os itens (ate o teto), se houve corte
    /// (truncado) e o teto usado (limite, 200).
    /// </summary>
    public class ReturnPlataformaLocadoraOpcoesVO
    {
        /// <summary>Opcoes de locadora, por nome fantasia e id, ate o teto.</summary>
        public List<ReturnPlataformaLocadoraOpcaoVO> Itens { get; set; } = new List<ReturnPlataformaLocadoraOpcaoVO>();

        /// <summary>Verdadeiro quando ha mais locadoras que o teto: a resposta traz so as primeiras.</summary>
        public bool Truncado { get; set; }

        /// <summary>Teto de locadoras da resposta.</summary>
        public int Limite { get; set; }
    }
}
