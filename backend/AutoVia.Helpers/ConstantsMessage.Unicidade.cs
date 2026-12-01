namespace AutoVia.Helpers
{
    /// <summary>
    /// Textos de LOG da unicidade de e-mail entre usuarios (IUnicidadeUsuarioService). Nao sao texto de usuario:
    /// o erro de negocio (409) usa as constantes de cada modulo (cliente, equipe e locadora).
    /// </summary>
    public static partial class ConstantsMessage
    {
        /// <summary>So para o log: falha ao consultar cliente ou funcionario para a unicidade do e-mail. O e-mail nunca entra no log.</summary>
        public const string ErroConsultarUnicidadeEmail = "Não foi possível verificar a unicidade do e-mail.";
    }
}
