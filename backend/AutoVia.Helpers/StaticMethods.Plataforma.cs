namespace AutoVia.Helpers
{
    /// <summary>Mascara do e-mail exibido nas buscas de pessoas da plataforma (funcionarios e clientes).</summary>
    public static partial class StaticMethods
    {
        /// <summary>
        /// Mascara o e-mail para exibicao: primeira letra do nome de usuario, tres asteriscos e o dominio (a***@dominio.com.br).
        /// Valor sem arroba devolve string vazia, para nao expor nada. O e-mail completo nunca sai daqui.
        /// </summary>
        public static string MascararEmail(string? email)
        {
            if (string.IsNullOrWhiteSpace(email))
            {
                return string.Empty;
            }

            int posicaoArroba = email.IndexOf('@');

            if (posicaoArroba < 0)
            {
                return string.Empty;
            }

            string usuario = email.Substring(0, posicaoArroba);
            string dominio = email.Substring(posicaoArroba);
            string primeiraLetra = usuario.Length > 0 ? usuario.Substring(0, 1) : string.Empty;

            return $"{primeiraLetra}{ConstantsValues.MascaraEmailOculta}{dominio}";
        }
    }
}
