namespace AutoVia.Communication.Enums
{
    /// <summary>
    /// Decisao da baixa automatica por aviso do Mercado Pago (P7-BE-03, RF-33; contrato pagamento-webhook v1). So em memoria:
    /// nao vai para o banco. Somente BAIXAR grava a cobranca; as demais nao escrevem nada e viram log, com resposta 200.
    /// </summary>
    public enum DecisaoBaixaAviso
    {
        BAIXAR,
        JA_PAGO,
        CAUCAO,
        NAO_E_NOSSO,
        ESTADO_DA_COBRANCA,
        ESTADO_DO_PROVEDOR,
        IDENTIFICADOR_DIVERGENTE,
        VALOR_DIVERGENTE
    }
}
