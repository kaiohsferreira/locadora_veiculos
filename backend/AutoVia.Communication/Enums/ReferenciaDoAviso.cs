namespace AutoVia.Communication.Enums
{
    /// <summary>
    /// Classificacao da referencia (external_reference) do pagamento avisado pelo Mercado Pago (P7-BE-03, RF-33). So em memoria.
    /// PIX_NOSSO: PAG-{id_pagamento}, com ou sem sufixo de validade. CAUCAO: CAUCAO-RES-n (caucao, nunca baixa por aviso).
    /// OUTRA: qualquer outra coisa, inclusive vazia ou nula.
    /// </summary>
    public enum ReferenciaDoAviso
    {
        PIX_NOSSO,
        CAUCAO,
        OUTRA
    }
}
