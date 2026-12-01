namespace AutoVia.Communication.Enums
{
    /// <summary>
    /// Campo que a verificacao publica de locadora consulta (POST /api/empresas/verificar-cadastro).
    /// Nao e persistido: so existe na entrada, onde o JSON traz o nome do membro como texto (CNPJ, EMAIL ou RESPONSAVEL_EMAIL).
    /// EMAIL e o e-mail da empresa; RESPONSAVEL_EMAIL e o e-mail de usuario que o responsavel vai usar (unico na plataforma).
    /// </summary>
    public enum CampoVerificacaoEmpresa
    {
        CNPJ,
        EMAIL,
        RESPONSAVEL_EMAIL
    }
}
