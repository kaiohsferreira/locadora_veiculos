namespace AutoVia.Helpers
{
    /// <summary>
    /// Valores do painel operacional do dia (tela 15) na consulta da plataforma: teto de itens por lista (so na visao da equipe)
    /// e a origem de item que vem de locacao (texto da resposta, igual ao do painel).
    /// </summary>
    public static partial class ConstantsValues
    {
        /// <summary>Teto de itens de cada lista do painel do dia (retiradas e devolucoes) na visao da equipe da plataforma. Fora dela, nao ha teto.</summary>
        public const int TetoItensPainelDiarioConsulta = 200;

        /// <summary>Origem de item do painel do dia quando o registro e uma locacao (texto da resposta).</summary>
        public const string OrigemPainelLocacao = "LOCACAO";
    }
}
