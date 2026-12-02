using AutoVia.Communication.Enums;
using System.Collections.Generic;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// VO de saida da busca de clientes: so por CPF completo ou e-mail completo (comparacao exata), sem total, sem paginacao e sem
    /// maisResultados. O normal e zero ou um item; a lista e travada em 20.
    /// </summary>
    public class ReturnBuscaPlataformaClienteVO
    {
        /// <summary>Clientes encontrados (normalmente zero ou um), na ordem de nome e depois de id.</summary>
        public List<ReturnPlataformaClienteVO> Itens { get; set; } = new List<ReturnPlataformaClienteVO>();

        /// <summary>Tipo da busca decidido pelo servidor: CPF ou EMAIL.</summary>
        public TipoBuscaPessoa TipoBusca { get; set; }
    }
}
