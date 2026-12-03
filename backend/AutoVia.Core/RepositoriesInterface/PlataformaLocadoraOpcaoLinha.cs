namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Linha de opcao de locadora projetada no banco (lista fechada): id, nome fantasia, cidade, UF e se esta ativa. Nunca a
    /// entidade inteira (sem e-mail, telefone, CNPJ ou endereco).
    /// </summary>
    public class PlataformaLocadoraOpcaoLinha
    {
        /// <summary>Id da locadora (IdLocadora).</summary>
        public int IdLocadora { get; set; }

        /// <summary>Nome fantasia da locadora (ordem da lista de opcoes).</summary>
        public string NomeFantasia { get; set; } = string.Empty;

        /// <summary>Cidade da locadora.</summary>
        public string Cidade { get; set; } = string.Empty;

        /// <summary>UF da locadora.</summary>
        public string Uf { get; set; } = string.Empty;

        /// <summary>Verdadeiro quando a locadora esta ativa (falso = desativada, que continua na lista com etiqueta).</summary>
        public bool Ativo { get; set; }
    }
}
