namespace AutoVia.Communication.Enums
{
    /// <summary>
    /// Valores da coluna funcionario.tipo (restricao ck_funcionario_tipo).
    /// Persistido como texto (HasConversion&lt;string&gt;): o NOME do membro e o valor
    /// gravado no banco, por isso os membros seguem exatamente o nome gravado.
    ///
    /// O primeiro membro (valor 0) e o DEFAULT da coluna, quando ela tem um.
    /// Nao reordene: o EF trata o valor 0 como "nao informado" no insert e deixa
    /// o banco aplicar o DEFAULT.
    ///
    /// AUTOVIA marca a equipe de suporte da plataforma. O tipo nunca sai em VO nem em claim.
    /// </summary>
    public enum TipoFuncionario
    {
        LOCADORA,
        AUTOVIA
    }
}
