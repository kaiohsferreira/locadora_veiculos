namespace AutoVia.Helpers
{
    /// <summary>
    /// Mensagens do sinistro (P9-BE-02, RF-42: abertura; P9-BE-03, RF-43: acompanhamento e linha do tempo). Arquivo parcial
    /// da ConstantsMessage; o uso continua ConstantsMessage.ErroX.
    /// </summary>
    public static partial class ConstantsMessage
    {
        // --- Entrada (400) ---
        public const string ErroSinistroVeiculoObrigatorio = "Informe o veículo do sinistro.";
        public const string ErroSinistroApoliceInvalida = "Informe uma apólice válida.";
        public const string ErroSinistroLocacaoInvalida = "Informe uma locação válida.";
        public const string ErroSinistroDataObrigatoria = "Informe a data da ocorrência.";
        public const string ErroSinistroDataFutura = "A data da ocorrência não pode ser futura.";
        public const string ErroSinistroTipoInvalido = "Informe um tipo de sinistro válido: COLISAO, ROUBO, FURTO, INCENDIO, FENOMENO_NATURAL ou TERCEIROS.";
        public const string ErroSinistroDescricaoTamanho = "A descrição deve ter no máximo {0} caracteres.";
        public const string ErroSinistroPrejuizo = "O valor do prejuízo deve ser maior que zero.";
        public const string ErroSinistroPrejuizoPrecisao = "O valor do prejuízo deve ter no máximo 10 dígitos inteiros e 2 casas decimais.";
        public const string ErroSinistroStatusInvalido = "Informe um status válido: ABERTO, EM_ANALISE, APROVADO, NEGADO ou ENCERRADO.";
        public const string ErroSinistroObservacaoTamanho = "A observação deve ter no máximo {0} caracteres.";
        public const string ErroSinistroFiltroVeiculoInvalido = "O filtro de veículo deve ser um identificador válido.";

        // --- Regras (404 e 409) ---
        public const string ErroSinistroNaoEncontrado = "Sinistro não encontrado.";
        public const string ErroSinistroApoliceNaoEncontrada = "Apólice não encontrada.";
        public const string ErroSinistroLocacaoNaoEncontrada = "Locação não encontrada.";
        public const string ErroSinistroApoliceOutroVeiculo = "A apólice informada não é deste veículo.";
        public const string ErroSinistroApoliceForaDaVigencia = "Só é possível vincular a apólice vigente na data da ocorrência: a apólice {0} vale de {1} a {2} (RP-16).";
        public const string ErroSinistroLocacaoOutroVeiculo = "A locação informada não é deste veículo.";
        public const string ErroSinistroLocacaoForaDoPeriodo = "A locação informada não estava em curso na data da ocorrência.";
        public const string ErroSinistroTransicaoInvalida = "Não é possível mudar o sinistro de {0} para {1}. Caminhos permitidos: ABERTO → EM_ANALISE; EM_ANALISE → APROVADO ou NEGADO; APROVADO ou NEGADO → ENCERRADO.";
        public const string ErroSinistroAlteradoAoMesmoTempo = "O sinistro foi alterado por outra pessoa ao mesmo tempo. Atualize a tela e tente de novo.";
        public const string ErroSinistroSemApolice = "Este sinistro não tem apólice vinculada: não há acompanhamento na seguradora.";

        // --- Erros internos (log) ---
        public const string ErroListarSinistros = "Não foi possível listar os sinistros.";
        public const string ErroBuscarSinistro = "Não foi possível consultar o sinistro.";
        public const string ErroAbrirSinistro = "Não foi possível abrir o sinistro.";
        public const string ErroAlterarStatusSinistro = "Não foi possível alterar o status do sinistro.";
        public const string ErroSincronizarSinistro = "Não foi possível atualizar o sinistro com a seguradora.";
        public const string ErroAbrirSinistroNaSeguradora = "O sinistro foi aberto na AutoVia, mas a seguradora não respondeu. O protocolo será pedido de novo na próxima atualização.";
        public const string ErroListarHistoricoSinistro = "Não foi possível consultar a linha do tempo do sinistro.";

        // --- Textos da resposta ---
        public const string AutorSeguradora = "Seguradora";
    }
}
