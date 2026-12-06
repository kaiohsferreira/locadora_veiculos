using System.Text.Json.Serialization;

namespace AutoVia.Communication.ViewObjects.PainelOperacional
{
    /// <summary>Movimento do painel operacional associado a uma reserva ou locacao.</summary>
    public class ItemPainelOperacionalVO
    {
        public string Origem { get; set; } = string.Empty;
        public int? IdReserva { get; set; }
        public int? IdLocacao { get; set; }
        public string? CodigoReserva { get; set; }
        public string DataHora { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public int IdCliente { get; set; }
        public string NomeCliente { get; set; } = string.Empty;
        public int IdVeiculo { get; set; }
        public string Placa { get; set; } = string.Empty;
        public string Marca { get; set; } = string.Empty;
        public string Modelo { get; set; } = string.Empty;

        /// <summary>Nome da categoria do veiculo do item (lote 4, tela 15). Vazio quando o veiculo nao tem categoria carregada.</summary>
        public string CategoriaVeiculo { get; set; } = string.Empty;

        /// <summary>CPF do cliente mascarado no formato NNN.***.***-NN (mesma regra da tela 09). Nulo quando o CPF nao tem 11 digitos. O CPF inteiro nunca sai.</summary>
        public string? CpfMascarado { get; set; }

        /// <summary>Nulo em item de reserva. Em item de locacao: verdadeiro quando a locacao nao tem vistoria ENTRADA ativa.</summary>
        public bool? VistoriaPendente { get; set; }

        /// <summary>Locadora do veiculo do item. Preenchido so na visao da equipe da plataforma; fora dela o campo some do JSON.</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public int? IdLocadora { get; set; }

        /// <summary>Nome fantasia da locadora do item. Preenchido so na visao da equipe da plataforma; fora dela o campo some do JSON.</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? NomeLocadora { get; set; }
    }
}
