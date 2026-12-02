namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// VO de entrada da situacao do cliente na plataforma (PATCH /api/plataforma/clientes/{id}/situacao). Ativo = false bloqueia;
    /// true desbloqueia. Anulavel para o validador responder 400 quando o campo e omitido.
    /// </summary>
    public class SituacaoClienteVO
    {
        /// <summary>Nova situacao do cliente (obrigatoria): true desbloqueado, false bloqueado.</summary>
        public bool? Ativo { get; set; }
    }
}
