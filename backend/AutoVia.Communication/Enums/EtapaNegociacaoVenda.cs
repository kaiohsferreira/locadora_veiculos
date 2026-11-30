namespace AutoVia.Communication.Enums
{
    /// <summary>
    /// Etapa de uma negociação na gestão de vendas (P6-BE-04, RF-29). Não é coluna do banco: sai da proposta (ENVIADA) e,
    /// depois da venda, do estágio da documentação (venda.status_documentacao).
    /// </summary>
    public enum EtapaNegociacaoVenda
    {
        PROPOSTA_ENVIADA,
        DOCUMENTACAO_PENDENTE,
        EM_TRANSFERENCIA,
        CONCLUIDA
    }
}
