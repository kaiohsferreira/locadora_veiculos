using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace AutoVia.Communication.ViewObjects.PainelOperacional
{
    /// <summary>Resumo dos movimentos de retirada e devolucao do dia local atual.</summary>
    public class ReturnPainelDiarioVO
    {
        public DateOnly Data { get; set; }

        /// <summary>Dia no formato dd/MM/yyyy (StaticMethods.FormateDateToPTBR), preenchido pelo servico.</summary>
        public string DataStr { get; set; } = string.Empty;

        public List<ItemPainelOperacionalVO> Retiradas { get; set; } = new List<ItemPainelOperacionalVO>();
        public List<ItemPainelOperacionalVO> Devolucoes { get; set; } = new List<ItemPainelOperacionalVO>();

        /// <summary>Taxa de ocupacao da frota (locados sobre os em operacao), em percentual com uma casa. Zero sem veiculo em operacao.</summary>
        public decimal TaxaOcupacaoPercentual { get; set; }

        /// <summary>Veiculos da locadora com status LOCADO (nao desativados).</summary>
        public int VeiculosLocados { get; set; }

        /// <summary>Veiculos em operacao (todos os status menos VENDIDO e BAIXADO): denominador da taxa.</summary>
        public int TotalVeiculos { get; set; }

        /// <summary>Locacoes finalizadas com devolucao efetiva no dia de hoje (o que aconteceu hoje).</summary>
        public int DevolucoesConcluidasHoje { get; set; }

        /// <summary>Locacoes em aberto com retirada hoje e sem vistoria ENTRADA ativa.</summary>
        public int VistoriasPendentes { get; set; }

        /// <summary>Verdadeiro quando alguma lista passou do teto de itens. So na visao da equipe; fora dela o campo some do JSON.</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public bool? ListasCortadas { get; set; }

        /// <summary>Total de itens de retirada do dia antes do corte (reservas e locacoes). So na visao da equipe; fora dela some do JSON.</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public int? RetiradasTotal { get; set; }

        /// <summary>Total de itens de devolucao do dia com origem LOCACAO, antes do corte. So na visao da equipe; fora dela some do JSON.</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public int? DevolucoesTotal { get; set; }
    }
}
