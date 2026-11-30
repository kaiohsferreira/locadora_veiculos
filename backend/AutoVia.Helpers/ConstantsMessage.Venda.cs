namespace AutoVia.Helpers
{
    /// <summary>
    /// Mensagens da venda de seminovo (P6-BE-03, RF-28: efetivação; P6-BE-04, RF-29: documentação de transferência e
    /// listagem de negociações). Arquivo parcial da ConstantsMessage; o uso continua ConstantsMessage.ErroX.
    /// </summary>
    public static partial class ConstantsMessage
    {
        // --- Entrada (400) ---
        public const string ErroVendaPropostaObrigatoria = "Informe a proposta de compra.";
        public const string ErroVendaFormaPagamentoInvalida = "Informe a forma de pagamento: A_VISTA, FINANCIAMENTO ou CONSORCIO.";
        public const string ErroVendaNotaFiscalTamanho = "O número da nota fiscal deve ter no máximo {0} caracteres.";
        public const string ErroVendaDocumentacaoInvalida = "Informe o estágio da documentação: PENDENTE, EM_TRANSFERENCIA ou CONCLUIDA.";
        public const string ErroVendaEtapaInvalida = "Informe uma etapa válida: PROPOSTA_ENVIADA, DOCUMENTACAO_PENDENTE, EM_TRANSFERENCIA ou CONCLUIDA.";

        // --- Regras (404 e 409) ---
        public const string ErroVendaNaoEncontrada = "Venda não encontrada.";
        public const string ErroVendaPropostaNaoEnviada = "Só é possível efetivar a venda de uma proposta enviada: esta proposta está {0}.";
        public const string ErroVendaVeiculoLocado = "Veículo com locação em andamento não pode ser vendido (RP-11).";
        public const string ErroVendaVeiculoJaVendido = "Este veículo já foi vendido: um veículo é vendido no máximo uma vez.";
        public const string ErroVendaVeiculoIndisponivel = "Só é possível vender veículo DISPONIVEL: este veículo está {0}.";
        public const string ErroVendaNotaFiscalDuplicada = "Já existe uma venda com esta nota fiscal.";
        public const string ErroVendaAlteradaAoMesmoTempo = "A venda não foi concluída: o veículo ou a proposta foi alterado por outra pessoa ao mesmo tempo. Atualize a tela e tente de novo.";
        public const string ErroVendaDocumentacaoTransicao = "O estágio da documentação só avança um passo por vez (PENDENTE → EM_TRANSFERENCIA → CONCLUIDA): não é possível ir de {0} para {1}.";

        // --- Erros internos (log) ---
        public const string ErroEfetivarVenda = "Não foi possível efetivar a venda.";
        public const string ErroBuscarVenda = "Não foi possível consultar a venda.";
        public const string ErroListarNegociacoes = "Não foi possível listar as negociações.";
        public const string ErroAlterarDocumentacaoVenda = "Não foi possível alterar o estágio da documentação.";
    }
}
