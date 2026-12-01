namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Valores de configuracao do servidor de teste. Nenhum vem de appsettings (a pasta de conteudo e vazia).
    /// Limites de requisicao altos: a suite testa regra de negocio, nao a politica de limite (que tem a sua suite).
    /// </summary>
    public static class ConfiguracaoDeTeste
    {
        /// <summary>Ambiente do servidor de teste (o provedor de PIX de mentira so responde em Development).</summary>
        public const string AmbienteDesenvolvimento = "Development";

        /// <summary>Emissor do token JWT de teste.</summary>
        public const string Emissor = "AutoVia.Api";

        /// <summary>Audiencia do token JWT de teste.</summary>
        public const string Audiencia = "AutoVia.Web";

        /// <summary>Validade do token de teste, em minutos.</summary>
        public const string ExpiracaoMinutos = "120";

        /// <summary>Limite alto para as rotas de login e publicas.</summary>
        public const string LimiteAlto = "100000";

        /// <summary>
        /// Valor da caucao de teste (so com ponto decimal). Zero = locadora sem caucao (CaucaoExigida = falso), para a
        /// abertura de locacao da corrida venda x retirada nao depender do provedor de caucao. Testes de caucao usam outro valor.
        /// </summary>
        public const string ValorCaucaoDeTeste = "0";

        /// <summary>Janela do cache de sessao (cargo e conta), em segundos: curta para a prova de troca de cargo no banco.</summary>
        public const string CacheSessaoDeTeste = "2";

        /// <summary>Chave de configuracao do banco no host (lida so pela validacao da subida).</summary>
        public const string ChaveConexaoBanco = "ConnectionStrings:AutoViaConnection";

        /// <summary>Monta a configuracao em memoria: a conexao do banco de teste, a chave JWT e os limites altos.</summary>
        public static Dictionary<string, string?> Valores(string conexao, string chaveJwt)
        {
            return new Dictionary<string, string?>
            {
                { ChaveConexaoBanco, conexao },
                { "Jwt:Emissor", Emissor },
                { "Jwt:Audiencia", Audiencia },
                { "Jwt:ExpiracaoMinutos", ExpiracaoMinutos },
                { "Jwt:Chave", chaveJwt },
                { "Autenticacao:LimitePublicoPorMinuto", LimiteAlto },
                { "Autenticacao:Recuperacao:UrlPublicaFront", "https://front.exemplo.com" },
                { "Autenticacao:Recuperacao:TempoMinimoRespostaMs", "0" },
                { "Clientes:LimiteVerificacaoCadastroPorMinuto", LimiteAlto },
                { "Clientes:LimiteEnvioDocumentoPorMinuto", LimiteAlto },
                { "Clientes:LimiteListaDocumentoPorMinuto", LimiteAlto },
                { "Clientes:LimiteListaDocumentoEquipePorMinuto", LimiteAlto },
                { "Clientes:LimitePedidosAprovacaoPorDia", LimiteAlto },
                { "Locadoras:LimiteCadastroPorHora", LimiteAlto },
                { "Multas:LimiteConsultaPorMinuto", LimiteAlto },
                { "Vendas:LimiteEscritaPorMinuto", LimiteAlto },
                { "Autenticacao:Sessao:CacheSegundos", CacheSessaoDeTeste },
                { "Veiculos:LimiteEnvioFotoPorMinuto", LimiteAlto },
                { "Veiculos:LimiteLeituraPublicaPorMinuto", LimiteAlto },
                { "Armazenamento:LimiteLeituraPorMinuto", LimiteAlto },
                { "Armazenamento:LimiteLeituraGlobalPorMinuto", LimiteAlto },
                { "Pagamentos:ValorCaucao", ValorCaucaoDeTeste },
                { "Pagamentos:LimiteCaucaoPorFuncionarioMinuto", LimiteAlto },
                { "Pagamentos:LimiteGeracaoPixPorMinuto", LimiteAlto },
                { "Pagamentos:LimiteGeracaoPixPorClienteMinuto", LimiteAlto },
                { "Pagamentos:LimiteWebhookPorMinuto", LimiteAlto },
                { "Pagamentos:PermitirProvedorFake", "true" },
                { "Pagamentos:RotinaAtrasoAtiva", "false" }
            };
        }
    }
}
