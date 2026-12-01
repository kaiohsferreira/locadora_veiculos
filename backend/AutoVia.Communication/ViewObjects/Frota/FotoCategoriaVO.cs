namespace AutoVia.Communication.ViewObjects.Frota
{
    /// <summary>
    /// Foto da categoria (campo fotoCategoria do ReturnCategoriaVO). Nao traz a chave do objeto, id da locadora nem id de funcionario:
    /// so a URL temporaria e o instante em que ela expira.
    /// </summary>
    public class FotoCategoriaVO
    {
        /// <summary>URL https temporaria da foto da categoria.</summary>
        public string Url { get; set; } = string.Empty;

        /// <summary>Instante em que a URL expira, em UTC, no formato de ida e volta do .NET com fuso.</summary>
        public string ExpiraEm { get; set; } = string.Empty;
    }
}
