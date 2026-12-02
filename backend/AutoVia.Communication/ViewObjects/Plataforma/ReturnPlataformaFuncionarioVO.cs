using AutoVia.Communication.Enums;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// VO de saida de um funcionario na busca da plataforma. Sem CNH, endereco, telefone, data de nascimento, hash de senha nem
    /// token. O CPF sai so mascarado; o e-mail sai completo apenas quando a busca foi pelo e-mail completo (emailMascarado diz qual).
    /// </summary>
    public class ReturnPlataformaFuncionarioVO
    {
        /// <summary>Id do funcionario.</summary>
        public int IdFuncionario { get; set; }

        /// <summary>Nome do funcionario.</summary>
        public string Nome { get; set; } = string.Empty;

        /// <summary>CPF mascarado (3 primeiros e 2 ultimos digitos).</summary>
        public string CpfMascarado { get; set; } = string.Empty;

        /// <summary>Matricula na locadora.</summary>
        public string Matricula { get; set; } = string.Empty;

        /// <summary>Cargo do funcionario.</summary>
        public CargoFuncionario Cargo { get; set; }

        /// <summary>E-mail: mascarado (primeira letra, *** e o dominio) ou completo quando a busca foi pelo e-mail completo.</summary>
        public string Email { get; set; } = string.Empty;

        /// <summary>True quando o e-mail veio mascarado.</summary>
        public bool EmailMascarado { get; set; }

        /// <summary>True quando o acesso do funcionario esta ativo; false quando esta desativado (reversivel).</summary>
        public bool Ativo { get; set; }

        /// <summary>Id da locadora do funcionario.</summary>
        public int IdLocadora { get; set; }

        /// <summary>Nome fantasia da locadora do funcionario.</summary>
        public string LocadoraNomeFantasia { get; set; } = string.Empty;

        /// <summary>True quando a locadora esta ativa; false quando esta desativada pela plataforma.</summary>
        public bool LocadoraAtiva { get; set; }
    }
}
