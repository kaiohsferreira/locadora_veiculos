namespace AutoVia.Helpers
{
    /// <summary>
    /// Valores da busca de pessoas da area da plataforma (funcionarios e clientes das locadoras): teto de paginas e de resultados,
    /// tamanho maximo do termo, mascara do e-mail, formato do e-mail completo, chaves e padroes dos tetos por operador, prefixo da
    /// chave do operador no limitador e motivos registrados nas escritas recusadas.
    /// </summary>
    public static partial class ConstantsValues
    {
        /// <summary>Primeira pagina aceita na busca de funcionarios.</summary>
        public const int PrimeiraPaginaPessoas = 1;

        /// <summary>Quantidade maxima de paginas de funcionarios por consulta (teto de 100 linhas com o tamanho maximo).</summary>
        public const int PaginasMaximasFuncionarios = 5;

        /// <summary>Menor tamanho de pagina aceito na busca de funcionarios.</summary>
        public const int TamanhoMinimoPaginaPessoas = 1;

        /// <summary>Maior tamanho de pagina aceito na busca de funcionarios.</summary>
        public const int TamanhoMaximoPaginaFuncionarios = 20;

        /// <summary>Tamanho maximo, em caracteres, do termo da busca de pessoas.</summary>
        public const int TamanhoMaximoTermoPessoa = 60;

        /// <summary>Quantidade minima de letras para a busca por nome (texto sem arroba e sem CPF).</summary>
        public const int MinimoLetrasNomeBusca = 3;

        /// <summary>Nome do campo do termo nos erros de validacao da busca de pessoas (identifica o campo; a mensagem vem de ConstantsMessage).</summary>
        public const string NomeCampoTermoPessoa = "termo";

        /// <summary>Nome do campo "ativo" da situacao nos erros de validacao do servico (identifica o campo; a mensagem vem de ConstantsMessage).</summary>
        public const string NomeCampoSituacaoAtivo = "ativo";

        /// <summary>Quantidade maxima de clientes devolvidos numa busca (trava: a comparacao e exata, normalmente sai zero ou um).</summary>
        public const int LimiteResultadosClientes = 20;

        /// <summary>Total de funcionarios acima do qual a resposta pede para refinar a busca (limiteAtingido).</summary>
        public const int LimiteTotalFuncionariosParaRefinar = 100;

        /// <summary>Mascara do e-mail: primeira letra, estes tres asteriscos e o dominio.</summary>
        public const string MascaraEmailOculta = "***";

        /// <summary>Formato minimo de e-mail completo aceito no termo da busca (com um @ e um ponto no dominio, sem espacos).</summary>
        public const string PadraoEmailCompletoBusca = @"^[^@\s]+@[^@\s]+\.[^@\s]+$";

        /// <summary>Prefixo da chave do operador no limitador por operador (seguido do id do funcionario autenticado).</summary>
        public const string PrefixoChaveOperadorPessoas = "FUNCIONARIO:";

        /// <summary>Chave de configuracao do limite por minuto das leituras de funcionarios por operador (busca de funcionarios).</summary>
        public const string ChaveLimiteLeituraPessoasPorOperador = "Plataforma:LimiteLeituraPessoasPorOperadorMinuto";

        /// <summary>Limite padrao, por minuto e por operador, da busca de funcionarios.</summary>
        public const int LimiteLeituraPessoasPorOperadorPadrao = 20;

        /// <summary>Chave de configuracao do limite por minuto das buscas de clientes por operador (qualquer termo).</summary>
        public const string ChaveLimiteBuscaClientesPorOperadorMinuto = "Plataforma:LimiteBuscaClientesPorOperadorMinuto";

        /// <summary>Limite padrao, por minuto e por operador, das buscas de clientes.</summary>
        public const int LimiteBuscaClientesPorOperadorMinutoPadrao = 5;

        /// <summary>Chave de configuracao do limite por dia das buscas de clientes por operador (janela fixa de 24 horas).</summary>
        public const string ChaveLimiteBuscaClientesPorOperadorDia = "Plataforma:LimiteBuscaClientesPorOperadorDia";

        /// <summary>Limite padrao, por dia e por operador, das buscas de clientes.</summary>
        public const int LimiteBuscaClientesPorOperadorDiaPadrao = 100;

        /// <summary>Chave de configuracao do limite por minuto das leituras de locadoras por operador (lista e detalhe).</summary>
        public const string ChaveLimiteLeituraLocadorasPorOperadorMinuto = "Plataforma:LimiteLeituraLocadorasPorOperadorMinuto";

        /// <summary>Limite padrao, por minuto e por operador, das leituras de locadoras.</summary>
        public const int LimiteLeituraLocadorasPorOperadorMinutoPadrao = 60;

        /// <summary>Chave de configuracao do limite por minuto das escritas por operador (os tres PATCH de situacao somados).</summary>
        public const string ChaveLimiteEscritaPorOperadorMinuto = "Plataforma:LimiteEscritaPorOperadorMinuto";

        /// <summary>Limite padrao, por minuto e por operador, das escritas (locadora, funcionario e cliente somados).</summary>
        public const int LimiteEscritaPorOperadorMinutoPadrao = 10;

        /// <summary>Chave de configuracao do limite por minuto das leituras de categorias por operador (particao propria).</summary>
        public const string ChaveLimiteLeituraCategoriasPorOperadorMinuto = "Plataforma:LimiteLeituraCategoriasPorOperadorMinuto";

        /// <summary>Limite padrao, por minuto e por operador, das leituras de categorias.</summary>
        public const int LimiteLeituraCategoriasPorOperadorMinutoPadrao = 60;

        /// <summary>Chave de configuracao do limite por minuto das buscas de clientes da operadora inteira (soma de todos os funcionarios).</summary>
        public const string ChaveLimiteBuscaClientesPorEmpresaOperadoraMinuto = "Plataforma:LimiteBuscaClientesPorEmpresaOperadoraMinuto";

        /// <summary>Limite padrao, por minuto e para a operadora inteira, das buscas de clientes.</summary>
        public const int LimiteBuscaClientesPorEmpresaOperadoraMinutoPadrao = 5;

        /// <summary>Chave de configuracao do limite por dia das buscas de clientes da operadora inteira (janela fixa de 24 horas).</summary>
        public const string ChaveLimiteBuscaClientesPorEmpresaOperadoraDia = "Plataforma:LimiteBuscaClientesPorEmpresaOperadoraDia";

        /// <summary>Limite padrao, por dia e para a operadora inteira, das buscas de clientes.</summary>
        public const int LimiteBuscaClientesPorEmpresaOperadoraDiaPadrao = 300;

        /// <summary>Prefixo da chave da operadora no limitador (seguido do id da empresa operadora lido do banco pela sessao; nunca a claim do token).</summary>
        public const string PrefixoChaveEmpresaOperadora = "EMPRESA:";

        /// <summary>Quantas vezes o bloqueio ou desbloqueio do cliente tenta de novo quando o PostgreSQL recusa a gravacao concorrente.</summary>
        public const int MaximoTentativasSetAtivoCliente = 3;

        /// <summary>Codigo SQLSTATE do PostgreSQL para falha de serializacao (atualizacao concorrente numa transacao RepeatableRead).</summary>
        public const string CodigoFalhaSerializacaoPostgres = "40001";

        /// <summary>Nome do teto de leitura de categorias, usado no registro de teto atingido.</summary>
        public const string NomeTetoLeituraCategorias = "LEITURA_CATEGORIAS";

        /// <summary>Nome do teto por minuto das buscas de clientes da operadora inteira, usado no registro de teto atingido.</summary>
        public const string NomeTetoBuscaClientesEmpresaMinuto = "BUSCA_CLIENTES_OPERADORA_MINUTO";

        /// <summary>Nome do teto diario das buscas de clientes da operadora inteira, usado no registro de teto atingido.</summary>
        public const string NomeTetoBuscaClientesEmpresaDia = "BUSCA_CLIENTES_OPERADORA_DIA";

        /// <summary>Janela, em minutos, dos tetos por operador de um minuto.</summary>
        public const int JanelaEmMinutosLimitePessoasPorOperador = 1;

        /// <summary>Janela, em horas, do teto diario de buscas de clientes por operador.</summary>
        public const int JanelaEmHorasLimiteBuscaClientesPorDia = 24;

        /// <summary>Prefixo das rotas da area da plataforma: toda resposta debaixo dele sai sem cache (no-store).</summary>
        public const string PrefixoRotaPlataforma = "/api/plataforma";

        /// <summary>Nome do teto de leitura de funcionarios, usado no registro de teto atingido.</summary>
        public const string NomeTetoLeituraFuncionarios = "LEITURA_FUNCIONARIOS";

        /// <summary>Nome do teto por minuto das buscas de clientes, usado no registro de teto atingido.</summary>
        public const string NomeTetoBuscaClientesMinuto = "BUSCA_CLIENTES_MINUTO";

        /// <summary>Nome do teto diario das buscas de clientes, usado no registro de teto atingido.</summary>
        public const string NomeTetoBuscaClientesDia = "BUSCA_CLIENTES_DIA";

        /// <summary>Nome do teto de leitura de locadoras, usado no registro de teto atingido.</summary>
        public const string NomeTetoLeituraLocadoras = "LEITURA_LOCADORAS";

        /// <summary>Nome do teto de escrita, usado no registro de teto atingido.</summary>
        public const string NomeTetoEscrita = "ESCRITA";

        /// <summary>Motivo da recusa 404 ou 409 no registro: alvo nao encontrado ou fora do alcance da plataforma.</summary>
        public const string MotivoRecusaNaoEncontrado = "NAO_ENCONTRADO";

        /// <summary>Motivo da recusa 409: alvo e a empresa operadora.</summary>
        public const string MotivoRecusaOperadora = "OPERADORA";

        /// <summary>Motivo da recusa 409: desativar o ultimo administrador ativo da locadora.</summary>
        public const string MotivoRecusaUltimoAdministrador = "ULTIMO_ADMINISTRADOR";

        /// <summary>Motivo da recusa 409: o operador tentou alterar o proprio acesso.</summary>
        public const string MotivoRecusaPropriaConta = "PROPRIA_CONTA";
    }
}
