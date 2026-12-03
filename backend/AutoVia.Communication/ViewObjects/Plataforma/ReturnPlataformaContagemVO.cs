namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Uma contagem de uma situacao (ou estagio) da visao geral da plataforma: a situacao (enum como texto) e a quantidade.
    /// So quantidade: nenhum valor em reais.
    /// </summary>
    public class ReturnPlataformaContagemVO<T>
    {
        /// <summary>Situacao contada (enum como texto).</summary>
        public T Situacao { get; set; } = default!;

        /// <summary>Quantidade de registros naquela situacao (zero quando nao ha nenhum).</summary>
        public int Quantidade { get; set; }
    }
}
