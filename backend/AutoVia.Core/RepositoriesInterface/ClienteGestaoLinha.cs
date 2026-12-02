namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Linha minima de cliente para a busca da plataforma: projecao sem CNH, endereco, telefone, data de nascimento, hash de senha,
    /// google_sub nem status congelado. Nao e entidade e nao sai da camada de servico.
    /// </summary>
    public sealed class ClienteGestaoLinha
    {
        /// <summary>Id do cliente.</summary>
        public int IdCliente { get; set; }

        /// <summary>Nome do cliente.</summary>
        public string Nome { get; set; } = string.Empty;

        /// <summary>CPF so com digitos (sai mascarado).</summary>
        public string Cpf { get; set; } = string.Empty;

        /// <summary>E-mail do cliente (sai mascarado, salvo na busca pelo e-mail completo).</summary>
        public string Email { get; set; } = string.Empty;

        /// <summary>Data do cadastro, como gravada.</summary>
        public System.DateTime DataCadastro { get; set; }

        /// <summary>Situacao de bloqueio do cliente na plataforma (falso = bloqueado).</summary>
        public bool Ativo { get; set; }
    }
}
