namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Recebido de um periodo separado por origem (calculado no banco sobre a mesma base do recebido do painel financeiro):
    /// valor das locacoes, valor dos seminovos (vendas) e quantidade de locacoes distintas com pagamento recebido.
    /// </summary>
    public class RecebidoPorOrigemRegistro
    {
        /// <summary>Soma dos recebidos com id_locacao (DIARIA e COBRANCA_EXTRA). Zero quando nao ha nenhum.</summary>
        public decimal ValorLocacoes { get; set; }

        /// <summary>Soma dos recebidos com id_venda (seminovos). Zero quando nao ha nenhum.</summary>
        public decimal ValorSeminovos { get; set; }

        /// <summary>Quantidade de locacoes distintas (id_locacao) com pagamento recebido no periodo.</summary>
        public int QuantidadeLocacoesDistintas { get; set; }
    }
}
