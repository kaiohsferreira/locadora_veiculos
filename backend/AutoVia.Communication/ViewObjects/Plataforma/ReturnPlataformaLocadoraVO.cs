namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// VO de saida da listagem de locadoras da plataforma. Nao traz dado de pessoa (nem da operadora, que nunca entra na lista):
    /// so os dados da empresa e as contagens de veiculos e de funcionarios ativos.
    /// </summary>
    public class ReturnPlataformaLocadoraVO
    {
        /// <summary>Id da locadora.</summary>
        public int IdEmpresa { get; set; }

        /// <summary>Nome fantasia da locadora.</summary>
        public string NomeFantasia { get; set; } = string.Empty;

        /// <summary>Razao social da locadora.</summary>
        public string RazaoSocial { get; set; } = string.Empty;

        /// <summary>CNPJ formatado.</summary>
        public string Cnpj { get; set; } = string.Empty;

        /// <summary>Cidade da locadora.</summary>
        public string Cidade { get; set; } = string.Empty;

        /// <summary>UF da locadora.</summary>
        public string Uf { get; set; } = string.Empty;

        /// <summary>True quando a locadora esta ativa; false quando esta desativada (reversivel).</summary>
        public bool Ativo { get; set; }

        /// <summary>Data de cadastro formatada (padrao PT-BR).</summary>
        public string DataCadastro { get; set; } = string.Empty;

        /// <summary>Quantidade de veiculos cadastrados, sem exclusao logica, qualquer status (inclusive vendido, baixado e em manutencao).</summary>
        public int TotalVeiculos { get; set; }

        /// <summary>Quantidade de funcionarios ativos (Ativo verdadeiro e sem exclusao logica) da locadora.</summary>
        public int TotalFuncionariosAtivos { get; set; }
    }
}
