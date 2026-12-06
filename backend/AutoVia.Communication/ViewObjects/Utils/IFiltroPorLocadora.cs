namespace AutoVia.Communication.ViewObjects.Utils
{
    /// <summary>
    /// Filtro de locadora da consulta da plataforma. Quem tem a propriedade IdLocadora (nulo = todas as locadoras) recebe
    /// o valor lido pelo atributo ConsultaDaPlataforma, sem precisar de um parametro chamado idLocadora na acao.
    /// </summary>
    public interface IFiltroPorLocadora
    {
        /// <summary>Id da locadora escolhida no filtro; nulo quando a consulta e de todas as locadoras.</summary>
        int? IdLocadora { get; }
    }
}
