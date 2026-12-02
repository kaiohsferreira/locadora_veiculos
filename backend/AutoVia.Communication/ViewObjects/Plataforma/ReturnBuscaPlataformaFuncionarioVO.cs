using AutoVia.Communication.Enums;
using System.Collections.Generic;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// VO de saida da busca de funcionarios: a pagina, o total de correspondencias de verdade e o tipo da busca decidido pelo
    /// servidor. limiteAtingido indica que ha mais de 100 correspondencias: a tela pede para refinar a busca.
    /// </summary>
    public class ReturnBuscaPlataformaFuncionarioVO
    {
        /// <summary>Itens da pagina pedida, na ordem de nome e depois de id.</summary>
        public List<ReturnPlataformaFuncionarioVO> Itens { get; set; } = new List<ReturnPlataformaFuncionarioVO>();

        /// <summary>Total de funcionarios que atendem a busca e aos filtros.</summary>
        public int Total { get; set; }

        /// <summary>Pagina devolvida.</summary>
        public int Pagina { get; set; }

        /// <summary>Tamanho da pagina devolvida.</summary>
        public int TamanhoPagina { get; set; }

        /// <summary>Tipo da busca decidido pelo servidor: NENHUM (lista aberta), NOME, CPF ou EMAIL.</summary>
        public TipoBuscaPessoa TipoBusca { get; set; }

        /// <summary>True quando o total passa de 100: a tela avisa para refinar a busca.</summary>
        public bool LimiteAtingido { get; set; }
    }
}
