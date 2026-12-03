namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Uma opcao de locadora para o filtro das telas de alugueis e vendas: id, nome fantasia, cidade, UF e se a locadora esta
    /// desativada (a tela mostra a etiqueta). Nenhum dado de contato, documento ou endereco.
    /// </summary>
    public class ReturnPlataformaLocadoraOpcaoVO
    {
        /// <summary>Id da locadora.</summary>
        public int IdLocadora { get; set; }

        /// <summary>Nome fantasia da locadora (ordem da lista).</summary>
        public string NomeFantasia { get; set; } = string.Empty;

        /// <summary>Cidade da locadora.</summary>
        public string Cidade { get; set; } = string.Empty;

        /// <summary>UF da locadora.</summary>
        public string Uf { get; set; } = string.Empty;

        /// <summary>Verdadeiro quando a locadora esta desativada (continua na lista, com etiqueta).</summary>
        public bool Desativada { get; set; }
    }
}
