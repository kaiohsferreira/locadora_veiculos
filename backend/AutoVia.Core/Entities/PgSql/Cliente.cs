using AutoVia.Communication.Enums;
using System.ComponentModel.DataAnnotations.Schema;

namespace AutoVia.Core.Entities.PgSql
{
    /// <summary>Tabela cliente: pessoa que reserva, aluga ou compra.</summary>
    public class Cliente : BaseEntities
    {
        [Column("id_cliente")]
        public int IdCliente { get; set; }

        [Column("nome")]
        public string Nome { get; set; } = string.Empty;

        /// <summary>CHAR(11), somente digitos.</summary>
        [Column("cpf")]
        public string Cpf { get; set; } = string.Empty;

        [Column("data_nascimento")]
        public DateOnly DataNascimento { get; set; }

        [Column("email")]
        public string Email { get; set; } = string.Empty;

        [Column("telefone")]
        public string Telefone { get; set; } = string.Empty;

        [Column("cnh_numero")]
        public string CnhNumero { get; set; } = string.Empty;

        [Column("cnh_categoria")]
        public CategoriaCnh CnhCategoria { get; set; }

        [Column("cnh_validade")]
        public DateOnly CnhValidade { get; set; }

        [Column("logradouro")]
        public string? Logradouro { get; set; }

        [Column("numero")]
        public string? Numero { get; set; }

        [Column("complemento")]
        public string? Complemento { get; set; }

        [Column("bairro")]
        public string? Bairro { get; set; }

        [Column("cidade")]
        public string? Cidade { get; set; }

        [Column("uf")]
        public string? Uf { get; set; }

        /// <summary>CHAR(8), somente digitos.</summary>
        [Column("cep")]
        public string? Cep { get; set; }

        /// <summary>DEFAULT CURRENT_TIMESTAMP.</summary>
        [Column("data_cadastro")]
        public DateTime DataCadastro { get; set; }

        /// <summary>DEFAULT 'PENDENTE'.</summary>
        [Column("status_cadastro")]
        public StatusCadastroCliente StatusCadastro { get; set; } = StatusCadastroCliente.PENDENTE;

        /// <summary>Hash PBKDF2 da senha de acesso (coluna senha_hash). Guarda so o hash, nunca a senha. Nulo enquanto o cliente nao tem acesso.</summary>
        [Column("senha_hash")]
        public string? SenhaHash { get; set; }

        /// <summary>
        /// Identificador (sub) da conta Google vinculada a este cliente (coluna google_sub, VARCHAR(255)).
        /// Nulo sem vinculo. Nunca sai em resposta de API.
        /// </summary>
        [Column("google_sub")]
        public string? GoogleSub { get; set; }

        /// <summary>
        /// Falso quando a plataforma bloqueou o cliente (coluna ativo, DEFAULT TRUE). Cliente bloqueado nao entra por senha nem
        /// pelo Google, perde a sessao e nao recebe link de recuperacao. Nunca sai em VO de cliente, de locadora ou de login.
        /// </summary>
        [Column("ativo")]
        public bool Ativo { get; set; } = true;

        /// <summary>
        /// Versao da sessao do cliente (coluna versao_sessao, DEFAULT 0). Soma 1 a cada bloqueio ou desbloqueio que muda o estado:
        /// o token emitido antes deixa de valer. Entra na claim sv junto com o hash da senha. Nunca sai em VO e nunca vai para o log.
        /// </summary>
        [Column("versao_sessao")]
        public int VersaoSessao { get; set; }

        // --- Navegacao ---
        public virtual List<Reserva> Reservas { get; set; } = new List<Reserva>();
        public virtual List<Locacao> Locacoes { get; set; } = new List<Locacao>();
        public virtual List<Venda> Vendas { get; set; } = new List<Venda>();

        /// <summary>Vinculos com as locadoras (aprovacao do cadastro por locadora). Filtrados pelo contexto de cada locadora.</summary>
        public virtual List<ClienteLocadora> Locadoras { get; set; } = new List<ClienteLocadora>();
    }
}
