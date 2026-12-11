namespace AutoVia.Communication.ViewObjects.Frota
{
    /// <summary>
    /// VO de saida da listagem de categorias da plataforma (GET /api/plataforma/categorias): os campos de
    /// ReturnCategoriaVO mais a situacao e a quantidade de veiculos ativos de todas as locadoras. Nao traz dado de
    /// locadora nem de cliente.
    /// </summary>
    public class ReturnCategoriaPlataformaVO : ReturnCategoriaVO
    {
        /// <summary>True quando a categoria esta ativa (aparece na pagina publica e no cadastro de veiculo).</summary>
        public bool Ativa { get; set; }

        /// <summary>Quantidade de veiculos ativos (sem exclusao logica, de qualquer locadora) ligados a categoria.</summary>
        public int TotalVeiculosAtivos { get; set; }

        /// <summary>Quantidade de locadoras distintas com veiculo ativo nesta categoria; so o numero, nenhum nome de locadora.</summary>
        public int TotalLocadoras { get; set; }
    }
}
