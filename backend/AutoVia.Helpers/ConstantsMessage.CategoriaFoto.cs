namespace AutoVia.Helpers
{
    /// <summary>
    /// Mensagens da foto da categoria (area da plataforma, parte 2). Unica mensagem nova que chega ao usuario: ErroCategoriaFotoObrigatoria
    /// (400). Formato, tamanho, processamento ocupado e foto indisponivel reaproveitam as constantes do veiculo e da capa. As demais so vao para o log.
    /// </summary>
    public static partial class ConstantsMessage
    {
        /// <summary>Mensagem do 400 quando o campo foto da categoria vem vazio ou ausente (texto novo, aprovo do dono).</summary>
        public const string ErroCategoriaFotoObrigatoria = "Envie uma foto da categoria em JPG ou PNG.";

        /// <summary>Mensagem do log ao falhar o envio da foto da categoria (servico).</summary>
        public const string ErroEnviarFotoCategoria = "Não foi possível enviar a foto da categoria.";

        /// <summary>Mensagem do log ao falhar a remocao da foto da categoria (servico).</summary>
        public const string ErroRemoverFotoCategoria = "Não foi possível remover a foto da categoria.";

        /// <summary>Mensagem do log quando o objeto antigo da foto da categoria nao pode ser apagado depois da troca (a operacao segue).</summary>
        public const string ErroRemoverArquivoAntigoFotoCategoria = "Não foi possível remover o arquivo antigo da foto da categoria.";

        /// <summary>Mensagem do log ao falhar a gravacao da chave da foto da categoria (repositorio).</summary>
        public const string ErroGravarFotoCategoria = "Não foi possível gravar a foto da categoria.";

        /// <summary>Mensagem do log ao falhar a montagem da foto da categoria nas listas (servico de preenchimento).</summary>
        public const string ErroMontarFotoCategoria = "Não foi possível montar a foto da categoria.";

        /// <summary>Mensagem do log quando nao se consegue reler a categoria depois de uma falha do envio; o arquivo novo e mantido. {0} = id da categoria.</summary>
        public const string ErroConferirFotoCategoriaAposFalha = "Não foi possível conferir a foto da categoria {0} depois de uma falha; o arquivo novo foi mantido.";

        /// <summary>Mensagem do log quando a chave gravada ja e a nova, apesar da falha: o arquivo novo e mantido. {0} = id da categoria.</summary>
        public const string ErroFotoCategoriaGravadaAposFalha = "A foto da categoria {0} ficou gravada com o arquivo novo; o arquivo foi mantido.";

        /// <summary>Registro informativo quando a zeragem da remocao nao altera a linha (a chave ja estava nula ou foi trocada por outra operacao); {0} = id da categoria.</summary>
        public const string LogCategoriaFotoRemocaoSemEfeito = "Remocao da foto da categoria {0} sem efeito no registro: a foto ja tinha sido trocada ou removida por outra operacao.";

        /// <summary>Mensagem do log quando a remocao do objeto novo (desfazer o envio) falha; {0} = id da categoria. Sem chave e sem URL.</summary>
        public const string ErroDesfazerEnvioFotoCategoria = "Não foi possível desfazer o envio da foto da categoria {0}.";

        /// <summary>Mensagem do log quando o armazenamento devolveu o lote sem a URL de uma foto de categoria (so vai para o log).</summary>
        public const string ErroCategoriaFotoSemUrlAssinada = "O armazenamento não devolveu a URL assinada de uma foto de categoria.";

        /// <summary>Registro informativo depois do envio ou da troca da foto da categoria; {0} = id da categoria, {1} = id do funcionario.</summary>
        public const string LogCategoriaFotoEnviada = "Foto da categoria {0} enviada pelo funcionario {1}.";

        /// <summary>Registro informativo depois da remocao da foto da categoria; {0} = id da categoria, {1} = id do funcionario.</summary>
        public const string LogCategoriaFotoRemovida = "Foto da categoria {0} removida pelo funcionario {1}.";
    }
}
