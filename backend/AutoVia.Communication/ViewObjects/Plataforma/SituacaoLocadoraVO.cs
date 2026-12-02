namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// VO de entrada da situacao da locadora (PATCH /api/plataforma/locadoras/{id}/situacao). Ativo = true reativa;
    /// false desativa (suspensao reversivel, separada da exclusao logica). Anulavel para o validador responder 400 quando o campo e omitido.
    /// </summary>
    public class SituacaoLocadoraVO
    {
        /// <summary>Nova situacao da locadora (obrigatoria): true reativa, false desativa.</summary>
        public bool? Ativo { get; set; }
    }
}
