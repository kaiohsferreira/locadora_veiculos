using AutoVia.Communication.Enums;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Linha minima de funcionario para a area da plataforma: projecao da consulta base, sem senha, token, data de admissao nem
    /// outra coluna fora da lista. Nao e entidade e nao sai da camada de servico.
    /// </summary>
    public sealed class FuncionarioGestaoLinha
    {
        /// <summary>Id do funcionario.</summary>
        public int IdFuncionario { get; set; }

        /// <summary>Nome do funcionario.</summary>
        public string Nome { get; set; } = string.Empty;

        /// <summary>CPF so com digitos (sai mascarado).</summary>
        public string Cpf { get; set; } = string.Empty;

        /// <summary>Matricula na locadora.</summary>
        public string Matricula { get; set; } = string.Empty;

        /// <summary>Cargo do funcionario.</summary>
        public CargoFuncionario Cargo { get; set; }

        /// <summary>E-mail do funcionario (pode ser nulo).</summary>
        public string? Email { get; set; }

        /// <summary>Situacao do acesso (Ativo).</summary>
        public bool Ativo { get; set; }

        /// <summary>Id da locadora do funcionario.</summary>
        public int IdEmpresa { get; set; }

        /// <summary>Nome fantasia da locadora.</summary>
        public string NomeFantasiaEmpresa { get; set; } = string.Empty;

        /// <summary>Situacao da locadora (Empresa.Ativo).</summary>
        public bool EmpresaAtiva { get; set; }
    }
}
