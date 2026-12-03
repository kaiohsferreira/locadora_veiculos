using AutoVia.Communication.ViewObjects.Utils;
using System;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Pagina de uma lista de compras da plataforma: a pagina padrao (itens, total, pagina, tamanhoPagina) mais o aviso de corte
    /// (limiteAtingido, quando o total passa de 100) e o periodo que valeu (de e ate, nulos quando a lista nao tem limite de data).
    /// Nenhum campo decimal.
    /// </summary>
    public class ReturnPlataformaPaginaVO<T> : PaginaVO<T>
    {
        /// <summary>Verdadeiro quando o total passa do que as 5 paginas mostram (100 linhas): a tela avisa que a lista foi cortada.</summary>
        public bool LimiteAtingido { get; set; }

        /// <summary>Data inicial aplicada pelo servidor (nula quando a lista nao tem limite de data).</summary>
        public DateOnly? De { get; set; }

        /// <summary>Data final aplicada pelo servidor (nula quando a lista nao tem limite de data).</summary>
        public DateOnly? Ate { get; set; }

        /// <summary>Data inicial aplicada no formato dd/MM/yyyy (vazio quando nula).</summary>
        public string DeStr { get; set; } = string.Empty;

        /// <summary>Data final aplicada no formato dd/MM/yyyy (vazio quando nula).</summary>
        public string AteStr { get; set; } = string.Empty;
    }
}
