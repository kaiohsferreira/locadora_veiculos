namespace AutoVia.Communication.ViewObjects.Frota
{
    /// <summary>
    /// VO de entrada da situacao da categoria (PATCH /api/plataforma/categorias/{id}/situacao). Ativo = true reativa;
    /// false desativa (exclusao logica). Anulavel para o validador responder 400 quando o campo e omitido.
    /// </summary>
    public class SituacaoCategoriaVO
    {
        /// <summary>Nova situacao da categoria (obrigatoria): true ativa, false desativa.</summary>
        public bool? Ativo { get; set; }
    }
}
