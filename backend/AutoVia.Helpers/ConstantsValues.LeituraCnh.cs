namespace AutoVia.Helpers
{
    /// <summary>
    /// Valores da leitura automatica da CNH (P2-BE-04, RF-09; lote 4 de 30/11/2026): rota publica, chave e padrao do limite
    /// por IP, politica de limite, tamanho do cabecalho lido para o tipo da imagem e formato da validade na saida. O tamanho
    /// maximo da imagem vem de ConstantsDocumento (camada de integracao), para nao repetir o numero.
    /// </summary>
    public static partial class ConstantsValues
    {
        /// <summary>Rota publica da leitura da CNH, relativa ao endereco da API (POST, multipart, campo arquivo).</summary>
        public const string RotaLeituraCnh = "api/clientes/leitura-cnh";

        /// <summary>Chave de configuracao do limite por minuto e por IP da leitura da CNH.</summary>
        public const string ChaveLimiteLeituraCnh = "Clientes:LimiteLeituraCnhPorMinuto";

        /// <summary>Limite padrao, por minuto e por IP, da leitura da CNH (10, aprovado pelo Kaio em 30/11/2026).</summary>
        public const int LimiteLeituraCnhPorMinutoPadrao = 10;

        /// <summary>Nome da politica de limite por IP da leitura da CNH (janela de 1 minuto).</summary>
        public const string PoliticaLimiteLeituraCnh = "AutoViaLeituraCnh";

        /// <summary>Quantos bytes do inicio do arquivo bastam para reconhecer JPG ou PNG (a maior assinatura tem 8 bytes).</summary>
        public const int TamanhoCabecalhoLeituraCnh = 8;

        /// <summary>Formato da validade na saida (dd/MM/yyyy), em InvariantCulture. Vazio quando nao ha validade.</summary>
        public const string FormatoValidadeCnh = "dd/MM/yyyy";

        /// <summary>Nome do campo arquivo do formulario da leitura (chave da falha de validacao, sem o nome do arquivo).</summary>
        public const string CampoArquivoLeituraCnh = "arquivo";

        /// <summary>Nome neutro passado ao provedor quando o arquivo chega sem nome (ou so com espacos). Nao e o nome do cliente.</summary>
        public const string NomeArquivoLeituraCnhPadrao = "cnh";

        /// <summary>Chave do teto geral de leituras da CNH por minuto (todas as origens juntas; M3, 30/11/2026).</summary>
        public const string ChaveTetoLeituraCnhPorMinuto = "Clientes:TetoLeituraCnhPorMinuto";

        /// <summary>Padrao do teto geral de leituras da CNH por minuto: 60.</summary>
        public const int TetoLeituraCnhPorMinutoPadrao = 60;

        /// <summary>Janela, em minutos, do teto geral de leituras da CNH (janela fixa).</summary>
        public const int JanelaEmMinutosTetoLeituraCnh = 1;

        /// <summary>Chave do limite de leituras da CNH executando ao mesmo tempo (M3, 30/11/2026).</summary>
        public const string ChaveLeiturasCnhSimultaneas = "Clientes:LeiturasCnhSimultaneas";

        /// <summary>Padrao de leituras da CNH simultaneas: 4. Acima disso, 429 sem esperar.</summary>
        public const int LeiturasCnhSimultaneasPadrao = 4;

        /// <summary>Chave do tempo maximo total de uma leitura da CNH, em segundos (do inicio ao fim, inclui o upload).</summary>
        public const string ChaveTempoMaximoLeituraCnhSegundos = "Clientes:TempoMaximoLeituraCnhSegundos";

        /// <summary>Padrao do tempo maximo de uma leitura da CNH: 30 segundos.</summary>
        public const int TempoMaximoLeituraCnhSegundosPadrao = 30;
    }
}
