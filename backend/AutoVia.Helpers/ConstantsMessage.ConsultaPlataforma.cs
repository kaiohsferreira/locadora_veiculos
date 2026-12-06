namespace AutoVia.Helpers
{
    /// <summary>
    /// Mensagens da consulta da plataforma nas telas padrao (equipe AutoVia): recusa de gravacao, filtro de locadora e
    /// registros informativos. Textos aprovados pelo Kaio (os desta missao em 05/12/2026); os de log nao vao para a tela.
    /// </summary>
    public static partial class ConstantsMessage
    {
        /// <summary>Recusa de gravacao da equipe da plataforma (texto aprovado pelo Kaio).</summary>
        public const string ErroEquipePlataformaSomenteConsulta = "A equipe da plataforma só pode consultar estas informações.";

        /// <summary>403 quando uma conta que nao e da equipe envia o filtro de locadora. Texto aprovado pelo Kaio em 05/12/2026.</summary>
        public const string ErroFiltroLocadoraSemPermissao = "Esta conta não pode filtrar por outra locadora.";

        /// <summary>400 quando o filtro de locadora e menor que 1. Texto aprovado pelo Kaio em 05/12/2026.</summary>
        public const string ErroIdLocadoraInvalido = "O filtro de locadora é inválido.";

        /// <summary>400 do detalhe de cliente sem o filtro de locadora (usado pela tela de cliente, fatia B2). Texto aprovado pelo Kaio em 05/12/2026.</summary>
        public const string ErroClienteExigeLocadora = "Informe a locadora para ver os dados deste cliente.";

        /// <summary>Erro interno da consulta da plataforma: so log; o usuario recebe 500 com ErroInterno.</summary>
        public const string ErroConsultarPlataformaTelas = "Falha ao consultar as telas padrão da plataforma.";

        /// <summary>Erro ao ligar a visao da plataforma no contexto: so log, nunca chega a tela (o filtro so chama para a equipe).</summary>
        public const string ErroDefinirVisaoPlataforma = "Falha ao definir a visão da plataforma no contexto.";

        /// <summary>Falha ao montar a consulta da visao da plataforma (helper ComVisaoDaPlataforma): so log; a excecao segue para quem chama.</summary>
        public const string ErroMontarConsultaVisaoPlataforma = "Erro ao montar a consulta da visão da plataforma.";

        /// <summary>Gravacao tentada com a visao da plataforma ligada: so log; a barreira do SaveChanges recusa.</summary>
        public const string ErroGravacaoVisaoPlataforma = "Gravação não permitida com a visão da plataforma ligada.";

        /// <summary>Registro informativo de cada leitura da equipe no modo consulta (operador, rota, locadora e itens; sem dado pessoal).</summary>
        public const string LogConsultaPlataformaLeitura = "Consulta da plataforma: operador {0}, rota {1}, locadora {2}, itens {3}.";

        /// <summary>Registro informativo da gravacao recusada a equipe (operador, metodo e rota; sem dado pessoal).</summary>
        public const string LogGravacaoEquipeRecusada = "Gravação recusada à equipe da plataforma: operador {0}, método {1}, rota {2}.";

        /// <summary>Registro informativo do filtro de locadora recusado a conta que nao e da equipe (operador, rota e locadora pedida; so ids).</summary>
        public const string LogFiltroLocadoraRecusado = "Filtro de locadora recusado: operador {0}, rota {1}, locadora {2}.";
    }
}
