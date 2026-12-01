namespace AutoVia.Integrations.Helpers
{
    /// <summary>
    /// Mascara valores protegidos antes de qualquer log. Use sempre que for
    /// registrar URL, cabecalho ou corpo de requisicao de integracao.
    /// </summary>
    public static class SensitiveDataMasker
    {
        /// <summary>Tamanho do CPF somente com digitos (para a variante com pontuacao).</summary>
        private const int TamanhoCpfDigitos = 11;

        /// <summary>
        /// Substitui cada valor sensivel encontrado no texto por ***. A comparacao ignora maiusculas e minusculas (um e-mail
        /// aparece em outra caixa no texto do provedor); as variantes de cada valor sao geradas antes, por AdicionarVariantes.
        /// </summary>
        public static string Mask(string? text, IEnumerable<string>? sensitiveValues)
        {
            if (string.IsNullOrEmpty(text))
                return string.Empty;

            if (sensitiveValues == null)
                return text;

            string masked = text;
            // Do MAIOR para o MENOR: um valor protegido que esta dentro de outro so pode ser trocado depois que o maior sumiu.
            foreach (string value in sensitiveValues.OrderByDescending(valor => valor?.Length ?? 0))
            {
                if (string.IsNullOrEmpty(value))
                    continue;

                masked = masked.Replace(value, ConstantsIntegration.Mascara, StringComparison.OrdinalIgnoreCase);
            }

            return masked;
        }

        /// <summary>
        /// Acrescenta na lista o valor protegido e a sua forma codificada em URL (sem repetir e sem entrar vazio). A mascara
        /// e literal, entao cada forma que pode aparecer no texto precisa estar na lista.
        /// </summary>
        public static void AdicionarVariantes(List<string> valores, string? valor)
        {
            if (string.IsNullOrWhiteSpace(valor))
                return;

            AdicionarSeNovo(valores, valor);
            AdicionarSeNovo(valores, Uri.EscapeDataString(valor));
        }

        /// <summary>
        /// Variantes de um CPF: o valor como veio, so os digitos, a forma pontuada (000.000.000-00), as parciais (000000000-00 e
        /// 000.000.00000), cada uma com a versao
        /// codificada em URL. Um CPF so com digitos ou com pontuacao sai mascarado do mesmo jeito.
        /// </summary>
        public static void AdicionarVariantesDeCpf(List<string> valores, string? cpf)
        {
            if (string.IsNullOrWhiteSpace(cpf))
                return;

            AdicionarVariantes(valores, cpf);

            string digitos = new string(cpf.Where(caractere => char.IsDigit(caractere)).ToArray());

            AdicionarVariantes(valores, digitos);

            if (digitos.Length == TamanhoCpfDigitos)
            {
                string pontuado = $"{digitos.Substring(0, 3)}.{digitos.Substring(3, 3)}.{digitos.Substring(6, 3)}-{digitos.Substring(9, 2)}";

                AdicionarVariantes(valores, pontuado);

                string comTracoNoFim = $"{digitos.Substring(0, 9)}-{digitos.Substring(9, 2)}";
                string comPontosSemTraco = $"{digitos.Substring(0, 3)}.{digitos.Substring(3, 3)}.{digitos.Substring(6, 5)}";

                AdicionarVariantes(valores, comTracoNoFim);
                AdicionarVariantes(valores, comPontosSemTraco);

            }
        }

        private static void AdicionarSeNovo(List<string> valores, string valor)
        {
            if (!valores.Contains(valor, StringComparer.Ordinal))
                valores.Add(valor);
        }

        /// <summary>
        /// Excecao nova, so com o texto mascarado de exception.ToString(): tipo, mensagem, cadeia de excecoes internas e
        /// pilha, com cada valor protegido trocado por ***. Nao guarda referencia a excecao original, entao o log e o erro
        /// que sobe nao levam o valor protegido, nem por InnerException (C3 de 30/11/2026).
        /// </summary>
        public static Exception MaskException(Exception exception, IEnumerable<string>? sensitiveValues)
        {
            string textoMascarado = Mask(exception.ToString(), sensitiveValues);

            return new Exception(textoMascarado);
        }

        /// <summary>Devolve *** para valor protegido e o proprio valor caso contrario.</summary>
        public static string MaskIfProtected(string value, bool isProtected)
        {
            return isProtected ? ConstantsIntegration.Mascara : value;
        }
    }
}
