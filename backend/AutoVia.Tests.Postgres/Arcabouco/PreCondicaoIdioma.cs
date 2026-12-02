using Xunit;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Pre-condicao dos testes de busca por nome com maiuscula acentuada. A busca usa lower() do banco: so acha "josé" para "JOSÉ"
    /// quando o banco foi criado com um idioma que converte UTF-8 (por exemplo en_US.UTF-8 ou pt_BR.UTF-8). Com idioma C, a
    /// maiuscula acentuada nao e convertida. O teste falha (nao pula) com a mensagem abaixo.
    /// </summary>
    public static class PreCondicaoIdioma
    {
        /// <summary>Compara a minuscula de A-circunflexo maiusculo (chr 194) com a minuscula dele (chr 226): so e verdade num banco UTF-8.</summary>
        public const string SqlMaiusculaAcentuadaConvertida = "SELECT lower(chr(194)) = chr(226)";

        /// <summary>Mensagem do teste quando o banco de teste foi criado com idioma C.</summary>
        public const string MensagemIdiomaC = "O banco de teste foi criado com idioma C, que nao converte maiusculas acentuadas "
            + "(lower('Â') nao vira 'â'). Por isso a busca por nome com maiuscula acentuada nao acha o registro. "
            + "E preciso um banco de teste com idioma UTF-8 (por exemplo en_US.UTF-8 ou pt_BR.UTF-8).";

        /// <summary>Falha o teste com a mensagem clara quando o banco nao converte maiusculas acentuadas.</summary>
        public static async Task ExigirIdiomaQueConverteAcentosAsync(CenarioPostgres cenario)
        {
            bool? convertida = await cenario.ConsultarEscalarAsync<bool>(SqlMaiusculaAcentuadaConvertida);

            if (convertida != true)
            {
                Assert.Fail(MensagemIdiomaC);
            }
        }
    }
}
