namespace AutoVia.Helpers
{
    /// <summary>
    /// Mensagens da tela 10 (custo e resultado da frota, lote 4 de 30/11/2026). So log: a rota nao tem mensagem nova ao usuario
    /// (o erro de consulta vira ErroInterno no ErrorHandlingMiddleware, sem detalhe).
    /// </summary>
    public static partial class ConstantsMessage
    {
        /// <summary>Log (so log): falha ao montar o custo e o resultado da frota em qualquer camada.</summary>
        public const string ErroConsultarCustoResultadoFrota = "Falha ao consultar o custo e o resultado da frota.";
    }
}
