namespace AutoVia.Communication.Enums
{
    /// <summary>
    /// Tipo da busca de pessoas da area da plataforma (funcionarios e clientes das locadoras). O servidor decide o tipo a partir do
    /// termo (RegrasBuscaPessoa): NENHUM quando nao ha termo (lista aberta de funcionarios) ou o termo e invalido; NOME, CPF ou EMAIL
    /// nos demais casos. Nao e persistido: vai na resposta como texto.
    /// </summary>
    public enum TipoBuscaPessoa
    {
        NENHUM,
        NOME,
        CPF,
        EMAIL
    }
}
