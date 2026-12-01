namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Periodo de uma locacao com recebimento no periodo (duracao media da tela 10): id da locacao e as datas de retirada e de
    /// devolucao prevista. Uma linha por locacao distinta; o id separa locacoes com as mesmas datas.
    /// </summary>
    public class PeriodoLocacaoRegistro
    {
        /// <summary>Id da locacao (id_locacao).</summary>
        public int IdLocacao { get; set; }

        /// <summary>Data e hora da retirada (a hora nao entra na conta das diarias).</summary>
        public DateTime DataRetirada { get; set; }

        /// <summary>Data e hora da devolucao prevista (a contratada, nao a efetiva).</summary>
        public DateTime DataDevolucaoPrevista { get; set; }
    }
}
