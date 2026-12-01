using Xunit;

// Os testes em PostgreSQL nao rodam em paralelo entre si: cada um mexe no seu banco e os de concorrencia medem o
// proprio pico. Sem paralelismo entre classes e testes.
[assembly: CollectionBehavior(DisableTestParallelization = true)]
