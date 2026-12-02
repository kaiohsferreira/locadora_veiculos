namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// VO de saida de um cliente na busca da plataforma. Sem CNH, endereco, telefone, data de nascimento, hash de senha nem
    /// google_sub. O vinculo diz so quantas locadoras por situacao, nunca quais. Nao traz o status do cadastro congelado do cliente.
    /// </summary>
    public class ReturnPlataformaClienteVO
    {
        /// <summary>Id do cliente.</summary>
        public int IdCliente { get; set; }

        /// <summary>Nome do cliente.</summary>
        public string Nome { get; set; } = string.Empty;

        /// <summary>CPF mascarado (3 primeiros e 2 ultimos digitos).</summary>
        public string CpfMascarado { get; set; } = string.Empty;

        /// <summary>E-mail: mascarado, ou completo quando a busca foi pelo e-mail completo (emailMascarado diz qual).</summary>
        public string Email { get; set; } = string.Empty;

        /// <summary>True quando o e-mail veio mascarado.</summary>
        public bool EmailMascarado { get; set; }

        /// <summary>Data do cadastro formatada (padrao PT-BR).</summary>
        public string DataCadastro { get; set; } = string.Empty;

        /// <summary>Quantidade de locadoras com vinculo aprovado.</summary>
        public int VinculosAprovados { get; set; }

        /// <summary>Quantidade de locadoras com pedido de vinculo pendente.</summary>
        public int VinculosPendentes { get; set; }

        /// <summary>Quantidade de locadoras com vinculo recusado.</summary>
        public int VinculosRecusados { get; set; }

        /// <summary>False quando a plataforma bloqueou o cliente (vale em todas as locadoras).</summary>
        public bool Ativo { get; set; }
    }
}
