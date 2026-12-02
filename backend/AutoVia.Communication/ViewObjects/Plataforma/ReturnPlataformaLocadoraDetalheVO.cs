namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// VO de saida do detalhe da locadora (GET /api/plataforma/locadoras/{id}): os dados da lista mais o contato da EMPRESA
    /// (e-mail e telefone da locadora, nao de pessoa), o endereco e os numeros. Nenhum dado de funcionario, cliente ou responsavel.
    /// </summary>
    public class ReturnPlataformaLocadoraDetalheVO : ReturnPlataformaLocadoraVO
    {
        /// <summary>E-mail de contato da locadora.</summary>
        public string Email { get; set; } = string.Empty;

        /// <summary>Telefone de contato da locadora.</summary>
        public string Telefone { get; set; } = string.Empty;

        /// <summary>CEP da locadora (so digitos).</summary>
        public string Cep { get; set; } = string.Empty;

        /// <summary>Logradouro da locadora.</summary>
        public string Logradouro { get; set; } = string.Empty;

        /// <summary>Numero do endereco da locadora.</summary>
        public string Numero { get; set; } = string.Empty;

        /// <summary>Complemento do endereco da locadora.</summary>
        public string? Complemento { get; set; }

        /// <summary>Bairro da locadora.</summary>
        public string Bairro { get; set; } = string.Empty;

        /// <summary>Funcionarios inativos (Ativo falso e sem exclusao logica) da locadora.</summary>
        public int TotalFuncionariosInativos { get; set; }

        /// <summary>Vinculos de cliente aprovados com a locadora (sem exclusao logica).</summary>
        public int TotalClientesAprovados { get; set; }

        /// <summary>Reservas em andamento (ATIVA ou CONFIRMADA) da locadora.</summary>
        public int TotalReservasAbertas { get; set; }

        /// <summary>Locacoes em andamento (EM_ANDAMENTO ou ATRASADA) da locadora.</summary>
        public int TotalLocacoesAbertas { get; set; }
    }
}
